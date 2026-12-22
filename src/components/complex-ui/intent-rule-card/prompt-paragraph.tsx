import { memo } from "react";
import { cn } from "@/utils";
import { resolvePromptTokenDisplayText } from "./constants";
import type { PromptSegment, RuleClarificationSpec, RulePhase, RuleTokenTone } from "./types";
import { isInteractiveRulePhase } from "./use-intent-rule-machine";

interface PromptParagraphProps {
  segments: readonly PromptSegment[];
  stepOrder: readonly string[];
  tokenClarificationLookup: ReadonlyMap<string, RuleClarificationSpec>;
  answers: Readonly<Record<string, string>>;
  phase: RulePhase;
  highlightedTokenIds: ReadonlySet<string>;
  hiddenSourceTokenIds: ReadonlySet<string>;
  activatedStepCount: number;
  inspectedTokenId: string | null;
  hoveredTokenId: string | null;
  getSourceRefCallback: (tokenId: string) => (node: HTMLSpanElement | null) => void;
  onActivateToken: (tokenId: string) => void;
  onHoverToken: (tokenId: string | null) => void;
}

const TOKEN_BACKDROP_TONE: Record<RuleTokenTone, string> = {
  blue: "bg-[#e5eeff] dark:bg-blue-500/20",
  green: "bg-[#e2f2e6] dark:bg-emerald-500/20",
  neutral: "bg-[#efeef1] dark:bg-zinc-800"
};

const TOKEN_HIGHLIGHT_TEXT_TONE: Record<RuleTokenTone, string> = {
  blue: "text-[#253f96] dark:text-blue-300",
  green: "text-[#22693b] dark:text-emerald-300",
  neutral: "text-[#18181a] dark:text-zinc-100"
};

/**
 * 自然语言规则原文展示区：
 * - 使用绝对定位背景层承载高亮色块，确保令牌高亮、隐去起飞与恢复柔灰全过程零文本重排；
 * - 提取完成后支持直接点击或悬停原文实体短语，与下方管线步骤胶囊双向联动。
 */
export const PromptParagraph = memo(function PromptParagraph({
  segments,
  stepOrder,
  tokenClarificationLookup,
  answers,
  phase,
  highlightedTokenIds,
  hiddenSourceTokenIds,
  activatedStepCount,
  inspectedTokenId,
  hoveredTokenId,
  getSourceRefCallback,
  onActivateToken,
  onHoverToken
}: PromptParagraphProps) {
  const isWholeParagraphCrisp = phase === "idle" || phase === "active";
  const isInteractive = isInteractiveRulePhase(phase);
  let cursor = 0;

  return (
    <p
      className={cn(
        "m-0 text-[16px] font-normal leading-[26px] tracking-[-0.014em] transition-colors duration-300 ease-out",
        isWholeParagraphCrisp ? "text-[#18181a] dark:text-zinc-100" : "text-[#95949a] dark:text-zinc-500"
      )}
    >
      {segments.map((segment) => {
        const segmentStart = cursor;
        cursor += segment.text.length;

        if (segment.type === "text") {
          return <span key={`text-${segmentStart}`}>{segment.text}</span>;
        }

        const clarification = tokenClarificationLookup.get(segment.id);
        const selectedOptionId = clarification ? answers[clarification.id] : undefined;
        const displayText = resolvePromptTokenDisplayText(segment.text, clarification, selectedOptionId);

        const isReadingHighlight = highlightedTokenIds.has(segment.id);
        const isInspected = inspectedTokenId === segment.id;
        const isHovered = isInteractive && hoveredTokenId === segment.id && !isInspected;
        const isHiddenInFlight = hiddenSourceTokenIds.has(segment.id);
        const stepIndex = stepOrder.indexOf(segment.stepId);
        const isActivatedSweep = phase === "activating" && stepIndex >= 0 && stepIndex < activatedStepCount;

        const showBackdrop = (isReadingHighlight || isInspected || isHovered) && !isHiddenInFlight;
        const backdropToneClass = isInspected ? TOKEN_BACKDROP_TONE.neutral : TOKEN_BACKDROP_TONE[segment.tone];

        let textColorClass = "";
        if (isReadingHighlight || isHovered) {
          textColorClass = TOKEN_HIGHLIGHT_TEXT_TONE[segment.tone];
        } else if (isInspected || isActivatedSweep) {
          textColorClass = "text-[#18181a] dark:text-zinc-100";
        }

        return (
          // biome-ignore lint/a11y/noStaticElementInteractions: 键盘焦点统一落在下方语义化步骤胶囊按钮上，避免同一实体产生重复 Tab 停靠点，此处提供指针联动快捷入口
          // biome-ignore lint/a11y/useKeyWithClickEvents: 同上，下方对应 StepPill 按钮已完整承载键盘 Enter/Space 交互与无障碍状态
          <span
            key={segment.id}
            ref={getSourceRefCallback(segment.id)}
            onClick={isInteractive ? () => onActivateToken(segment.id) : undefined}
            onPointerEnter={isInteractive ? () => onHoverToken(segment.id) : undefined}
            onPointerLeave={isInteractive ? () => onHoverToken(null) : undefined}
            className={cn(
              "relative inline transition-[color,opacity] duration-180 ease-out",
              isInteractive && "cursor-pointer",
              textColorClass,
              isHiddenInFlight ? "opacity-0 duration-100" : "opacity-100"
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute -inset-x-[4px] -inset-y-[1px] rounded-[6px] transition-[opacity,transform,background-color] duration-180 ease-out",
                backdropToneClass,
                showBackdrop ? (isHovered ? "scale-100 opacity-75" : "scale-100 opacity-100") : "scale-95 opacity-0"
              )}
            />
            <span className="relative z-1">{displayText}</span>
          </span>
        );
      })}
    </p>
  );
});
