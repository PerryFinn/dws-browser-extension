import { motion } from "framer-motion";
import { memo } from "react";
import { cn } from "@/utils";
import { EASE_SMOOTH } from "./constants";
import { RuleBadgeIcon } from "./rule-icons";
import type { FlyingTokenPayload, RuleTokenTone } from "./types";

const SOURCE_CHIP_CLASSES: Record<RuleTokenTone, string> = {
  blue: "bg-[#e5eeff] text-[#253f96] dark:bg-blue-500/25 dark:text-blue-200",
  green: "bg-[#e2f2e6] text-[#22693b] dark:bg-emerald-500/25 dark:text-emerald-200",
  neutral: "bg-[#efeef1] text-[#18181a] dark:bg-zinc-800 dark:text-zinc-100"
};

const TARGET_PILL_CLASSES: Record<RuleTokenTone, string> = {
  blue: "bg-[#e5eeff] text-[#253f94] dark:bg-blue-500/20 dark:text-blue-200",
  green: "bg-[#e2f2e6] text-[#24693c] dark:bg-emerald-500/20 dark:text-emerald-200",
  neutral: "bg-[#efeef1] text-[#232326] dark:bg-zinc-800 dark:text-zinc-100"
};

const TARGET_ICON_BOX_CLASSES: Record<RuleTokenTone, string> = {
  blue: "bg-[#2257e6] text-white",
  green: "bg-[#179841] text-white",
  neutral: "bg-zinc-600 text-white"
};

/**
 * 单个飞行变形幽灵令牌：
 * - 外层静态锚点负责 `translate3d(-50%, -50%, 0)` 中心对齐，避免与 Framer Motion 的 `x/y/scale` transform 互相覆盖导致跳变；
 * - 内层全程仅驱动合成层属性（`transform` + `opacity`），消除多路 `filter: blur()` 逐帧光栅化卡顿；
 * - 到达终点帧时自动消隐，无需飞行中途反复触发父列表数组重渲染。
 */
function FlyingTokenGhost({ item }: { item: FlyingTokenPayload }) {
  const fromCx = item.from.left + item.from.width / 2;
  const fromCy = item.from.top + item.from.height / 2;
  const toCx = item.to.left + item.to.width / 2;
  const toCy = item.to.top + item.to.height / 2;
  const dx = toCx - fromCx;
  const dy = toCy - fromCy;

  const delaySec = item.delayMs / 1000;
  const durationSec = item.durationMs / 1000;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute z-30"
      style={{
        left: fromCx,
        top: fromCy,
        transform: "translate3d(-50%, -50%, 0)"
      }}
    >
      <motion.div
        className="relative flex items-center justify-center will-change-transform"
        initial={{ x: 0, y: 0, opacity: 0, scale: 1 }}
        animate={{
          x: [0, 0, dx * 0.48, dx, dx],
          y: [0, 0, dy * 0.5, dy, dy],
          opacity: [0, 1, 1, 1, 0],
          scale: [1, 1, 0.985, 1, 1]
        }}
        transition={{
          delay: delaySec,
          duration: durationSec + 0.03,
          times: [0, 0.02, 0.5, 0.94, 1],
          ease: EASE_SMOOTH
        }}
      >
        {/* 前半程：原文短语色块起飞并淡出 */}
        <motion.span
          className={cn(
            "inline-flex items-center whitespace-nowrap rounded-[6px] px-[5px] py-[1px] text-[16px] leading-[1.35] tracking-[-0.014em]",
            SOURCE_CHIP_CLASSES[item.tone]
          )}
          initial={{ opacity: 1, scale: 1 }}
          animate={{ opacity: [1, 0.55, 0], scale: [1, 0.97, 0.93] }}
          transition={{
            delay: delaySec,
            duration: durationSec * 0.52,
            times: [0, 0.5, 1],
            ease: "easeIn"
          }}
        >
          {item.sourceText}
        </motion.span>

        {/* 后半程：目标结构化胶囊渐显并精准落位 */}
        <motion.span
          className={cn(
            "absolute inline-flex h-[30px] items-center gap-[7px] whitespace-nowrap rounded-[8px] text-[13.5px] font-medium leading-none tracking-[-0.01em]",
            item.badgeIcon ? "pl-[6px] pr-[10px]" : "px-[10px]",
            TARGET_PILL_CLASSES[item.tone]
          )}
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: [0, 0.9, 1], scale: [0.94, 1, 1] }}
          transition={{
            delay: delaySec + durationSec * 0.2,
            duration: durationSec * 0.74,
            times: [0, 0.55, 1],
            ease: EASE_SMOOTH
          }}
        >
          {item.badgeIcon ? (
            <span
              className={cn(
                "flex size-[18px] shrink-0 items-center justify-center rounded-[5px]",
                TARGET_ICON_BOX_CLASSES[item.tone]
              )}
            >
              <RuleBadgeIcon icon={item.badgeIcon} className="size-[12px]" />
            </span>
          ) : null}
          <span>{item.targetLabel}</span>
        </motion.span>
      </motion.div>
    </div>
  );
}

interface FlyingTokenLayerProps {
  tokens: readonly FlyingTokenPayload[];
}

/**
 * 卡片内绝对定位飞行覆层，负责把原文中提取出的短语平滑变形成各步骤行的结构化胶囊。
 */
export const FlyingTokenLayer = memo(function FlyingTokenLayer({ tokens }: FlyingTokenLayerProps) {
  if (tokens.length === 0) {
    return null;
  }

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 overflow-visible">
      {tokens.map((item) => (
        <FlyingTokenGhost key={item.id} item={item} />
      ))}
    </div>
  );
});
