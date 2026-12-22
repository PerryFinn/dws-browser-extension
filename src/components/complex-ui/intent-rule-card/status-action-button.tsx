import { memo } from "react";
import { cn } from "@/utils";
import { getActionButtonLabel } from "./constants";
import { TextMorph } from "./slot-swap";
import type { RulePhase } from "./types";

interface StatusActionButtonProps {
  phase: RulePhase;
  describedById?: string;
  onClick: () => void;
}

type ButtonVisualTone = "ink" | "muted-gray" | "muted-green" | "active-green" | "active-red";

function getButtonTone(phase: RulePhase): ButtonVisualTone {
  switch (phase) {
    case "idle":
      return "ink";
    case "reading":
    case "extracting":
      return "muted-gray";
    case "needs-input":
    case "activating":
      return "muted-green";
    case "ready":
    case "paused":
      return "active-green";
    case "active":
      return "active-red";
  }
}

const TONE_CLASS_MAP: Record<ButtonVisualTone, string> = {
  ink: "bg-[#1a1b1e] shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_1px_2px_rgba(0,0,0,0.22),0_4px_10px_-2px_rgba(0,0,0,0.26)] hover:bg-[#232429]",
  "muted-gray": "bg-[#99999f] shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_1px_2px_rgba(0,0,0,0.08)]",
  "muted-green": "bg-[#96ba9f] shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_1px_2px_rgba(19,110,52,0.12)]",
  "active-green":
    "bg-[#167036] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_1px_2px_rgba(10,66,30,0.26),0_4px_10px_-2px_rgba(19,110,52,0.34)] hover:bg-[#1a7c3d]",
  "active-red":
    "bg-[#c11f1d] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_1px_2px_rgba(115,15,13,0.26),0_4px_10px_-2px_rgba(193,30,28,0.34)] hover:bg-[#cc2624]"
};

/**
 * 底部主操作按钮：在深炭黑（Set it up）、柔灰（Reading）、柔绿（待确认/开启中）、
 * 翠绿（Turn on）与绯红（Turn off）间通过纯色层 + 恒定微光泽叠层平滑变色。
 */
export const StatusActionButton = memo(function StatusActionButton({
  phase,
  describedById,
  onClick
}: StatusActionButtonProps) {
  const label = getActionButtonLabel(phase);
  const tone = getButtonTone(phase);
  const isBusy = phase === "reading" || phase === "extracting" || phase === "activating";
  const isActionable = phase === "idle" || phase === "ready" || phase === "paused" || phase === "active";

  return (
    <button
      type="button"
      aria-disabled={!isActionable}
      aria-busy={isBusy || undefined}
      aria-describedby={!isActionable && describedById ? describedById : undefined}
      onClick={() => {
        if (!isActionable) return;
        onClick();
      }}
      className={cn(
        "relative inline-flex h-[36px] min-w-[104px] shrink-0 items-center justify-center rounded-[10px] bg-[linear-gradient(180deg,rgba(255,255,255,0.16)_0%,rgba(255,255,255,0)_54%,rgba(0,0,0,0.1)_100%)] px-[16px] text-[13.5px] font-medium leading-none tracking-[-0.01em] text-white select-none transition-[background-color,box-shadow,transform] duration-220 ease-out",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2257e6]",
        "pointer-coarse:min-h-[40px]",
        TONE_CLASS_MAP[tone],
        isActionable ? "cursor-pointer active:scale-[0.975]" : "cursor-default"
      )}
    >
      <TextMorph inline align="center" contentKey={label} shiftY={1.5} duration={0.16} itemClassName="leading-none">
        {label}
      </TextMorph>
    </button>
  );
});
