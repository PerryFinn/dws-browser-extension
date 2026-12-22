import { motion, useReducedMotion } from "framer-motion";
import { memo, useId } from "react";
import { cn } from "@/utils";
import { ClarificationPanel } from "./clarification-panel";
import { EASE_SMOOTH, resolvePillDisplayLabel } from "./constants";
import { ChevronDownIcon, RuleBadgeIcon, RuleStepIcon } from "./rule-icons";
import { TextMorph } from "./slot-swap";
import type { RuleClarificationSpec, RulePhase, RuleStepPillSpec, RuleStepSpec, RuleTokenTone } from "./types";
import { isInteractiveRulePhase } from "./use-intent-rule-machine";

interface PipelineStepListProps {
  steps: readonly RuleStepSpec[];
  clarificationLookup: ReadonlyMap<string, RuleClarificationSpec>;
  phase: RulePhase;
  landedTokenIds: ReadonlySet<string>;
  answers: Readonly<Record<string, string>>;
  openClarificationId: string | null;
  inspectedTokenId: string | null;
  hoveredTokenId: string | null;
  activatedStepCount: number;
  getTargetRefCallback: (tokenId: string) => (node: HTMLElement | null) => void;
  onActivateToken: (tokenId: string) => void;
  onHoverToken: (tokenId: string | null) => void;
  onSelectClarification: (clarificationId: string, optionId: string) => void;
}

const PILL_INTERACTIVE_TONE: Record<RuleTokenTone, { idle: string; active: string }> = {
  blue: {
    idle: "border-transparent bg-[#e5eeff] text-[#253f94] hover:border-[#bfd3ff] hover:bg-[#dce8ff] dark:bg-blue-500/18 dark:text-blue-200 dark:hover:border-blue-400/35 dark:hover:bg-blue-500/26",
    active:
      "border-[#7ca0f8] bg-[#dce8ff] text-[#1d3582] dark:border-blue-400/55 dark:bg-blue-500/28 dark:text-blue-100"
  },
  green: {
    idle: "border-transparent bg-[#e2f2e6] text-[#24693c] hover:border-[#afdcb9] hover:bg-[#d6ecdc] dark:bg-emerald-500/18 dark:text-emerald-200 dark:hover:border-emerald-400/35 dark:hover:bg-emerald-500/26",
    active:
      "border-[#66bb7f] bg-[#d6ecdc] text-[#1c5831] dark:border-emerald-400/55 dark:bg-emerald-500/28 dark:text-emerald-100"
  },
  neutral: {
    idle: "border-transparent bg-[#efeef1] text-[#232326] hover:border-[#d5d4dc] hover:bg-[#e7e6eb] dark:bg-zinc-800 dark:text-zinc-100 dark:hover:border-zinc-600 dark:hover:bg-zinc-700/85",
    active: "border-[#9f9ea6] bg-[#e9e8ed] text-[#18181a] dark:border-zinc-500 dark:bg-zinc-700/90 dark:text-zinc-50"
  }
};

const BADGE_BG_BY_TONE: Record<RuleTokenTone, string> = {
  blue: "bg-[#2257e6] text-white",
  green: "bg-[#179841] text-white",
  neutral: "bg-zinc-600 text-white"
};

interface StepPillProps {
  pill: RuleStepPillSpec;
  clarification: RuleClarificationSpec | undefined;
  phase: RulePhase;
  isLanded: boolean;
  selectedOptionId: string | undefined;
  isPanelOpen: boolean;
  isInspected: boolean;
  isPeerHovered: boolean;
  panelId: string;
  refCallback: (node: HTMLElement | null) => void;
  onActivateToken: (tokenId: string) => void;
  onHoverToken: (tokenId: string | null) => void;
}

const StepPill = memo(function StepPill({
  pill,
  clarification,
  phase,
  isLanded,
  selectedOptionId,
  isPanelOpen,
  isInspected,
  isPeerHovered,
  panelId,
  refCallback,
  onActivateToken,
  onHoverToken
}: StepPillProps) {
  const effectiveOptionId = selectedOptionId ?? clarification?.defaultOptionId;
  const isClarificationResolved = Boolean(clarification && effectiveOptionId);
  const isMandatoryClarification = Boolean(clarification && !clarification.defaultOptionId);
  const isUnresolvedPrompting = isMandatoryClarification && !isClarificationResolved && phase === "needs-input";
  const displayLabel = resolvePillDisplayLabel(pill, clarification, selectedOptionId);
  const isInteractive = isLanded && isInteractiveRulePhase(phase);

  // 与参考视频对齐：原本存在歧义的必答胶囊在澄清后展示下拉小箭头
  const showChevron = isMandatoryClarification && isClarificationResolved;
  const isHighlightedActive = (isPanelOpen && isClarificationResolved) || isInspected || isPeerHovered;
  const toneClasses = PILL_INTERACTIVE_TONE[pill.tone];

  return (
    <button
      ref={refCallback}
      type="button"
      disabled={!isInteractive}
      aria-expanded={clarification ? isPanelOpen : undefined}
      aria-controls={clarification ? panelId : undefined}
      aria-pressed={!clarification ? isInspected : undefined}
      onClick={() => onActivateToken(pill.tokenId)}
      onPointerEnter={isInteractive ? () => onHoverToken(pill.tokenId) : undefined}
      onPointerLeave={isInteractive ? () => onHoverToken(null) : undefined}
      className={cn(
        "inline-flex h-[30px] items-center rounded-[8px] border text-[13.5px] font-medium leading-none tracking-[-0.01em] select-none transition-[background-color,color,border-color,opacity,transform] duration-150 ease-out",
        pill.badgeIcon ? "gap-[7px] pl-[6px] pr-[10px]" : "gap-[5px] px-[10px]",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2257e6]",
        "pointer-coarse:min-h-[34px]",
        isInteractive ? "cursor-pointer active:scale-[0.98]" : "cursor-default",
        !isLanded && "pointer-events-none opacity-0",
        isUnresolvedPrompting
          ? "border-dashed border-[#dab78f] bg-[#fff4e3] text-[#7f4a1f] hover:border-[#cc9f6e] hover:bg-[#ffedd3] dark:border-amber-400/50 dark:bg-amber-500/15 dark:text-amber-200"
          : isHighlightedActive
            ? toneClasses.active
            : toneClasses.idle
      )}
    >
      {pill.badgeIcon ? (
        <span
          className={cn(
            "flex size-[18px] shrink-0 items-center justify-center rounded-[5px]",
            BADGE_BG_BY_TONE[pill.tone]
          )}
        >
          <RuleBadgeIcon icon={pill.badgeIcon} className="size-[12px]" />
        </span>
      ) : null}

      <TextMorph inline contentKey={displayLabel} shiftY={1.5} duration={0.16} itemClassName="leading-none">
        {displayLabel}
      </TextMorph>

      {showChevron ? (
        <ChevronDownIcon
          className={cn(
            "size-[13px] shrink-0 text-[#7d7c84] transition-transform duration-200 ease-out dark:text-zinc-400",
            isPanelOpen && "rotate-180"
          )}
        />
      ) : null}
    </button>
  );
});

/**
 * 结构化管线步骤列表：
 * - 左侧呈现步骤图标、垂直运行连线与动作名称（仅用纯透明度渐显，确保飞行测量首帧目标胶囊坐标零偏移）；
 * - 右侧承载全部可点击交互的实体胶囊及按步骤行就地展开的选项切换面板。
 */
export const PipelineStepList = memo(function PipelineStepList({
  steps,
  clarificationLookup,
  phase,
  landedTokenIds,
  answers,
  openClarificationId,
  inspectedTokenId,
  hoveredTokenId,
  activatedStepCount,
  getTargetRefCallback,
  onActivateToken,
  onHoverToken,
  onSelectClarification
}: PipelineStepListProps) {
  const prefersReducedMotion = useReducedMotion();
  const basePanelId = useId();

  return (
    <ol className="m-0 flex list-none flex-col p-0" aria-label="Automation steps">
      {steps.map((step, index) => {
        const isLastStep = index === steps.length - 1;
        const isStepLit = phase === "active" || (phase === "activating" && index < activatedStepCount);
        const isConnectorVisible =
          !isLastStep && (phase === "active" || (phase === "activating" && index < activatedStepCount));

        const clarificationPanelId = `${basePanelId}-${step.id}`;

        // 支持同一行多个胶囊各自绑定配置项：查找当前步骤中处于打开态的配置项
        let activeStepClarification: RuleClarificationSpec | undefined;
        for (const pill of step.pills) {
          if (pill.clarificationId && pill.clarificationId === openClarificationId) {
            activeStepClarification = clarificationLookup.get(pill.clarificationId);
            break;
          }
        }

        return (
          <motion.li
            key={step.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={
              prefersReducedMotion ? { duration: 0.08 } : { duration: 0.2, delay: index * 0.03, ease: EASE_SMOOTH }
            }
            className={cn("relative", !isLastStep && "pb-[13px]")}
          >
            {/* 图标之间的垂直连线：在开启扫描与运行态中贯通上下步骤图标中心 */}
            {!isLastStep ? (
              <motion.span
                aria-hidden="true"
                initial={false}
                animate={isConnectorVisible ? { scaleY: 1, opacity: 1 } : { scaleY: 0, opacity: 0 }}
                transition={prefersReducedMotion ? { duration: 0.08 } : { duration: 0.18, ease: EASE_SMOOTH }}
                style={{ originY: 0 }}
                className="pointer-events-none absolute top-[28px] bottom-[-2px] left-[8.5px] w-[1px] bg-[#cfcfd4] dark:bg-zinc-600"
              />
            ) : null}

            <div className="flex items-start gap-[12px]">
              <div className="flex min-h-[30px] w-[124px] shrink-0 items-center gap-[10px]">
                <span
                  className={cn(
                    "relative z-1 flex size-[18px] shrink-0 items-center justify-center transition-colors duration-200 ease-out",
                    isStepLit ? "text-[#313034] dark:text-zinc-100" : "text-[#919097] dark:text-zinc-500"
                  )}
                >
                  <RuleStepIcon icon={step.icon} className="size-[16px]" />
                </span>
                <span className="text-[13.5px] font-normal leading-[20px] tracking-[-0.008em] text-[#616165] dark:text-zinc-400">
                  {step.label}
                </span>
              </div>

              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-[7px]">
                {step.pills.map((pill) => {
                  const pillClarification = pill.clarificationId
                    ? clarificationLookup.get(pill.clarificationId)
                    : undefined;
                  return (
                    <StepPill
                      key={pill.tokenId}
                      pill={pill}
                      clarification={pillClarification}
                      phase={phase}
                      isLanded={landedTokenIds.has(pill.tokenId)}
                      selectedOptionId={pillClarification ? answers[pillClarification.id] : undefined}
                      isPanelOpen={Boolean(pillClarification && openClarificationId === pillClarification.id)}
                      isInspected={inspectedTokenId === pill.tokenId}
                      isPeerHovered={hoveredTokenId === pill.tokenId}
                      panelId={clarificationPanelId}
                      refCallback={getTargetRefCallback(pill.tokenId)}
                      onActivateToken={onActivateToken}
                      onHoverToken={onHoverToken}
                    />
                  );
                })}
              </div>
            </div>

            <ClarificationPanel
              clarification={activeStepClarification}
              answers={answers}
              panelId={clarificationPanelId}
              onSelect={onSelectClarification}
            />
          </motion.li>
        );
      })}
    </ol>
  );
});
