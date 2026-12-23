import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo } from "react";
import { BoardingPass } from "./boarding-pass";
import { EASE_ARC, EASE_OUT_EXPO, evaluateArcPoint, TIMINGS } from "./constants";
import type { FlightInfo, FlyingPassPayload, FlyingPillPayload } from "./types";

interface FlyingPillItemProps {
  pill: FlyingPillPayload;
  onComplete: (id: number) => void;
}

const ARC_SAMPLE_COUNT = 12;

function FlyingPillItem({ pill, onComplete }: FlyingPillItemProps) {
  const fromCenterX = pill.from.left + pill.from.width / 2;
  const fromCenterY = pill.from.top + pill.from.height / 2;
  const toCenterX = pill.to.left + pill.to.width / 2;
  const toCenterY = pill.to.top + pill.to.height / 2;
  const dx = toCenterX - fromCenterX;
  const dy = toCenterY - fromCenterY;

  const totalSec = (pill.holdBeforeMs + pill.flightMs + pill.holdAfterMs + pill.fadeMs) / 1000;

  const keyframes = useMemo(() => {
    const tPopEnd = Math.min(0.08, (pill.holdBeforeMs * 0.45) / 1000) / totalSec;
    const tHoldEnd = pill.holdBeforeMs / 1000 / totalSec;
    const tFlightEnd = (pill.holdBeforeMs + pill.flightMs) / 1000 / totalSec;
    const tFadeStart = (pill.holdBeforeMs + pill.flightMs + pill.holdAfterMs) / 1000 / totalSec;

    const x: number[] = [0, 0, 0];
    const y: number[] = [0, 0, 0];
    const rotate: number[] = [0, 0, 0];
    const scale: number[] = [0.72, 1, 1];
    const opacity: number[] = [0, 1, 1];
    const times: number[] = [0, tPopEnd, tHoldEnd];

    for (let i = 1; i <= ARC_SAMPLE_COUNT; i += 1) {
      const ratio = i / ARC_SAMPLE_COUNT;
      const eased = ratio < 0.5 ? 2 * ratio * ratio : 1 - (-2 * ratio + 2) ** 2 / 2;
      const pt = evaluateArcPoint(dx, dy, eased);
      x.push(pt.x);
      y.push(pt.y);
      rotate.push(pt.rotate);
      scale.push(pt.scale);
      opacity.push(1);
      times.push(Number((tHoldEnd + (tFlightEnd - tHoldEnd) * ratio).toFixed(4)));
    }

    x.push(dx, dx);
    y.push(dy, dy);
    rotate.push(0, 0);
    scale.push(1, 0.94);
    opacity.push(1, 0);
    times.push(Number(tFadeStart.toFixed(4)), 1);

    return { x, y, rotate, scale, opacity, times };
  }, [dx, dy, pill.flightMs, pill.holdAfterMs, pill.holdBeforeMs, totalSec]);

  useEffect(() => {
    const timer = setTimeout(() => onComplete(pill.id), Math.ceil(totalSec * 1000) + 40);
    return () => clearTimeout(timer);
  }, [onComplete, pill.id, totalSec]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute z-30"
      style={{ left: fromCenterX, top: fromCenterY, transform: "translate(-50%, -50%)" }}
    >
      <motion.div
        className="whitespace-nowrap rounded-full bg-[#0e1217] px-[12px] py-[4.5px] text-[12px] font-semibold leading-none tracking-[-0.01em] text-white shadow-[0_8px_18px_-4px_rgba(14,18,23,0.28)] will-change-transform"
        initial={{ x: 0, y: 0, scale: 0.72, rotate: 0, opacity: 0 }}
        animate={{
          x: keyframes.x,
          y: keyframes.y,
          scale: keyframes.scale,
          rotate: keyframes.rotate,
          opacity: keyframes.opacity
        }}
        transition={{ duration: totalSec, times: keyframes.times, ease: "linear" }}
      >
        {pill.label}
      </motion.div>
    </div>
  );
}

interface FlyingOverlayProps {
  pills: readonly FlyingPillPayload[];
  onPillComplete: (id: number) => void;
  flyingPass: FlyingPassPayload | null;
  onPassComplete: (id: number) => void;
  flight: FlightInfo;
  passengerName: string | null;
  seatId: string | null;
  bagSummary: string | null;
}

/**
 * 卡片内部绝对定位飞行覆盖层（相对卡片根节点定位，不受页面滚动或外层居中偏移影响）。
 */
export function FlyingOverlay({
  pills,
  onPillComplete,
  flyingPass,
  onPassComplete,
  flight,
  passengerName,
  seatId,
  bagSummary
}: FlyingOverlayProps) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 overflow-visible">
      <AnimatePresence>
        {pills.map((pill) => (
          <FlyingPillItem key={pill.id} pill={pill} onComplete={onPillComplete} />
        ))}
      </AnimatePresence>

      {flyingPass && (
        <FlyingGhostPass
          key={flyingPass.id}
          payload={flyingPass}
          flight={flight}
          passengerName={passengerName}
          seatId={seatId}
          bagSummary={bagSummary}
          onComplete={onPassComplete}
        />
      )}
    </div>
  );
}

function FlyingGhostPass({
  payload,
  flight,
  passengerName,
  seatId,
  bagSummary,
  onComplete
}: {
  payload: FlyingPassPayload;
  flight: FlightInfo;
  passengerName: string | null;
  seatId: string | null;
  bagSummary: string | null;
  onComplete: (id: number) => void;
}) {
  const fromCx = payload.from.left + payload.from.width / 2;
  const fromCy = payload.from.top + payload.from.height / 2;
  const toCx = payload.to.left + payload.to.width / 2;
  const toCy = payload.to.top + payload.to.height / 2;
  const dx = toCx - fromCx;
  const dy = toCy - fromCy;
  const durationSec = TIMINGS.walletPassFlightMs / 1000;

  useEffect(() => {
    const timer = setTimeout(() => onComplete(payload.id), TIMINGS.walletPassFlightMs + 40);
    return () => clearTimeout(timer);
  }, [onComplete, payload.id]);

  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute z-30 origin-center will-change-transform"
      style={{
        left: payload.from.left,
        top: payload.from.top,
        width: payload.from.width,
        height: payload.from.height,
        filter: "drop-shadow(0 16px 28px rgba(14, 18, 23, 0.2))"
      }}
      initial={{ x: 0, y: 0, scale: 1, rotate: 0, opacity: 1 }}
      animate={{
        x: [0, 4, 8, dx * 0.6, dx],
        y: [0, 18, dy * 0.36, dy * 0.86, dy],
        scale: [1, 0.96, 0.72, 0.28, 0.14],
        rotate: [0, 1.8, 4.2, 1.4, 0],
        opacity: [1, 1, 1, 0.92, 0]
      }}
      transition={{
        duration: durationSec,
        times: [0, 0.18, 0.42, 0.78, 1],
        ease: [EASE_OUT_EXPO, EASE_ARC, EASE_ARC, EASE_OUT_EXPO]
      }}
    >
      <BoardingPass
        flight={flight}
        passengerName={passengerName}
        seatId={seatId}
        bagSummary={bagSummary}
        showBarcode
        staticBarcode
        isGhost
        fixedSize={{ width: payload.from.width, height: payload.from.height }}
      />
    </motion.div>
  );
}
