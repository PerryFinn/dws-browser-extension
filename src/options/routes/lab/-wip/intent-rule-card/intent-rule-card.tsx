import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { type KeyboardEvent, useCallback, useId, useImperativeHandle, useMemo, useRef } from "react";
import { cn } from "@/utils";
import {
  buildClarificationLookup,
  buildTokenClarificationLookup,
  countUnresolvedClarifications,
  DEFAULT_LEAD_RULE_SPEC,
  EASE_SMOOTH,
  getFooterStatusLabel,
  getHeaderStatusLabel
} from "./constants";
import { FlyingTokenLayer } from "./flying-token-layer";
import { PipelineStepList } from "./pipeline-step-list";
import { PromptParagraph } from "./prompt-paragraph";
import { SamplePreviewCard } from "./sample-preview-card";
import { CountdownTimer, TextMorph } from "./slot-swap";
import { StatusActionButton } from "./status-action-button";
import type { IntentRuleCardProps, RelativeRect } from "./types";
import { useIntentRuleMachine } from "./use-intent-rule-machine";

/**
 * 自然语言意图规则卡片（IntentRuleCard）。
 * 将一句自然语言描述拆解为可校验、可澄清、可随时微调与启停的结构化管线步骤：
 * 1. 阅读与实体短语错峰高亮
 * 2. 步骤区展开同时短语由原文起飞变形成步骤胶囊（合成层动画，零模糊光栅卡顿）
 * 3. 行内必答澄清 + 全部 6 个提取胶囊与原文短语双向悬停溯源、点击切换参数（支持 Esc 收起）
 * 4. 逐级管线连线点亮、动态示例预览同步与局部自治的逐位滚槽倒计时
 */
export function IntentRuleCard({
  spec = DEFAULT_LEAD_RULE_SPEC,
  initialPhase = "idle",
  initialAnswers,
  onPhaseChange,
  onAnswersChange,
  className,
  ref
}: IntentRuleCardProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const cardRef = useRef<HTMLElement>(null);
  const sourceNodeMapRef = useRef<Map<string, HTMLSpanElement>>(new Map());
  const targetNodeMapRef = useRef<Map<string, HTMLElement>>(new Map());
  const sourceRefCallbacksRef = useRef<Map<string, (node: HTMLSpanElement | null) => void>>(new Map());
  const targetRefCallbacksRef = useRef<Map<string, (node: HTMLElement | null) => void>>(new Map());
  const footerHintId = useId();

  // 为每个 tokenId 缓存恒定函数引用的 ref 回调，避免重渲染时 React 反复卸载/重挂全部 DOM ref
  const getSourceRefCallback = useCallback((tokenId: string) => {
    let cb = sourceRefCallbacksRef.current.get(tokenId);
    if (!cb) {
      cb = (node: HTMLSpanElement | null) => {
        if (node) {
          sourceNodeMapRef.current.set(tokenId, node);
        } else {
          sourceNodeMapRef.current.delete(tokenId);
        }
      };
      sourceRefCallbacksRef.current.set(tokenId, cb);
    }
    return cb;
  }, []);

  const getTargetRefCallback = useCallback((tokenId: string) => {
    let cb = targetRefCallbacksRef.current.get(tokenId);
    if (!cb) {
      cb = (node: HTMLElement | null) => {
        if (node) {
          targetNodeMapRef.current.set(tokenId, node);
        } else {
          targetNodeMapRef.current.delete(tokenId);
        }
      };
      targetRefCallbacksRef.current.set(tokenId, cb);
    }
    return cb;
  }, []);

  const measureFlightRects = useCallback(() => {
    const sources = new Map<string, RelativeRect>();
    const targets = new Map<string, RelativeRect>();
    const cardEl = cardRef.current;
    if (!cardEl) {
      return { sources, targets };
    }

    const cardRect = cardEl.getBoundingClientRect();
    if (cardRect.width === 0 || cardRect.height === 0) {
      return { sources, targets };
    }

    for (const [tokenId, el] of sourceNodeMapRef.current) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        sources.set(tokenId, {
          left: rect.left - cardRect.left,
          top: rect.top - cardRect.top,
          width: rect.width,
          height: rect.height
        });
      }
    }

    for (const [tokenId, el] of targetNodeMapRef.current) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        targets.set(tokenId, {
          left: rect.left - cardRect.left,
          top: rect.top - cardRect.top,
          width: rect.width,
          height: rect.height
        });
      }
    }

    return { sources, targets };
  }, []);

  const machine = useIntentRuleMachine({
    spec,
    initialPhase,
    initialAnswers,
    prefersReducedMotion,
    onPhaseChange,
    onAnswersChange,
    measureFlightRects
  });

  useImperativeHandle(ref, () => ({ reset: machine.reset }), [machine.reset]);

  const clarificationLookup = useMemo(() => buildClarificationLookup(spec), [spec]);
  const tokenClarificationLookup = useMemo(() => buildTokenClarificationLookup(spec), [spec]);
  const stepOrder = useMemo(() => spec.steps.map((step) => step.id), [spec.steps]);
  const unresolvedCount = useMemo(
    () => countUnresolvedClarifications(spec.clarifications, machine.answers),
    [spec.clarifications, machine.answers]
  );

  const headerLabel = getHeaderStatusLabel(machine.phase, spec.sourceCount, unresolvedCount);
  const footerLabel = getFooterStatusLabel(machine.phase, spec.scheduleLabel, unresolvedCount);
  const samplePreview = useMemo(() => spec.buildSamplePreview(machine.answers), [spec, machine.answers]);

  const showPipeline = machine.phase !== "idle" && machine.phase !== "reading";
  const isActive = machine.phase === "active";

  const handleCardKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      if (event.key === "Escape" && machine.dismissInspection()) {
        event.stopPropagation();
      }
    },
    [machine.dismissInspection]
  );

  return (
    <article
      ref={cardRef}
      aria-label="Intent rule builder"
      onKeyDown={handleCardKeyDown}
      className={cn(
        "relative w-full max-w-[470px] rounded-[22px] border border-[#e7e7ea] bg-white text-[#18181a] shadow-[0_1px_2px_rgba(16,18,22,0.03),0_10px_28px_-10px_rgba(16,18,22,0.08),0_2px_8px_-2px_rgba(16,18,22,0.04)]",
        "dark:border-white/10 dark:bg-[#141518] dark:text-zinc-100 dark:shadow-[0_14px_34px_-12px_rgba(0,0,0,0.55)]",
        className
      )}
    >
      {/* 屏幕阅读器状态播报（避免倒计时高频打扰） */}
      <p role="status" aria-live="polite" className="sr-only">
        {machine.announcement}
      </p>

      {/* 顶部区域：状态指示 + 自然语言原文 */}
      <div className="px-[26px] pt-[24px] pb-[22px]">
        <div className="mb-[15px] flex items-center gap-[8px]">
          <span
            aria-hidden="true"
            className={cn(
              "size-[6px] shrink-0 rounded-full transition-colors duration-250 ease-out",
              isActive ? "bg-[#1a9944]" : "bg-[#cdccd1] dark:bg-zinc-600"
            )}
          />
          <TextMorph
            contentKey={headerLabel}
            shiftY={2}
            duration={0.18}
            className="text-[13px] font-medium leading-[18px] tracking-[-0.005em] text-[#919095] dark:text-zinc-400"
          >
            {headerLabel}
          </TextMorph>
        </div>

        <PromptParagraph
          segments={spec.segments}
          stepOrder={stepOrder}
          tokenClarificationLookup={tokenClarificationLookup}
          answers={machine.answers}
          phase={machine.phase}
          highlightedTokenIds={machine.highlightedTokenIds}
          hiddenSourceTokenIds={machine.hiddenSourceTokenIds}
          activatedStepCount={machine.activatedStepCount}
          inspectedTokenId={machine.inspectedTokenId}
          hoveredTokenId={machine.hoveredTokenId}
          getSourceRefCallback={getSourceRefCallback}
          onActivateToken={machine.activateToken}
          onHoverToken={machine.hoverToken}
        />
      </div>

      {/* 中部可展开区域：内缩分隔线 + 结构化管线步骤 + 运行态样本预览 */}
      <AnimatePresence initial={false}>
        {showPipeline ? (
          <motion.div
            key="pipeline-section"
            initial={prefersReducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { height: "auto", opacity: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={
              prefersReducedMotion ? { duration: 0.12, ease: "linear" } : { duration: 0.26, ease: EASE_SMOOTH }
            }
            className="overflow-hidden"
          >
            <div className="mx-[26px] border-t border-[#f1f1f1] dark:border-white/8" />
            <div className="px-[26px] pt-[18px] pb-[22px]">
              <PipelineStepList
                steps={spec.steps}
                clarificationLookup={clarificationLookup}
                phase={machine.phase}
                landedTokenIds={machine.landedTokenIds}
                answers={machine.answers}
                openClarificationId={machine.openClarificationId}
                inspectedTokenId={machine.inspectedTokenId}
                hoveredTokenId={machine.hoveredTokenId}
                activatedStepCount={machine.activatedStepCount}
                getTargetRefCallback={getTargetRefCallback}
                onActivateToken={machine.activateToken}
                onHoverToken={machine.hoverToken}
                onSelectClarification={machine.selectClarificationOption}
              />

              <SamplePreviewCard visible={isActive} preview={samplePreview} />
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* 底部通栏操作区：状态说明 / 自治倒计时 + 主操作按钮 */}
      <footer className="flex items-center justify-between gap-[16px] border-t border-[#f1f1f1] px-[26px] py-[17px] dark:border-white/8">
        <div
          id={footerHintId}
          className="min-w-0 text-[13px] font-normal leading-[18px] tracking-[-0.006em] text-[#908f95] dark:text-zinc-400"
        >
          <TextMorph contentKey={isActive ? "active-countdown" : footerLabel} shiftY={2} duration={0.18}>
            {isActive ? <CountdownTimer intervalSeconds={spec.pollIntervalSeconds} /> : footerLabel}
          </TextMorph>
        </div>

        <StatusActionButton phase={machine.phase} describedById={footerHintId} onClick={machine.handlePrimaryAction} />
      </footer>

      {/* 原文短语 -> 步骤胶囊飞行变形覆层 */}
      <FlyingTokenLayer tokens={machine.flyingTokens} />
    </article>
  );
}
