import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  buildInitialAnswers,
  buildPillLookup,
  buildTokenClarificationLookup,
  countUnresolvedClarifications,
  getPromptTokenIds,
  getTokenFlightDelayMs,
  RULE_TIMINGS,
  resolvePillDisplayLabel,
  resolvePromptTokenDisplayText
} from "./constants";
import type { FlyingTokenPayload, IntentRuleSpec, RelativeRect, RulePhase } from "./types";

interface UseIntentRuleMachineOptions {
  spec: IntentRuleSpec;
  initialPhase: Extract<RulePhase, "idle" | "needs-input" | "ready" | "active" | "paused">;
  initialAnswers?: Readonly<Record<string, string>>;
  prefersReducedMotion: boolean;
  onPhaseChange?: (phase: RulePhase) => void;
  onAnswersChange?: (answers: Readonly<Record<string, string>>) => void;
  /** 测量所有原文令牌与目标胶囊的相对坐标，用于起飞动画 */
  measureFlightRects: () => {
    sources: Map<string, RelativeRect>;
    targets: Map<string, RelativeRect>;
  };
}

export interface IntentRuleMachineState {
  phase: RulePhase;
  /** 阅读阶段已逐个点亮的原文令牌集合 */
  highlightedTokenIds: ReadonlySet<string>;
  /** 正在空中飞行、原文处暂时留白的令牌集合 */
  hiddenSourceTokenIds: ReadonlySet<string>;
  /** 已飞入落位、可正式显示的步骤胶囊集合 */
  landedTokenIds: ReadonlySet<string>;
  /** 当前正在空中飞行的幽灵令牌列表 */
  flyingTokens: readonly FlyingTokenPayload[];
  /** 已回答/已选中的选项映射（clarificationId -> optionId） */
  answers: Readonly<Record<string, string>>;
  /** 当前展开的行内选项面板 id */
  openClarificationId: string | null;
  /** 开启扫描期间已完成校验的步骤数量（0..steps.length） */
  activatedStepCount: number;
  /** 当前主动点击展开/溯源并需同步高亮的令牌 id */
  inspectedTokenId: string | null;
  /** 当前指针悬停预览溯源关系的令牌 id */
  hoveredTokenId: string | null;
  /** 屏幕阅读器状态播报文案 */
  announcement: string;
}

export interface IntentRuleMachineActions {
  handlePrimaryAction: () => void;
  selectClarificationOption: (clarificationId: string, optionId: string) => void;
  activateToken: (tokenId: string) => void;
  hoverToken: (tokenId: string | null) => void;
  dismissInspection: () => boolean;
  reset: () => void;
}

function buildInitialLandedSet(
  spec: IntentRuleSpec,
  phase: Extract<RulePhase, "idle" | "needs-input" | "ready" | "active" | "paused">
): Set<string> {
  if (phase === "idle") {
    return new Set();
  }
  return new Set(getPromptTokenIds(spec));
}

function getFirstUnresolvedClarificationId(
  spec: IntentRuleSpec,
  answers: Readonly<Record<string, string>>
): string | null {
  for (const item of spec.clarifications) {
    const effectiveAnswer = answers[item.id] ?? item.defaultOptionId;
    if (!effectiveAnswer) {
      return item.id;
    }
  }
  return null;
}

export function isInteractiveRulePhase(phase: RulePhase): boolean {
  return phase === "needs-input" || phase === "ready" || phase === "active" || phase === "paused";
}

interface InspectionUiState {
  openClarificationId: string | null;
  inspectedTokenId: string | null;
}

/**
 * 自然语言规则编排状态机：集中管理全生命周期阶段、紧凑飞行测量、全部胶囊参数切换与双向溯源，
 * 通过代数哨兵（runId）和统一计时器池避免快速点击、重置或卸载时的竞态泄漏。
 */
export function useIntentRuleMachine({
  spec,
  initialPhase,
  initialAnswers,
  prefersReducedMotion,
  onPhaseChange,
  onAnswersChange,
  measureFlightRects
}: UseIntentRuleMachineOptions): IntentRuleMachineState & IntentRuleMachineActions {
  const tokenIds = useMemo(() => getPromptTokenIds(spec), [spec]);
  const pillLookup = useMemo(() => buildPillLookup(spec), [spec]);
  const tokenClarificationLookup = useMemo(() => buildTokenClarificationLookup(spec), [spec]);

  const initialAnswersSnapshot = useMemo<Record<string, string>>(
    () => buildInitialAnswers(spec, initialAnswers),
    [spec, initialAnswers]
  );

  const [phase, setPhase] = useState<RulePhase>(initialPhase);
  const [highlightedTokenIds, setHighlightedTokenIds] = useState<Set<string>>(() => new Set());
  const [hiddenSourceTokenIds, setHiddenSourceTokenIds] = useState<Set<string>>(() => new Set());
  const [landedTokenIds, setLandedTokenIds] = useState<Set<string>>(() => buildInitialLandedSet(spec, initialPhase));
  const [flyingTokens, setFlyingTokens] = useState<FlyingTokenPayload[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>(initialAnswersSnapshot);
  const [inspectionUi, setInspectionUi] = useState<InspectionUiState>(() => ({
    openClarificationId:
      initialPhase === "needs-input" ? getFirstUnresolvedClarificationId(spec, initialAnswersSnapshot) : null,
    inspectedTokenId: null
  }));
  const [hoveredTokenId, setHoveredTokenId] = useState<string | null>(null);
  const [activatedStepCount, setActivatedStepCount] = useState<number>(() =>
    initialPhase === "active" ? spec.steps.length : 0
  );
  const [announcement, setAnnouncement] = useState<string>("");

  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const rafIdsRef = useRef<Set<number>>(new Set());
  const runIdRef = useRef(0);
  const answersRef = useRef(answers);
  const onPhaseChangeRef = useRef(onPhaseChange);
  const onAnswersChangeRef = useRef(onAnswersChange);
  const measureFlightRectsRef = useRef(measureFlightRects);

  answersRef.current = answers;
  onPhaseChangeRef.current = onPhaseChange;
  onAnswersChangeRef.current = onAnswersChange;
  measureFlightRectsRef.current = measureFlightRects;

  const clearAllScheduled = useCallback(() => {
    for (const timer of timersRef.current) {
      clearTimeout(timer);
    }
    timersRef.current.clear();

    for (const rafId of rafIdsRef.current) {
      cancelAnimationFrame(rafId);
    }
    rafIdsRef.current.clear();
  }, []);

  const scheduleTimeout = useCallback((runId: number, delayMs: number, fn: () => void) => {
    const timer = setTimeout(() => {
      timersRef.current.delete(timer);
      if (runIdRef.current !== runId) return;
      fn();
    }, delayMs);
    timersRef.current.add(timer);
  }, []);

  const scheduleRaf = useCallback((runId: number, fn: () => void) => {
    const id = requestAnimationFrame(() => {
      rafIdsRef.current.delete(id);
      if (runIdRef.current !== runId) return;
      fn();
    });
    rafIdsRef.current.add(id);
  }, []);

  const transitionPhase = useCallback((nextPhase: RulePhase, nextAnnouncement?: string) => {
    setPhase(nextPhase);
    onPhaseChangeRef.current?.(nextPhase);
    if (nextAnnouncement) {
      setAnnouncement(nextAnnouncement);
    }
  }, []);

  useEffect(() => clearAllScheduled, [clearAllScheduled]);

  const startSetupSequence = useCallback(() => {
    clearAllScheduled();
    const runId = ++runIdRef.current;

    setHighlightedTokenIds(new Set());
    setHiddenSourceTokenIds(new Set());
    setLandedTokenIds(new Set());
    setFlyingTokens([]);
    setInspectionUi({ openClarificationId: null, inspectedTokenId: null });
    setHoveredTokenId(null);
    setActivatedStepCount(0);

    transitionPhase("reading", "Reading your automation rule");

    const finalizeExtraction = () => {
      const currentAnswers = answersRef.current;
      const unresolvedCount = countUnresolvedClarifications(spec.clarifications, currentAnswers);
      if (unresolvedCount > 0) {
        const firstId = getFirstUnresolvedClarificationId(spec, currentAnswers);
        setInspectionUi({ openClarificationId: firstId, inspectedTokenId: null });
        transitionPhase("needs-input", "One question needs your input before turning on");
      } else {
        transitionPhase("ready", "Automation is ready to turn on");
      }
    };

    if (prefersReducedMotion) {
      setHighlightedTokenIds(new Set(tokenIds));
      scheduleTimeout(runId, RULE_TIMINGS.reducedReadDurationMs, () => {
        transitionPhase("extracting", "Setting up steps");
        setHighlightedTokenIds(new Set());
        setLandedTokenIds(new Set(tokenIds));
        scheduleTimeout(runId, RULE_TIMINGS.reducedExtractDurationMs, finalizeExtraction);
      });
      return;
    }

    // 1. 错峰高亮原文中的实体短语
    tokenIds.forEach((tokenId, index) => {
      const delay = RULE_TIMINGS.readStartDelayMs + index * RULE_TIMINGS.readTokenStaggerMs;
      scheduleTimeout(runId, delay, () => {
        setHighlightedTokenIds((prev) => {
          const next = new Set(prev);
          next.add(tokenId);
          return next;
        });
      });
    });

    const totalReadMs =
      RULE_TIMINGS.readStartDelayMs +
      Math.max(0, tokenIds.length - 1) * RULE_TIMINGS.readTokenStaggerMs +
      RULE_TIMINGS.readHoldAfterHighlightMs;

    // 2. 展开管线步骤区并在首帧即刻测量起飞（消除 360ms 空等停顿，与参考视频展开同时起飞一致）
    scheduleTimeout(runId, totalReadMs, () => {
      transitionPhase("extracting", "Setting up automation steps");

      scheduleRaf(runId, () => {
        const currentAnswers = answersRef.current;
        const { sources, targets } = measureFlightRectsRef.current();
        const payloads: FlyingTokenPayload[] = [];
        let maxFinishMs = 0;

        spec.segments.forEach((segment) => {
          if (segment.type !== "token") return;
          const pill = pillLookup.get(segment.id);
          const from = sources.get(segment.id);
          const to = targets.get(segment.id);
          if (!pill || !from || !to) return;

          const clarification = tokenClarificationLookup.get(segment.id);
          const selectedOptionId = clarification ? currentAnswers[clarification.id] : undefined;
          const sourceText = resolvePromptTokenDisplayText(segment.text, clarification, selectedOptionId);
          const targetLabel = resolvePillDisplayLabel(pill, clarification, selectedOptionId);

          const orderIndex = payloads.length;
          const delayMs = getTokenFlightDelayMs(orderIndex);
          const durationMs = RULE_TIMINGS.tokenFlightDurationMs;
          maxFinishMs = Math.max(maxFinishMs, delayMs + durationMs);

          payloads.push({
            id: `${runId}-${segment.id}`,
            tokenId: segment.id,
            sourceText,
            targetLabel,
            tone: pill.tone,
            badgeIcon: pill.badgeIcon,
            from,
            to,
            delayMs,
            durationMs
          });
        });

        // 若无法测量（如测试环境或零尺寸容器），直接平滑落位兜底
        if (payloads.length === 0) {
          setHighlightedTokenIds(new Set());
          setLandedTokenIds(new Set(tokenIds));
          scheduleTimeout(runId, RULE_TIMINGS.afterLandingHoldMs, finalizeExtraction);
          return;
        }

        setFlyingTokens(payloads);

        for (const item of payloads) {
          // 起飞时刻：原文处留白并移除背景色块，由空中幽灵承接
          scheduleTimeout(runId, item.delayMs, () => {
            setHighlightedTokenIds((prev) => {
              const next = new Set(prev);
              next.delete(item.tokenId);
              return next;
            });
            setHiddenSourceTokenIds((prev) => {
              const next = new Set(prev);
              next.add(item.tokenId);
              return next;
            });
          });

          // 飞出途中：原文处柔灰文本淡回原位
          scheduleTimeout(runId, item.delayMs + RULE_TIMINGS.tokenRestoreOffsetMs, () => {
            setHiddenSourceTokenIds((prev) => {
              const next = new Set(prev);
              next.delete(item.tokenId);
              return next;
            });
          });

          // 落位时刻：显示正式胶囊（幽灵自身在动画尾帧自动消隐，避免中途重建 flyingTokens 数组）
          scheduleTimeout(runId, item.delayMs + item.durationMs, () => {
            setLandedTokenIds((prev) => {
              const next = new Set(prev);
              next.add(item.tokenId);
              return next;
            });
          });
        }

        // 3. 全部落位后统一回收飞行层并切入澄清态或就绪态
        scheduleTimeout(runId, maxFinishMs + RULE_TIMINGS.afterLandingHoldMs, () => {
          setFlyingTokens([]);
          setHiddenSourceTokenIds(new Set());
          setHighlightedTokenIds(new Set());
          setLandedTokenIds(new Set(tokenIds));
          finalizeExtraction();
        });
      });
    });
  }, [
    clearAllScheduled,
    pillLookup,
    prefersReducedMotion,
    scheduleRaf,
    scheduleTimeout,
    spec,
    tokenClarificationLookup,
    tokenIds,
    transitionPhase
  ]);

  const startActivationSequence = useCallback(() => {
    clearAllScheduled();
    const runId = ++runIdRef.current;

    setInspectionUi({ openClarificationId: null, inspectedTokenId: null });
    setHoveredTokenId(null);
    setActivatedStepCount(0);
    transitionPhase("activating", "Turning on automation");

    if (prefersReducedMotion) {
      setActivatedStepCount(spec.steps.length);
      scheduleTimeout(runId, RULE_TIMINGS.reducedActivateDurationMs, () => {
        transitionPhase("active", "Automation is now on");
      });
      return;
    }

    // 逐行点亮管线图标、绘制垂直连线并同步点亮对应原文短语
    spec.steps.forEach((_step, index) => {
      const delay = index === 0 ? 30 : 30 + index * RULE_TIMINGS.activateStepIntervalMs;
      scheduleTimeout(runId, delay, () => {
        setActivatedStepCount(index + 1);
      });
    });

    const totalActivationMs =
      30 +
      Math.max(0, spec.steps.length - 1) * RULE_TIMINGS.activateStepIntervalMs +
      RULE_TIMINGS.activateFinishDelayMs;

    scheduleTimeout(runId, totalActivationMs, () => {
      transitionPhase("active", "Automation is now on");
    });
  }, [clearAllScheduled, prefersReducedMotion, scheduleTimeout, spec.steps, transitionPhase]);

  const handleTurnOff = useCallback(() => {
    clearAllScheduled();
    runIdRef.current += 1;
    setInspectionUi({ openClarificationId: null, inspectedTokenId: null });
    setHoveredTokenId(null);
    setActivatedStepCount(0);
    transitionPhase("paused", "Automation turned off");
  }, [clearAllScheduled, transitionPhase]);

  const handlePrimaryAction = useCallback(() => {
    if (phase === "idle") {
      startSetupSequence();
      return;
    }
    if (phase === "ready" || phase === "paused") {
      startActivationSequence();
      return;
    }
    if (phase === "active") {
      handleTurnOff();
    }
  }, [handleTurnOff, phase, startActivationSequence, startSetupSequence]);

  const selectClarificationOption = useCallback(
    (clarificationId: string, optionId: string) => {
      const nextAnswers = { ...answersRef.current, [clarificationId]: optionId };
      setAnswers(nextAnswers);
      onAnswersChangeRef.current?.(nextAnswers);

      const remainingUnresolved = countUnresolvedClarifications(spec.clarifications, nextAnswers);
      if (phase === "needs-input") {
        if (remainingUnresolved > 0) {
          setInspectionUi({
            openClarificationId: getFirstUnresolvedClarificationId(spec, nextAnswers),
            inspectedTokenId: null
          });
          setAnnouncement("Rule parameter updated");
        } else {
          setInspectionUi({ openClarificationId: null, inspectedTokenId: null });
          transitionPhase("ready", "Question answered. Ready to turn on");
        }
        return;
      }

      setInspectionUi({ openClarificationId: null, inspectedTokenId: null });
      setAnnouncement("Rule parameter updated");
    },
    [phase, spec, transitionPhase]
  );

  const activateToken = useCallback(
    (tokenId: string) => {
      if (!isInteractiveRulePhase(phase)) {
        return;
      }

      const clarification = tokenClarificationLookup.get(tokenId);
      const firstUnresolvedId =
        phase === "needs-input" ? getFirstUnresolvedClarificationId(spec, answersRef.current) : null;

      setInspectionUi((prev) => {
        if (!clarification) {
          // 无可选项面板的胶囊（如最小化自定义 spec）：切换双向溯源高亮
          const nextInspected = prev.inspectedTokenId === tokenId ? null : tokenId;
          return {
            openClarificationId: phase === "needs-input" ? firstUnresolvedId : null,
            inspectedTokenId: nextInspected
          };
        }

        if (phase === "needs-input") {
          if (clarification.id === firstUnresolvedId) {
            // 点击待必答胶囊：保持该必答面板展开，并切换原文对应短语溯源高亮作为即时反馈
            const nextInspected =
              prev.openClarificationId === clarification.id && prev.inspectedTokenId === tokenId ? null : tokenId;
            return {
              openClarificationId: clarification.id,
              inspectedTokenId: nextInspected
            };
          }

          // 在必答态点击其他已匹配胶囊（如 Website form / #deals）：允许临时展开编辑，再次点击则退回必答面板
          if (prev.openClarificationId === clarification.id) {
            return {
              openClarificationId: firstUnresolvedId,
              inspectedTokenId: null
            };
          }
          return {
            openClarificationId: clarification.id,
            inspectedTokenId: tokenId
          };
        }

        // 在 ready / active / paused 态点击任意胶囊或原文短语：展开/收起该项配置面板并联动原文高亮
        if (prev.openClarificationId === clarification.id) {
          return { openClarificationId: null, inspectedTokenId: null };
        }
        return {
          openClarificationId: clarification.id,
          inspectedTokenId: tokenId
        };
      });
    },
    [phase, spec, tokenClarificationLookup]
  );

  const hoverToken = useCallback(
    (tokenId: string | null) => {
      if (!isInteractiveRulePhase(phase)) {
        setHoveredTokenId(null);
        return;
      }
      setHoveredTokenId(tokenId);
    },
    [phase]
  );

  const dismissInspection = useCallback((): boolean => {
    if (!isInteractiveRulePhase(phase)) {
      return false;
    }

    if (phase === "needs-input") {
      const firstUnresolvedId = getFirstUnresolvedClarificationId(spec, answersRef.current);
      if (inspectionUi.openClarificationId !== firstUnresolvedId || inspectionUi.inspectedTokenId !== null) {
        setInspectionUi({ openClarificationId: firstUnresolvedId, inspectedTokenId: null });
        return true;
      }
      return false;
    }

    if (inspectionUi.openClarificationId !== null || inspectionUi.inspectedTokenId !== null) {
      setInspectionUi({ openClarificationId: null, inspectedTokenId: null });
      return true;
    }
    return false;
  }, [inspectionUi.inspectedTokenId, inspectionUi.openClarificationId, phase, spec]);

  const reset = useCallback(() => {
    clearAllScheduled();
    runIdRef.current += 1;

    setPhase(initialPhase);
    setHighlightedTokenIds(new Set());
    setHiddenSourceTokenIds(new Set());
    setLandedTokenIds(buildInitialLandedSet(spec, initialPhase));
    setFlyingTokens([]);
    setAnswers(initialAnswersSnapshot);
    setInspectionUi({
      openClarificationId:
        initialPhase === "needs-input" ? getFirstUnresolvedClarificationId(spec, initialAnswersSnapshot) : null,
      inspectedTokenId: null
    });
    setHoveredTokenId(null);
    setActivatedStepCount(initialPhase === "active" ? spec.steps.length : 0);
    setAnnouncement("");
    onPhaseChangeRef.current?.(initialPhase);
  }, [clearAllScheduled, initialAnswersSnapshot, initialPhase, spec]);

  return {
    phase,
    highlightedTokenIds,
    hiddenSourceTokenIds,
    landedTokenIds,
    flyingTokens,
    answers,
    openClarificationId: inspectionUi.openClarificationId,
    activatedStepCount,
    inspectedTokenId: inspectionUi.inspectedTokenId,
    hoveredTokenId,
    announcement,
    handlePrimaryAction,
    selectClarificationOption,
    activateToken,
    hoverToken,
    dismissInspection,
    reset
  };
}
