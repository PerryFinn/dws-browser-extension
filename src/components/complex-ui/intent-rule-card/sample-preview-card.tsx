import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { memo } from "react";
import { EASE_SMOOTH } from "./constants";
import { TextMorph } from "./slot-swap";
import type { RuleSamplePreview } from "./types";

interface SamplePreviewCardProps {
  visible: boolean;
  preview: RuleSamplePreview;
}

/**
 * 运行态下的实时消息样本预览盒，动态响应用户对任意步骤胶囊（来源表单、表格、Tab、金额列、通知频道）的切换。
 */
export const SamplePreviewCard = memo(function SamplePreviewCard({ visible, preview }: SamplePreviewCardProps) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <AnimatePresence initial={false}>
      {visible ? (
        <motion.div
          key="sample-preview"
          initial={prefersReducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
          animate={prefersReducedMotion ? { opacity: 1 } : { height: "auto", opacity: 1 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
          transition={prefersReducedMotion ? { duration: 0.1, ease: "linear" } : { duration: 0.24, ease: EASE_SMOOTH }}
          className="overflow-hidden"
        >
          <div className="pt-[16px]">
            <div className="rounded-[14px] border border-[#eaeaea] bg-[#f9f9fa] px-[15px] py-[13px] dark:border-white/10 dark:bg-zinc-900/75">
              <div className="mb-[7px] text-[12.5px] font-normal leading-[17px] tracking-[-0.004em] text-[#929197] dark:text-zinc-400">
                <TextMorph contentKey={preview.caption} shiftY={1.5} duration={0.16}>
                  {preview.caption}
                </TextMorph>
              </div>
              <div className="text-[13.5px] font-medium leading-[20px] tracking-[-0.008em] text-[#1f1f22] dark:text-zinc-100">
                <TextMorph contentKey={preview.headline} shiftY={1.5} duration={0.16}>
                  {preview.headline}
                </TextMorph>
              </div>
              <div className="mt-[2px] text-[13px] font-normal leading-[19px] tracking-[-0.005em] text-[#6d6c72] dark:text-zinc-400">
                <TextMorph contentKey={preview.detail} shiftY={1.5} duration={0.16}>
                  {preview.detail}
                </TextMorph>
              </div>
            </div>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
});
