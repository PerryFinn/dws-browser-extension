import type { BaggageConfig, CheckInStepId, FlightInfo, PassengerInfo, SeatConfig, SeatDefinition } from "./types";

export const STEP_ORDER: readonly CheckInStepId[] = ["passport", "seat", "bag"];

export const DEFAULT_FLIGHT: FlightInfo = {
  flightNumber: "208",
  dateLabel: "10 DEC",
  origin: { code: "JFK", city: "New York" },
  destination: { code: "LIS", city: "Lisbon" },
  gate: "B12",
  boardingTime: "08:10"
};

export const DEFAULT_PASSENGER: PassengerInfo = {
  fullName: "Mika Ruiz",
  mrzLine1: "P<USARUIZ<<MIKA<<<<<<<<<<<<<<<<<<",
  mrzLine2: "5129804471USA9103154F3012019<<<<<",
  mrzNameRange: [5, 19]
};

const SEAT_COLUMNS: readonly SeatDefinition["column"][] = ["A", "B", "C", "D", "E", "F"];
const SEAT_ROWS = [13, 14, 15] as const;

const DEFAULT_OCCUPIED_SEATS = new Set(["13B", "13C", "13D", "13E", "14E", "15A", "15C", "15D", "15E"]);

const getSeatPosition = (column: SeatDefinition["column"]): SeatDefinition["position"] => {
  if (column === "A" || column === "F") return "window";
  if (column === "C" || column === "D") return "aisle";
  return "middle";
};

export const DEFAULT_SEATS: readonly SeatDefinition[] = SEAT_ROWS.flatMap((row) =>
  SEAT_COLUMNS.map((column) => {
    const id = `${row}${column}`;
    return {
      id,
      row,
      column,
      occupied: DEFAULT_OCCUPIED_SEATS.has(id),
      position: getSeatPosition(column)
    };
  })
);

export const DEFAULT_SEAT_CONFIG: SeatConfig = {
  seats: DEFAULT_SEATS,
  subtitle: "Window seats left: 3"
};

export const DEFAULT_BAGGAGE_CONFIG: BaggageConfig = {
  unitWeightKg: 18.4,
  includedWeightKg: 23,
  maxBags: 3
};

/** 从参考视频 1080p 帧精确测得的 17 根条码竖条 (viewBox="0 0 126 140") */
export const BARCODE_BARS: readonly { x: number; width: number }[] = [
  { x: 0, width: 2 },
  { x: 9, width: 3 },
  { x: 14, width: 5 },
  { x: 22, width: 5 },
  { x: 30, width: 2 },
  { x: 35, width: 7 },
  { x: 45, width: 2 },
  { x: 53, width: 2 },
  { x: 58, width: 7 },
  { x: 72, width: 5 },
  { x: 80, width: 5 },
  { x: 92, width: 2 },
  { x: 101, width: 3 },
  { x: 107, width: 2 },
  { x: 112, width: 2 },
  { x: 117, width: 3 },
  { x: 123, width: 3 }
];

export const MRZ_SCRAMBLE_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<";

/** 统一动效缓动曲线 */
export const EASE_OUT_EXPO = [0.22, 1, 0.36, 1] as const;
export const EASE_IN_OUT_SMOOTH = [0.4, 0, 0.2, 1] as const;
export const EASE_ARC = [0.28, 0.08, 0.24, 1] as const;

/** 与参考视频 60fps 帧对齐的关键时序（毫秒） */
export const TIMINGS = {
  passportScanDelayMs: 90,
  passportScanDurationMs: 740,
  passportScrambleIntervalMs: 38,
  passportHighlightToPillMs: 30,
  pillHoldBeforeMs: 180,
  pillFlightMs: 310,
  pillHoldAfterMs: 100,
  pillFadeMs: 140,
  /** 护照/座位/行李起飞后触发 Verified/14A/Added 状态滚动的延时 */
  pillToStatusMs: 160,
  /** 胶囊开始收尾并折叠步骤卡的偏移（相对起飞开始） */
  pillToDismissOffsetMs: 160,
  /** 落位文字淡入与剩余计数更新的偏移 */
  pillToLandOffsetMs: 60,
  /** 行李称重指数收敛时间常数（1 / 秒） */
  bagWeightDecayRate: 9.5,
  /** 首次增加行李后待读数稳态在 18.4 kg 再自动提交的延时 */
  bagAutoCommitMs: 620,
  /** 连续调整行李件数时延长防抖，避免打断用户 */
  bagAdjustCommitMs: 760,
  /** 条码单条动画时长与逐条错峰间隔 */
  barcodeBarDurationSec: 0.19,
  barcodeBarStaggerSec: 0.015,
  /** 全部完成后标题翻滚与 Wallet 按钮出现的延时 */
  completeToWalletRevealMs: 280,
  /** 登机牌幽灵缩放入 Wallet 的总时长 */
  walletPassFlightMs: 460,
  /** 幽灵入袋完成后按钮变绿的延时 */
  walletFlightToGreenMs: 500,
  /** 模糊淡出重置的半程时长 */
  resetHalfMs: 290
} as const;

/** 计算指定步骤集合中尚未完成的剩余数量 */
export function computeRemainingCount(completed: ReadonlySet<CheckInStepId>): number {
  let remaining = 0;
  for (const step of STEP_ORDER) {
    if (!completed.has(step)) remaining += 1;
  }
  return remaining;
}

/** 查找当前应自动展开的下一个未完成步骤 */
export function getNextOpenStep(completed: ReadonlySet<CheckInStepId>): CheckInStepId | null {
  for (const step of STEP_ORDER) {
    if (!completed.has(step)) return step;
  }
  return null;
}

/** 计算剩余可用靠窗座位数 */
export function computeWindowSeatsLeft(seats: readonly SeatDefinition[]): number {
  return seats.filter((seat) => seat.position === "window" && !seat.occupied).length;
}

/** 格式化登机牌右侧行李摘要，例如 "1 × 18 kg" */
export function formatBagSummary(count: number, unitWeightKg: number): string {
  if (count <= 0) return "None";
  return `${count} × ${Math.round(unitWeightKg)} kg`;
}

/**
 * 生成带左右两侧圆角及上下凹槽的连续 SVG 登机牌闭合路径。
 * 使用单条闭合路径绘制填充与描边，使凹槽处保持真正透明（悬浮阴影可沿凹槽贴合）。
 */
export function buildTicketPath(
  width: number,
  height: number,
  cornerRadius: number,
  splitRatio: number,
  notchRadius: number
): string {
  const inset = 0.5;
  const x0 = inset;
  const y0 = inset;
  const x1 = Math.max(x0 + cornerRadius * 2, width - inset);
  const y1 = Math.max(y0 + cornerRadius * 2, height - inset);
  const r = Math.min(cornerRadius, (x1 - x0) / 4, (y1 - y0) / 2);
  const splitX = x0 + (x1 - x0) * splitRatio;
  const nr = Math.min(notchRadius, (splitX - x0 - r) * 0.8, (x1 - splitX - r) * 0.8, (y1 - y0) / 4);

  return [
    `M ${x0 + r} ${y0}`,
    `L ${splitX - nr} ${y0}`,
    `A ${nr} ${nr} 0 0 0 ${splitX + nr} ${y0}`,
    `L ${x1 - r} ${y0}`,
    `A ${r} ${r} 0 0 1 ${x1} ${y0 + r}`,
    `L ${x1} ${y1 - r}`,
    `A ${r} ${r} 0 0 1 ${x1 - r} ${y1}`,
    `L ${splitX + nr} ${y1}`,
    `A ${nr} ${nr} 0 0 0 ${splitX - nr} ${y1}`,
    `L ${x0 + r} ${y1}`,
    `A ${r} ${r} 0 0 1 ${x0} ${y1 - r}`,
    `L ${x0} ${y0 + r}`,
    `A ${r} ${r} 0 0 1 ${x0 + r} ${y0}`,
    "Z"
  ].join(" ");
}

/**
 * 依据扫描进度生成 MRZ 行：已扫过部分锁定真实字符，未扫过部分按确定性哈希跳动。
 */
export function buildScrambledMrzLine(target: string, lockedCount: number, tick: number, lineSalt: number): string {
  const clamped = Math.max(0, Math.min(target.length, lockedCount));
  if (clamped >= target.length) return target;

  let result = target.slice(0, clamped);
  const alphabetLen = MRZ_SCRAMBLE_CHARS.length;
  for (let i = clamped; i < target.length; i += 1) {
    const hash = Math.abs((i * 73 + tick * 131 + lineSalt * 29 + i * tick * 7) % alphabetLen);
    result += MRZ_SCRAMBLE_CHARS[hash];
  }
  return result;
}

/** 按排分组座位（保持原有顺序） */
export function groupSeatsByRow(seats: readonly SeatDefinition[]): { row: number; seats: SeatDefinition[] }[] {
  const map = new Map<number, SeatDefinition[]>();
  for (const seat of seats) {
    const existing = map.get(seat.row);
    if (existing) {
      existing.push(seat);
    } else {
      map.set(seat.row, [seat]);
    }
  }
  return Array.from(map.entries()).map(([row, rowSeats]) => ({ row, seats: rowSeats }));
}

/**
 * 依据缓动进度 t ∈ [0, 1] 计算胶囊从起点到落点的连续二次贝塞尔弧线位置与轻盈偏转。
 */
export function evaluateArcPoint(
  dx: number,
  dy: number,
  t: number
): { x: number; y: number; rotate: number; scale: number } {
  const clamped = Math.max(0, Math.min(1, t));
  const inv = 1 - clamped;
  // 轻微向左上方弯曲，贴合参考视频中从下方向上抛入登机牌的抛物线
  const arcOffsetX = dx >= 0 ? -Math.min(18, Math.abs(dy) * 0.08) : Math.min(14, Math.abs(dy) * 0.06);
  const arcOffsetY = -Math.min(22, Math.abs(dx) * 0.08 + 10);
  const ctrlX = dx * 0.45 + arcOffsetX;
  const ctrlY = dy * 0.48 + arcOffsetY;

  return {
    x: Number((2 * inv * clamped * ctrlX + clamped * clamped * dx).toFixed(2)),
    y: Number((2 * inv * clamped * ctrlY + clamped * clamped * dy).toFixed(2)),
    rotate: Number((-4.2 * Math.sin(Math.PI * clamped)).toFixed(2)),
    scale: Number((1 + 0.04 * Math.sin(Math.PI * clamped)).toFixed(3))
  };
}
