import { motion, useReducedMotion } from "framer-motion";
import { type RefObject, useEffect, useRef, useState } from "react";
import { buildScrambledMrzLine, EASE_OUT_EXPO, TIMINGS } from "./constants";
import type { PassengerInfo, PassportStatus } from "./types";

interface PassportScannerProps {
  passenger: PassengerInfo;
  status: PassportStatus;
  /** 扫描光束是否已完成（显示蓝色姓名高亮框） */
  highlighted: boolean;
  /** 供父组件测量姓名高亮框位置，作为飞出胶囊起点 */
  nameHighlightRef: RefObject<HTMLSpanElement | null>;
  /** 扫描光束扫完全部 MRZ 行时回调 */
  onScanSweepEnd: () => void;
}

/**
 * 护照 MRZ 扫描视图：蓝色垂直光束经 translate3d 从左至右匀速扫过，
 * 光束右侧字符按固定节拍随机解码，扫过后锁定真实 MRZ 文本并高亮姓名区段。
 */
export function PassportScanner({
  passenger,
  status,
  highlighted,
  nameHighlightRef,
  onScanSweepEnd
}: PassportScannerProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const boxRef = useRef<HTMLDivElement | null>(null);
  const textRef = useRef<HTMLDivElement | null>(null);
  const beamRef = useRef<HTMLDivElement | null>(null);
  const onScanSweepEndRef = useRef(onScanSweepEnd);
  onScanSweepEndRef.current = onScanSweepEnd;

  const lineLength = Math.max(passenger.mrzLine1.length, passenger.mrzLine2.length);
  const [scanState, setScanState] = useState<{ locked: number; tick: number }>(() => ({
    locked: status === "verified" || prefersReducedMotion ? lineLength : 0,
    tick: 0
  }));

  useEffect(() => {
    if (status !== "reading") return;

    if (prefersReducedMotion) {
      setScanState({ locked: lineLength, tick: 0 });
      onScanSweepEndRef.current();
      return;
    }

    let rafId = 0;
    let startTime = 0;
    let lastTickTime = 0;
    let tick = 0;
    let lastLocked = -1;
    let finished = false;

    const beam = beamRef.current;
    if (beam) {
      beam.style.opacity = "0";
      beam.style.transform = "translate3d(0px, 0px, 0px)";
    }

    const step = (now: number) => {
      if (finished) return;
      if (startTime === 0) {
        startTime = now + TIMINGS.passportScanDelayMs;
      }

      const elapsed = now - startTime;
      const boxWidth = boxRef.current?.clientWidth ?? 360;
      const textWidth = textRef.current?.offsetWidth ?? boxWidth * 0.72;
      const textOffset = textRef.current?.offsetLeft ?? 16;

      if (elapsed < 0) {
        if (now - lastTickTime >= TIMINGS.passportScrambleIntervalMs) {
          lastTickTime = now;
          tick += 1;
          setScanState({ locked: 0, tick });
        }
        rafId = requestAnimationFrame(step);
        return;
      }

      const progress = Math.min(1, elapsed / TIMINGS.passportScanDurationMs);
      const beamX = progress * Math.max(0, boxWidth - 2);
      const opacity = progress < 0.06 ? progress / 0.06 : progress > 0.92 ? (1 - progress) / 0.08 : 1;

      if (beam) {
        beam.style.transform = `translate3d(${beamX.toFixed(1)}px, 0px, 0px)`;
        beam.style.opacity = opacity.toFixed(3);
      }

      const locked = Math.max(
        0,
        Math.min(lineLength, Math.floor(((beamX - textOffset) / Math.max(1, textWidth)) * lineLength))
      );
      const shouldTick = now - lastTickTime >= TIMINGS.passportScrambleIntervalMs;
      if (locked !== lastLocked || shouldTick) {
        if (shouldTick) {
          lastTickTime = now;
          tick += 1;
        }
        lastLocked = locked;
        setScanState({ locked, tick });
      }

      if (progress >= 1) {
        finished = true;
        if (beam) {
          beam.style.opacity = "0";
        }
        setScanState({ locked: lineLength, tick });
        onScanSweepEndRef.current();
        return;
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => {
      finished = true;
      cancelAnimationFrame(rafId);
    };
  }, [lineLength, prefersReducedMotion, status]);

  const isFullyDecoded = scanState.locked >= lineLength || highlighted || status === "verified";
  const line1Text = isFullyDecoded
    ? passenger.mrzLine1
    : buildScrambledMrzLine(passenger.mrzLine1, scanState.locked, scanState.tick, 1);
  const line2Text = isFullyDecoded
    ? passenger.mrzLine2
    : buildScrambledMrzLine(passenger.mrzLine2, scanState.locked, scanState.tick, 2);

  const [rangeStart, rangeEnd] = passenger.mrzNameRange;
  const safeStart = Math.max(0, Math.min(passenger.mrzLine1.length, rangeStart));
  const safeEnd = Math.max(safeStart, Math.min(passenger.mrzLine1.length, rangeEnd));
  const prefix = passenger.mrzLine1.slice(0, safeStart);
  const nameSlice = passenger.mrzLine1.slice(safeStart, safeEnd);
  const suffix = passenger.mrzLine1.slice(safeEnd);

  return (
    <div className="pt-[12px]">
      <div
        ref={boxRef}
        className="relative flex min-h-[66px] items-center overflow-hidden rounded-[12px] border border-[#e3e7ec] bg-white px-[16px] py-[13px]"
      >
        <div
          ref={textRef}
          aria-hidden="true"
          className="relative z-10 inline-block select-none font-mono text-[11.5px] leading-[1.7] tracking-[0.035em] text-[#171a1f]"
        >
          <div className="whitespace-pre">
            {isFullyDecoded ? (
              <>
                {prefix}
                <span ref={nameHighlightRef} className="relative inline-block">
                  <motion.span
                    aria-hidden="true"
                    initial={false}
                    animate={{
                      opacity: highlighted ? 1 : 0,
                      scale: highlighted ? 1 : prefersReducedMotion ? 1 : 0.96
                    }}
                    transition={{ duration: prefersReducedMotion ? 0.08 : 0.2, ease: EASE_OUT_EXPO }}
                    className="pointer-events-none absolute -inset-x-[3px] -inset-y-[1px] rounded-[5px] border border-[#c7d7fe] bg-[#edf2ff]"
                  />
                  <span className="relative z-10">{nameSlice}</span>
                </span>
                {suffix}
              </>
            ) : (
              line1Text
            )}
          </div>
          <div className="whitespace-pre">{line2Text}</div>
        </div>

        {/* 扫描进度对辅助技术透明，不朗读乱码字符 */}
        {status === "reading" && !highlighted && (
          <div
            role="progressbar"
            aria-label="Reading passport photo page"
            aria-valuetext="Scanning"
            className="sr-only"
          />
        )}

        {/* GPU 合成扫描光束 */}
        {status === "reading" && !prefersReducedMotion && (
          <div
            ref={beamRef}
            aria-hidden="true"
            className="fci-scan-beam pointer-events-none absolute inset-y-0 left-0 z-20 w-[2px] opacity-0 will-change-transform"
          />
        )}
      </div>
    </div>
  );
}
