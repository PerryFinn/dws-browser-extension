import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { memo, type ReactNode, useEffect, useState } from "react";
import { cn } from "@/utils";
import { EASE_SMOOTH, formatCountdown } from "./constants";

interface TextMorphProps {
  contentKey: string | number;
  className?: string;
  itemClassName?: string;
  /** 是否以行内网格渲染（适用于按钮和胶囊文案） */
  inline?: boolean;
  /** 行内对齐方向（按钮居中，状态栏与胶囊左对齐） */
  align?: "start" | "center";
  /** 切换时附带的轻微垂直位移（像素） */
  shiftY?: number;
  duration?: number;
  children: ReactNode;
}

/**
 * 合成层友好的轻量交叉渐变文本容器：
 * - 采用单格 CSS Grid 叠放进退场节点，避免 `AnimatePresence mode="popLayout"` 同步测量 `getBoundingClientRect` 造成的布局抖动；
 * - 仅驱动 `opacity` 与 `transform`（无 `filter: blur()` 逐帧光栅开销），确保高频点击与阶段切换丝滑跟手。
 */
export function TextMorph({
  contentKey,
  className,
  itemClassName,
  inline = false,
  align = "start",
  shiftY = 2,
  duration = 0.18,
  children
}: TextMorphProps) {
  const prefersReducedMotion = useReducedMotion();

  const initialState = prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: shiftY };
  const animateState = prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 };
  const exitState = prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -shiftY };

  return (
    <span
      className={cn(
        inline ? "inline-grid items-center" : "grid items-center",
        align === "center" ? "justify-items-center" : "justify-items-start",
        className
      )}
    >
      <AnimatePresence initial={false}>
        <motion.span
          key={contentKey}
          initial={initialState}
          animate={animateState}
          exit={exitState}
          transition={prefersReducedMotion ? { duration: 0.08, ease: "linear" } : { duration, ease: EASE_SMOOTH }}
          className={cn(
            "col-start-1 row-start-1 inline-flex items-center",
            inline && "whitespace-nowrap",
            itemClassName
          )}
        >
          {children}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

interface RollingDigitProps {
  char: string;
}

const RollingDigit = memo(function RollingDigit({ char }: RollingDigitProps) {
  const prefersReducedMotion = useReducedMotion();

  if (char === ":") {
    return (
      <span aria-hidden="true" className="inline-block px-[0.5px]">
        :
      </span>
    );
  }

  return (
    <span aria-hidden="true" className="inline-grid h-[18px] w-[0.62em] place-items-center overflow-hidden align-top">
      <AnimatePresence initial={false}>
        <motion.span
          key={char}
          initial={prefersReducedMotion ? { opacity: 0 } : { y: "90%", opacity: 0 }}
          animate={prefersReducedMotion ? { opacity: 1 } : { y: "0%", opacity: 1 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { y: "-90%", opacity: 0 }}
          transition={prefersReducedMotion ? { duration: 0.08, ease: "linear" } : { duration: 0.22, ease: EASE_SMOOTH }}
          className="col-start-1 row-start-1 inline-block leading-[18px] will-change-transform"
        >
          {char}
        </motion.span>
      </AnimatePresence>
    </span>
  );
});

interface CountdownTimerProps {
  /** 轮询周期总秒数（组件挂载后在内部自治倒计时，避免每秒触发整张卡片重渲染） */
  intervalSeconds: number;
  prefix?: string;
  className?: string;
}

/**
 * 局部自治的逐位滚槽倒计时组件：
 * - 将每秒状态更新隔离在倒计时子树内部，运行态下父级卡片、段落与胶囊列表零重渲染；
 * - 仅发生数值变化的单个数字位纵向滚动，静止数字保持稳定。
 */
export const CountdownTimer = memo(function CountdownTimer({
  intervalSeconds,
  prefix = "Next check in ",
  className
}: CountdownTimerProps) {
  const [seconds, setSeconds] = useState(intervalSeconds);

  useEffect(() => {
    setSeconds(intervalSeconds);
    const interval = setInterval(() => {
      setSeconds((prev) => (prev <= 1 ? intervalSeconds : prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [intervalSeconds]);

  const formatted = formatCountdown(seconds);
  const chars = formatted.split("");

  return (
    <span className={cn("inline-flex items-center tabular-nums", className)}>
      <span className="sr-only">
        {prefix}
        {formatted}
      </span>
      <span aria-hidden="true" className="whitespace-pre">
        {prefix}
      </span>
      <span aria-hidden="true" className="inline-flex items-center">
        {chars.map((char, index) => {
          const slotFromRight = chars.length - 1 - index;
          return <RollingDigit key={slotFromRight} char={char} />;
        })}
      </span>
    </span>
  );
});
