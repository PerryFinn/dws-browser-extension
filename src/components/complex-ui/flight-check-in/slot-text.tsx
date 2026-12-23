import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";
import { cn } from "@/utils";
import { EASE_OUT_EXPO } from "./constants";

interface SlotTextProps {
  /** 用于触发垂直滚槽切换的唯一键 */
  contentKey: string | number;
  /** 滚动方向：up 为旧项向上退出、新项自下进入；down 反之 */
  direction?: "up" | "down";
  /** 动画时长（秒） */
  duration?: number;
  /** 外层裁切容器类名 */
  className?: string;
  /** 内层动画元素类名 */
  itemClassName?: string;
  /** 是否以 inline-flex 渲染（适合嵌入句子中的数字滚轮） */
  inline?: boolean;
  /** 垂直位移比例或像素，默认 105% */
  offset?: string | number;
  children: ReactNode;
}

/**
 * 垂直滚槽切换容器，复刻视频中按钮状态、剩余计数、标题与 Wallet 文案的滚动替换动效。
 * 在 prefers-reduced-motion: reduce 下自动退化为无位移即时/轻淡切换。
 */
export function SlotText({
  contentKey,
  direction = "up",
  duration = 0.22,
  className,
  itemClassName,
  inline = false,
  offset = "108%",
  children
}: SlotTextProps) {
  const prefersReducedMotion = useReducedMotion();
  const enterY = direction === "up" ? offset : typeof offset === "number" ? -offset : `-${offset}`;
  const exitY = direction === "up" ? (typeof offset === "number" ? -offset : `-${offset}`) : offset;

  return (
    <span
      className={cn(
        "relative overflow-hidden",
        inline ? "inline-flex items-center justify-center align-baseline" : "flex items-center justify-center",
        className
      )}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={contentKey}
          initial={prefersReducedMotion ? { opacity: 0 } : { y: enterY, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { y: exitY, opacity: 0 }}
          transition={prefersReducedMotion ? { duration: 0.08, ease: "linear" } : { duration, ease: EASE_OUT_EXPO }}
          className={cn(inline ? "inline-flex items-center" : "flex items-center justify-center", itemClassName)}
        >
          {children}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
