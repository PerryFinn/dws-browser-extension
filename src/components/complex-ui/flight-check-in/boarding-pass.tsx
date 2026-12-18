import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Plane } from "lucide-react";
import { type RefObject, useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/utils";
import { BARCODE_BARS, buildTicketPath, EASE_OUT_EXPO, TIMINGS } from "./constants";
import type { BoardingPassSlotKey, FlightInfo } from "./types";

const TICKET_SPLIT_RATIO = 0.727;
const TICKET_CORNER_RADIUS = 18;
const TICKET_NOTCH_RADIUS = 9.5;
const FALLBACK_WIDTH = 396;
const FALLBACK_HEIGHT = 156;

export interface BoardingPassSlotRefs {
  passenger: RefObject<HTMLSpanElement | null>;
  seat: RefObject<HTMLSpanElement | null>;
  bag: RefObject<HTMLSpanElement | null>;
}

interface BoardingPassProps {
  flight: FlightInfo;
  /** 已落位显示的乘客姓名；为 null 时显示微光骨架条 */
  passengerName: string | null;
  /** 用于预测量落位中心的待显示乘客姓名 */
  pendingPassengerLabel?: string;
  /** 已落位显示的座位号；为 null 时显示微光骨架条 */
  seatId: string | null;
  /** 用于预测量落位中心的待显示座位号 */
  pendingSeatLabel?: string;
  /** 已落位显示的行李摘要；为 null 时显示微光骨架条 */
  bagSummary: string | null;
  /** 用于预测量落位中心的待显示行李摘要 */
  pendingBagLabel?: string;
  /** 是否显示条形码 */
  showBarcode: boolean;
  /** 是否跳过条码生长动画直接静止渲染（用于飞入 Wallet 的幽灵登机牌） */
  staticBarcode?: boolean;
  /** 是否为装饰性幽灵副本 */
  isGhost?: boolean;
  /** 幽灵副本显式尺寸，避免额外 ResizeObserver */
  fixedSize?: { width: number; height: number };
  /** 登机牌根节点引用（用于测量飞入 Wallet 起点） */
  containerRef?: RefObject<HTMLDivElement | null>;
  /** 三个动态槽位测量引用（用于计算胶囊飞入落点） */
  slotRefs?: BoardingPassSlotRefs;
  className?: string;
}

interface SlotFieldProps {
  slot: BoardingPassSlotKey;
  label: string;
  value: string | null;
  measureLabel?: string;
  skeletonWidthClass: string;
  valueClassName?: string;
  anchorRef?: RefObject<HTMLSpanElement | null>;
  prefersReducedMotion: boolean;
  isGhost: boolean;
}

function SlotField({
  label,
  value,
  measureLabel,
  skeletonWidthClass,
  valueClassName,
  anchorRef,
  prefersReducedMotion,
  isGhost
}: SlotFieldProps) {
  const ghostText = value ?? measureLabel;

  return (
    <div className="min-w-0">
      <div className="mb-[7px] text-[9.5px] font-normal leading-none tracking-[0.06em] text-[#8e9298] uppercase">
        {label}
      </div>
      <div className="relative flex h-[21px] items-center">
        {/* 隐藏的宽度锚点：让飞行胶囊精准落位到真实文案中心，兼容任意自定义姓名与行李文本 */}
        {!isGhost && (
          <span
            ref={anchorRef}
            aria-hidden="true"
            className={cn(
              "pointer-events-none invisible inline-block whitespace-nowrap text-[14.5px] font-semibold leading-none tracking-[-0.015em]",
              !ghostText && skeletonWidthClass,
              valueClassName
            )}
          >
            {ghostText || "\u00A0"}
          </span>
        )}
        <div className={cn("flex items-center", !isGhost && "absolute inset-0")}>
          <AnimatePresence mode="wait" initial={false}>
            {value ? (
              <motion.span
                key={`val-${value}`}
                initial={isGhost ? false : { opacity: 0, scale: prefersReducedMotion ? 1 : 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: prefersReducedMotion ? 0.08 : 0.18, ease: EASE_OUT_EXPO }}
                className={cn(
                  "whitespace-nowrap text-[14.5px] font-semibold leading-none tracking-[-0.015em] text-[#0e1217]",
                  valueClassName
                )}
              >
                {value}
              </motion.span>
            ) : (
              <motion.span
                key="skeleton"
                initial={false}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.14 }}
                aria-hidden="true"
                className={cn("fci-skeleton block h-[11px] rounded-full", skeletonWidthClass)}
              />
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

function BoardingBarcode({
  visible,
  staticRender,
  prefersReducedMotion
}: {
  visible: boolean;
  staticRender: boolean;
  prefersReducedMotion: boolean;
}) {
  if (!visible) return null;
  const skipAnimation = staticRender || prefersReducedMotion;

  return (
    <svg
      viewBox="0 0 126 140"
      className="mt-[12px] h-[74px] w-[68px] shrink-0 overflow-visible"
      role="img"
      aria-label="Boarding pass barcode"
    >
      {BARCODE_BARS.map((bar, index) => (
        <motion.rect
          key={bar.x}
          x={bar.x}
          y={0}
          width={bar.width}
          height={140}
          fill="#111415"
          style={{ transformOrigin: `${bar.x + bar.width / 2}px 140px` }}
          initial={skipAnimation ? false : { scaleY: 0, opacity: 0.4 }}
          animate={{ scaleY: 1, opacity: 1 }}
          transition={
            skipAnimation
              ? { duration: 0 }
              : {
                  duration: TIMINGS.barcodeBarDurationSec,
                  delay: index * TIMINGS.barcodeBarStaggerSec,
                  ease: EASE_OUT_EXPO
                }
          }
        />
      ))}
    </svg>
  );
}

/**
 * 登机牌主视觉卡片，支持左右主副联虚线撕口、真正透明的上下半圆凹槽及连续描边。
 */
export function BoardingPass({
  flight,
  passengerName,
  pendingPassengerLabel,
  seatId,
  pendingSeatLabel,
  bagSummary,
  pendingBagLabel,
  showBarcode,
  staticBarcode = false,
  isGhost = false,
  fixedSize,
  containerRef,
  slotRefs,
  className
}: BoardingPassProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const localRef = useRef<HTMLDivElement | null>(null);
  const [measuredSize, setMeasuredSize] = useState<{ width: number; height: number }>({
    width: FALLBACK_WIDTH,
    height: FALLBACK_HEIGHT
  });

  useEffect(() => {
    if (isGhost || fixedSize) return;
    const node = localRef.current;
    if (!node) return;

    const update = (nextWidth: number, nextHeight: number) => {
      if (nextWidth <= 0 || nextHeight <= 0) return;
      setMeasuredSize((prev) =>
        Math.abs(prev.width - nextWidth) < 0.5 && Math.abs(prev.height - nextHeight) < 0.5
          ? prev
          : { width: nextWidth, height: nextHeight }
      );
    };

    const rect = node.getBoundingClientRect();
    update(rect.width, rect.height);

    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const box = entry.borderBoxSize?.[0];
      if (box) {
        update(box.inlineSize, box.blockSize);
      } else {
        update(entry.contentRect.width, entry.contentRect.height);
      }
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [fixedSize, isGhost]);

  const width = fixedSize?.width ?? measuredSize.width;
  const height = fixedSize?.height ?? measuredSize.height;
  const ticketPath = buildTicketPath(width, height, TICKET_CORNER_RADIUS, TICKET_SPLIT_RATIO, TICKET_NOTCH_RADIUS);
  const splitX = 0.5 + (width - 1) * TICKET_SPLIT_RATIO;

  const setRefs = useCallback(
    (node: HTMLDivElement | null) => {
      localRef.current = node;
      if (containerRef) {
        containerRef.current = node;
      }
    },
    [containerRef]
  );

  return (
    <div
      ref={setRefs}
      aria-hidden={isGhost || undefined}
      className={cn("relative flex h-[156px] w-full select-none", className)}
      style={fixedSize ? { width: fixedSize.width, height: fixedSize.height } : undefined}
    >
      {/* 连续 SVG 轮廓：提供精确半圆凹槽与 1px 描边，凹槽区域保持透明 */}
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${width} ${height}`}
        className="pointer-events-none absolute inset-0 h-full w-full"
        preserveAspectRatio="none"
      >
        <path d={ticketPath} fill="#f5f7f9" stroke="#e4e7eb" strokeWidth="1" />
        <line
          x1={splitX}
          y1={TICKET_NOTCH_RADIUS + 5}
          x2={splitX}
          y2={height - TICKET_NOTCH_RADIUS - 5}
          stroke="#cccfcf"
          strokeWidth="1.5"
          strokeDasharray="4 4.5"
          strokeLinecap="round"
        />
      </svg>

      {/* 左侧主联：航线 + 乘客/座位/登机口 */}
      <div className="relative z-10 flex w-[72.7%] flex-col justify-between px-[21px] pt-[22px] pb-[23px]">
        <div className="flex items-start justify-between">
          <div>
            <div className="text-[27px] font-semibold leading-none tracking-[-0.03em] text-[#0e1217]">
              {flight.origin.code}
            </div>
            <div className="mt-[6px] text-[11px] font-normal leading-none text-[#7c7c7e]">{flight.origin.city}</div>
          </div>

          <div className="mt-[5px] flex items-center gap-[8px]" aria-hidden="true">
            <span className="h-px w-[22px] bg-[#d0d4d9]" />
            <Plane className="size-[17.5px] text-[#9fa3a9]" strokeWidth={1.65} />
            <span className="h-px w-[22px] bg-[#d0d4d9]" />
          </div>

          <div className="text-right">
            <div className="text-[27px] font-semibold leading-none tracking-[-0.03em] text-[#0e1217]">
              {flight.destination.code}
            </div>
            <div className="mt-[6px] text-[11px] font-normal leading-none text-[#7c7c7e]">
              {flight.destination.city}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-[124px_62px_1fr] items-end">
          <SlotField
            slot="passenger"
            label="Passenger"
            value={passengerName}
            measureLabel={pendingPassengerLabel}
            skeletonWidthClass="w-[80px]"
            anchorRef={slotRefs?.passenger}
            prefersReducedMotion={prefersReducedMotion}
            isGhost={isGhost}
          />
          <SlotField
            slot="seat"
            label="Seat"
            value={seatId}
            measureLabel={pendingSeatLabel}
            skeletonWidthClass="w-[34px]"
            anchorRef={slotRefs?.seat}
            prefersReducedMotion={prefersReducedMotion}
            isGhost={isGhost}
          />
          <div className="min-w-0">
            <div className="mb-[7px] text-[9.5px] font-normal leading-none tracking-[0.06em] text-[#8e9298] uppercase">
              Gate
            </div>
            <div className="flex h-[21px] items-center">
              <span className="text-[14.5px] font-semibold leading-none tracking-[-0.015em] text-[#0e1217]">
                {flight.gate}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 右侧副联：行李 + 条形码 */}
      <div className="relative z-10 flex w-[27.3%] flex-col items-start px-[19px] pt-[21px] pb-[18px]">
        <SlotField
          slot="bag"
          label="Bag"
          value={bagSummary}
          measureLabel={pendingBagLabel}
          skeletonWidthClass="w-[52px]"
          valueClassName="text-[14px] tabular-nums"
          anchorRef={slotRefs?.bag}
          prefersReducedMotion={prefersReducedMotion}
          isGhost={isGhost}
        />
        <BoardingBarcode
          visible={showBarcode}
          staticRender={staticBarcode}
          prefersReducedMotion={prefersReducedMotion}
        />
      </div>
    </div>
  );
}
