import type { SVGProps } from "react";
import type { RuleBadgeIconId, RuleStepIconId } from "./types";

type IconProps = SVGProps<SVGSVGElement>;

/** Pulls from: 开放式入箱与向下箭头 */
export function InboxDownIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.45" aria-hidden="true" {...props}>
      <path d="M8 2.25V9.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5.65 7.25L8 9.65L10.35 7.25" strokeLinecap="round" strokeLinejoin="round" />
      <path
        d="M3.25 6.8V11.65C3.25 12.53 3.97 13.25 4.85 13.25H11.15C12.03 13.25 12.75 12.53 12.75 11.65V6.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Writes to: 2x2 圆角小方格 */
export function GridFourIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true" {...props}>
      <rect x="2.6" y="2.6" width="4.3" height="4.3" rx="1.05" />
      <rect x="9.1" y="2.6" width="4.3" height="4.3" rx="1.05" />
      <rect x="2.6" y="9.1" width="4.3" height="4.3" rx="1.05" />
      <rect x="9.1" y="9.1" width="4.3" height="4.3" rx="1.05" />
    </svg>
  );
}

/** Only when: 过滤漏斗 */
export function FunnelIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.45" aria-hidden="true" {...props}>
      <path
        d="M2.5 3.45C2.5 3.1 2.78 2.82 3.13 2.82H12.87C13.22 2.82 13.5 3.1 13.5 3.45C13.5 3.62 13.43 3.79 13.3 3.91L9.5 7.72V11.85C9.5 12.08 9.37 12.29 9.17 12.4L7.33 13.35C6.91 13.57 6.42 13.26 6.42 12.79V7.72L2.7 3.91C2.57 3.79 2.5 3.62 2.5 3.45Z"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Tells you in: 通知铃铛 */
export function BellOutlineIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.45" aria-hidden="true" {...props}>
      <path
        d="M8 2.55C5.76 2.55 4.25 4.18 4.25 6.45V8.92C4.25 9.52 4.02 10.1 3.6 10.54L2.88 11.28C2.57 11.6 2.8 12.14 3.24 12.14H12.76C13.2 12.14 13.43 11.6 13.12 11.28L12.4 10.54C11.98 10.1 11.75 9.52 11.75 8.92V6.45C11.75 4.18 10.24 2.55 8 2.55Z"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M6.55 12.4C6.78 13.12 7.34 13.55 8 13.55C8.66 13.55 9.22 13.12 9.45 12.4" strokeLinecap="round" />
    </svg>
  );
}

/** 胶囊前置小徽章：桌面地球仪（Website form） */
export function GlobeStandIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true" {...props}>
      <circle cx="7.1" cy="5.7" r="2.7" />
      <path d="M9.6 3.35A3.95 3.95 0 0 1 4.15 8.8" strokeLinecap="round" />
      <path d="M6.9 9.7V11.35" strokeLinecap="round" />
      <path d="M4.8 11.4H9" strokeLinecap="round" />
    </svg>
  );
}

/** 胶囊前置小徽章：@ 符号（sales@inbox） */
export function AtMarkIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.35" aria-hidden="true" {...props}>
      <circle cx="7" cy="7" r="1.95" />
      <path
        d="M8.95 5.15V7.75C8.95 8.55 9.48 9.05 10.18 9.05C11.02 9.05 11.55 8.22 11.55 7C11.55 4.46 9.55 2.45 7 2.45C4.45 2.45 2.45 4.46 2.45 7C2.45 9.54 4.45 11.55 7 11.55C8.1 11.55 9.08 11.2 9.85 10.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** 胶囊前置小徽章：2x2 表格（Leads） */
export function SheetGridIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true" {...props}>
      <rect x="2.7" y="2.7" width="3.5" height="3.5" rx="0.7" />
      <rect x="7.8" y="2.7" width="3.5" height="3.5" rx="0.7" />
      <rect x="2.7" y="7.8" width="3.5" height="3.5" rx="0.7" />
      <rect x="7.8" y="7.8" width="3.5" height="3.5" rx="0.7" />
    </svg>
  );
}

/** 选项已选勾选图标 */
export function CheckMarkIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.85" aria-hidden="true" {...props}>
      <path d="M2.8 7.3L5.6 10.1L11.2 4.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** 胶囊展开指示箭头 */
export function ChevronDownIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" {...props}>
      <path d="M3.5 5.4L7 8.9L10.5 5.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** 按步骤图标标识渲染对应图标 */
export function RuleStepIcon({ icon, className }: { icon: RuleStepIconId; className?: string }) {
  switch (icon) {
    case "inbox-down":
      return <InboxDownIcon className={className} />;
    case "grid-2x2":
      return <GridFourIcon className={className} />;
    case "funnel":
      return <FunnelIcon className={className} />;
    case "bell":
      return <BellOutlineIcon className={className} />;
  }
}

/** 按徽章图标标识渲染对应图标 */
export function RuleBadgeIcon({ icon, className }: { icon: RuleBadgeIconId; className?: string }) {
  switch (icon) {
    case "globe-stand":
      return <GlobeStandIcon className={className} />;
    case "at-mark":
      return <AtMarkIcon className={className} />;
    case "sheet-grid":
      return <SheetGridIcon className={className} />;
  }
}
