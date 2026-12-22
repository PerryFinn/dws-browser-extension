import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { memo, useId } from "react";
import { cn } from "@/utils";
import { EASE_SMOOTH, resolveClarificationQuestion } from "./constants";
import { CheckMarkIcon } from "./rule-icons";
import type { RuleClarificationSpec } from "./types";

interface ClarificationPanelProps {
  clarification: RuleClarificationSpec | undefined;
  answers: Readonly<Record<string, string>>;
  panelId: string;
  onSelect: (clarificationId: string, optionId: string) => void;
}

/**
 * 行内胶囊澄清 / 参数切换面板：
 * - 紧随对应步骤行展开，允许用户在首次澄清或后续点击任意胶囊时直接切换关联资源/字段；
 * - 同一行内切换不同胶囊（如 Website form <-> sales@inbox）时保持外层容器稳定展开，仅在内部平滑更新内容。
 */
export const ClarificationPanel = memo(function ClarificationPanel({
  clarification,
  answers,
  panelId,
  onSelect
}: ClarificationPanelProps) {
  const prefersReducedMotion = useReducedMotion();
  const questionId = useId();

  const selectedOptionId = clarification ? (answers[clarification.id] ?? clarification.defaultOptionId) : undefined;
  const questionText = clarification ? resolveClarificationQuestion(clarification, answers) : "";

  return (
    <AnimatePresence initial={false}>
      {clarification ? (
        <motion.div
          key="step-clarification-panel"
          id={panelId}
          role="group"
          aria-labelledby={questionId}
          initial={prefersReducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
          animate={prefersReducedMotion ? { opacity: 1 } : { height: "auto", opacity: 1 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
          transition={prefersReducedMotion ? { duration: 0.1, ease: "linear" } : { duration: 0.22, ease: EASE_SMOOTH }}
          className="relative z-1 overflow-hidden"
        >
          <div className="pt-[12px] pb-[4px]">
            <div className="rounded-[14px] border border-[#eaeaea] bg-[#f9f9fa] px-[14px] py-[13px] dark:border-white/10 dark:bg-zinc-900/75">
              <p
                id={questionId}
                className="m-0 mb-[10px] text-[13px] font-normal leading-[18px] tracking-[-0.006em] text-[#353438] dark:text-zinc-200"
              >
                {questionText}
              </p>

              <div className="flex flex-wrap items-center gap-[8px]">
                {clarification.options.map((option) => {
                  const isSelected = selectedOptionId === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => onSelect(clarification.id, option.id)}
                      className={cn(
                        "inline-flex min-h-[34px] cursor-pointer items-center gap-[6px] rounded-[9px] border bg-white px-[11px] py-[6px] text-left text-[13px] leading-[18px] tracking-[-0.008em] shadow-[0_1px_2px_rgba(16,18,22,0.05)] transition-[border-color,background-color,box-shadow,transform] duration-140 ease-out active:scale-[0.98]",
                        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2257e6]",
                        "pointer-coarse:min-h-[40px]",
                        isSelected
                          ? "border-[#c9c9d2] bg-white shadow-[0_1px_3px_rgba(16,18,22,0.08)] hover:border-[#b6b6c0] dark:border-white/25 dark:bg-zinc-800"
                          : "border-[#e4e4e7] hover:border-[#cfcfd6] hover:bg-[#fcfcfd] dark:border-white/12 dark:bg-zinc-800/85 dark:hover:border-white/20 dark:hover:bg-zinc-800"
                      )}
                    >
                      {isSelected ? (
                        <CheckMarkIcon className="size-[13px] shrink-0 text-[#18181a] dark:text-zinc-100" />
                      ) : null}
                      <span className="font-semibold text-[#18181a] dark:text-zinc-100">{option.label}</span>
                      <span className="font-normal text-[#8e8d94] dark:text-zinc-400">{option.description}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
});
