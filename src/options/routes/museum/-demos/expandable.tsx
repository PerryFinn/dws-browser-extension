import { ChevronDown, Layers } from "lucide-react";
import {
  Expandable,
  ExpandableCard,
  ExpandableCardContent,
  ExpandableCardFooter,
  ExpandableCardHeader,
  ExpandableContent,
  ExpandableTrigger
} from "@/components/complex-ui/expandable";
import { cn } from "@/utils";

const COLLAPSED_SIZE = { width: 340, height: 108 };
const EXPANDED_SIZE = { width: 340, height: 296 };

export default function ExpandableDemo() {
  return (
    <div className="flex flex-col items-center gap-4">
      <Expandable expandDirection="vertical" expandBehavior="replace" transitionDuration={0.32}>
        {({ isExpanded }) => (
          <ExpandableCard
            collapsedSize={COLLAPSED_SIZE}
            expandedSize={EXPANDED_SIZE}
            className="overflow-hidden rounded-2xl border border-neutral-200 bg-white text-neutral-900 shadow-sm dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100"
          >
            <ExpandableTrigger className="w-full">
              <ExpandableCardHeader className="p-5 pb-3">
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  className="flex w-full items-start justify-between text-left"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
                      <Layers className="size-5" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold">Breeze Runtime</p>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400">点击卡片展开版本与配置摘要</p>
                    </div>
                  </div>
                  <ChevronDown
                    className={cn(
                      "mt-1 size-4 shrink-0 text-neutral-400 motion-safe:transition-transform motion-safe:duration-200",
                      isExpanded && "rotate-180"
                    )}
                    aria-hidden="true"
                  />
                </button>
              </ExpandableCardHeader>
            </ExpandableTrigger>

            <ExpandableContent preset="blur-md" stagger staggerChildren={0.05}>
              <ExpandableCardContent className="space-y-2.5 px-5 pt-2 pb-4 text-xs">
                <div className="flex items-center justify-between rounded-lg bg-neutral-100/80 px-3 py-2 dark:bg-neutral-800/80">
                  <span className="text-neutral-500 dark:text-neutral-400">Framework</span>
                  <span className="font-mono font-medium">WXT + React 19</span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-neutral-100/80 px-3 py-2 dark:bg-neutral-800/80">
                  <span className="text-neutral-500 dark:text-neutral-400">Styling</span>
                  <span className="font-mono font-medium">Tailwind CSS v4</span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-neutral-100/80 px-3 py-2 dark:bg-neutral-800/80">
                  <span className="text-neutral-500 dark:text-neutral-400">Motion</span>
                  <span className="font-mono font-medium">Framer Motion</span>
                </div>
              </ExpandableCardContent>
              <ExpandableCardFooter className="border-t border-neutral-100 px-5 py-3 text-[11px] text-neutral-500 dark:border-neutral-800 dark:text-neutral-400">
                实际用于 DWS 页面项目信息悬浮弹窗。
              </ExpandableCardFooter>
            </ExpandableContent>
          </ExpandableCard>
        )}
      </Expandable>
      <p className="text-xs text-muted-foreground">点击顶部区域切换展开与收起。</p>
    </div>
  );
}
