import { AnimatedTooltip } from "@/components/complex-ui/animated-tooltip";
import { OFFLINE_AVATARS } from "./offline-media";

export default function AnimatedTooltipDemo() {
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex items-center justify-center pt-16 pr-4 pb-4">
        <AnimatedTooltip items={OFFLINE_AVATARS} />
      </div>
      <p className="text-xs text-muted-foreground">将指针移到头像上并左右滑动，观察悬浮标签的旋转与弹性位移。</p>
    </div>
  );
}
