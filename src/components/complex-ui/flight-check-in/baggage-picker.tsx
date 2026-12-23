import { useReducedMotion } from "framer-motion";
import { Minus, Plus } from "lucide-react";
import { type RefObject, useEffect, useRef, useState } from "react";
import { cn } from "@/utils";
import { TIMINGS } from "./constants";
import { SlotText } from "./slot-text";
import type { BaggageConfig } from "./types";

interface BaggagePickerProps {
  config: BaggageConfig;
  count: number;
  /** 上一次数量，用于决定数字滚槽方向 */
  direction: "up" | "down";
  /** 是否已提交并进入飞出阶段 */
  locked?: boolean;
  /** 胶囊起飞锚点引用（紧贴 kg 右侧与进度条起点之间） */
  pillAnchorRef: RefObject<HTMLSpanElement | null>;
  onChangeCount: (nextCount: number) => void;
}

/**
 * 托运行李件数步进器 + 模拟称重读数 + 额度进度条。
 * 重量数字与 scaleX 进度条共享同一 rAF 指数收敛曲线（1 - e^(-8.5t)），与视频 60fps 称重曲线一致。
 */
export function BaggagePicker({
  config,
  count,
  direction,
  locked = false,
  pillAnchorRef,
  onChangeCount
}: BaggagePickerProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const targetWeight = count * config.unitWeightKg;
  const [displayWeight, setDisplayWeight] = useState(targetWeight);
  const currentWeightRef = useRef(targetWeight);
  const fillRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const applyRatio = (weight: number) => {
      if (!fillRef.current) return;
      const ratio = config.includedWeightKg > 0 ? Math.max(0, Math.min(1, weight / config.includedWeightKg)) : 0;
      fillRef.current.style.transform = `scaleX(${ratio.toFixed(4)})`;
    };

    if (prefersReducedMotion) {
      currentWeightRef.current = targetWeight;
      setDisplayWeight(targetWeight);
      applyRatio(targetWeight);
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();
    let lastRenderedText = currentWeightRef.current.toFixed(1);

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const current = currentWeightRef.current;
      const diff = targetWeight - current;

      if (Math.abs(diff) < 0.03) {
        currentWeightRef.current = targetWeight;
        applyRatio(targetWeight);
        const finalText = targetWeight.toFixed(1);
        if (finalText !== lastRenderedText) {
          setDisplayWeight(targetWeight);
        }
        return;
      }

      const next = current + diff * (1 - Math.exp(-TIMINGS.bagWeightDecayRate * dt));
      currentWeightRef.current = next;
      applyRatio(next);

      const nextText = next.toFixed(1);
      if (nextText !== lastRenderedText) {
        lastRenderedText = nextText;
        setDisplayWeight(next);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [config.includedWeightKg, prefersReducedMotion, targetWeight]);

  const roundedDisplay = Number(displayWeight.toFixed(1));
  const initialRatio =
    config.includedWeightKg > 0 ? Math.max(0, Math.min(1, displayWeight / config.includedWeightKg)) : 0;
  const canDecrement = count > 0 && !locked;
  const canIncrement = count < config.maxBags && !locked;

  return (
    <div className="pt-[14px]">
      <div className="flex items-center">
        {/* 白色胶囊步进器 */}
        <div className="inline-flex h-[36px] shrink-0 items-center rounded-full border border-[#e3e7ec] bg-white px-[5px]">
          <button
            type="button"
            aria-label="Remove checked bag"
            disabled={!canDecrement}
            onClick={() => onChangeCount(count - 1)}
            className={cn(
              "fci-focus-ring flex size-[28px] items-center justify-center rounded-full transition-colors duration-150",
              canDecrement ? "text-[#0e1217] hover:bg-[#f2f4f7]" : "cursor-not-allowed text-[#1c2026]"
            )}
          >
            <Minus className="size-[13px]" strokeWidth={2} />
          </button>

          <SlotText
            contentKey={count}
            direction={direction}
            duration={0.16}
            className="h-[22px] w-[32px]"
            itemClassName="text-[13.5px] font-semibold leading-none tabular-nums text-[#0e1217]"
          >
            {count}
          </SlotText>

          <button
            type="button"
            aria-label="Add checked bag"
            disabled={!canIncrement}
            onClick={() => onChangeCount(count + 1)}
            className={cn(
              "fci-focus-ring flex size-[28px] items-center justify-center rounded-full transition-colors duration-150",
              canIncrement
                ? "text-[#0e1217] hover:bg-[#f2f4f7]"
                : locked
                  ? "cursor-not-allowed text-[#1c2026]"
                  : "cursor-not-allowed text-[#9ca1a8]"
            )}
          >
            <Plus className="size-[13px]" strokeWidth={2} />
          </button>
        </div>

        {/* 称重读数：固定外层最小宽度避免进度条抖动，同时让 kg 紧贴数字 */}
        <div className="ml-[13px] inline-flex min-w-[66px] shrink-0 items-baseline gap-[3px]" aria-hidden="true">
          <span className="text-[21px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-[#0e1217]">
            {roundedDisplay.toFixed(1)}
          </span>
          <span className="text-[12px] font-normal leading-none text-[#787c82]">kg</span>
        </div>

        {/* 胶囊起飞锚点 + 进度条 */}
        <div className="relative ml-[24px] flex flex-1 items-center">
          <span
            ref={pillAnchorRef}
            aria-hidden="true"
            className="pointer-events-none absolute -left-[22px] top-1/2 h-[24px] w-[62px] -translate-y-1/2"
          />
          <div
            role="progressbar"
            aria-label="Checked bag weight"
            aria-valuemin={0}
            aria-valuemax={config.includedWeightKg}
            aria-valuenow={roundedDisplay}
            aria-valuetext={`${roundedDisplay.toFixed(1)} of ${config.includedWeightKg} kilograms`}
            className="h-[6px] w-full overflow-hidden rounded-full bg-[#e4e7eb]"
          >
            <div
              ref={fillRef}
              className="h-full w-full origin-left rounded-full bg-[#0e1217] will-change-transform"
              style={{ transform: `scaleX(${initialRatio.toFixed(4)})` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
