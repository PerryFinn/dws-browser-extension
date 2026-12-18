export type CheckInStepId = "passport" | "seat" | "bag";

export type PassportStatus = "idle" | "reading" | "verified";

export type SeatPosition = "window" | "middle" | "aisle";

export type BoardingPassSlotKey = "passenger" | "seat" | "bag";

export interface FlightEndpoint {
  /** 三字机场代码，例如 JFK */
  code: string;
  /** 城市名称，例如 New York */
  city: string;
}

export interface FlightInfo {
  /** 航班号，例如 208 */
  flightNumber: string;
  /** 日期文案，例如 10 DEC */
  dateLabel: string;
  /** 出发地 */
  origin: FlightEndpoint;
  /** 目的地 */
  destination: FlightEndpoint;
  /** 登机口，例如 B12 */
  gate: string;
  /** 登机时间，例如 08:10 */
  boardingTime: string;
}

export interface PassengerInfo {
  /** 乘客显示姓名，例如 Mika Ruiz */
  fullName: string;
  /** 护照机读区（MRZ）第一行 */
  mrzLine1: string;
  /** 护照机读区（MRZ）第二行 */
  mrzLine2: string;
  /** MRZ 第一行中需要高亮的姓名起止索引（左闭右开） */
  mrzNameRange: readonly [number, number];
}

export interface SeatDefinition {
  /** 座位号，例如 14A */
  id: string;
  /** 所在排号 */
  row: number;
  /** 列标识 A–F */
  column: "A" | "B" | "C" | "D" | "E" | "F";
  /** 是否已被占用 */
  occupied: boolean;
  /** 座位位置类型 */
  position: SeatPosition;
}

export interface SeatConfig {
  /** 全部座位定义（按排与列组织） */
  seats: readonly SeatDefinition[];
  /** 可选覆盖副标题文案；未提供时自动按剩余靠窗座位数生成 */
  subtitle?: string;
}

export interface BaggageConfig {
  /** 单件托运行李模拟称重（kg） */
  unitWeightKg: number;
  /** 免费额度上限（kg） */
  includedWeightKg: number;
  /** 最大可添加件数 */
  maxBags: number;
}

export interface CheckInResult {
  passengerName: string;
  seatId: string;
  bagCount: number;
  bagWeightKg: number;
  bagSummary: string;
}

export interface RectBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface FlyingPillPayload {
  id: number;
  slot: BoardingPassSlotKey;
  label: string;
  from: RectBox;
  to: RectBox;
  /** 飞行前停留毫秒数 */
  holdBeforeMs: number;
  /** 飞行持续毫秒数 */
  flightMs: number;
  /** 落位后停留毫秒数 */
  holdAfterMs: number;
  /** 淡出持续毫秒数 */
  fadeMs: number;
}

export interface FlyingPassPayload {
  id: number;
  from: RectBox;
  to: RectBox;
}

export interface FlightCheckInHandle {
  /** 以柔和模糊淡出/淡入过渡重置值机流程 */
  reset: () => void;
}

export interface FlightCheckInProps {
  /** 航班基础信息 */
  flight?: FlightInfo;
  /** 乘客与 MRZ 扫描信息 */
  passenger?: PassengerInfo;
  /** 选座配置 */
  seatConfig?: SeatConfig;
  /** 托运行李配置 */
  baggageConfig?: BaggageConfig;
  /** 组件文案语言标识，默认 en（匹配卡片内英文内容） */
  lang?: string;
  /** 添加至 Wallet 后是否自动延时重置（毫秒）；默认不自动重置 */
  autoResetDelayMs?: number | null;
  /** 完成全部三步值机时触发 */
  onCheckInComplete?: (result: CheckInResult) => void;
  /** 点击 Add to Wallet 并完成入袋动效后触发 */
  onAddToWallet?: (result: CheckInResult) => void;
  /** 流程状态发生变化时触发（便于外层展示重播等辅助操作） */
  onProgressChange?: (state: { hasProgress: boolean; isComplete: boolean; addedToWallet: boolean }) => void;
  /** 卡片根节点自定义类名 */
  className?: string;
}
