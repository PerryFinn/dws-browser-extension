import type { MouseEvent } from "react";
import { LinkPreview } from "@/components/complex-ui/link-preview";
import { OFFLINE_PREVIEW_CARDS } from "./offline-media";

const handleClickCapture = (event: MouseEvent<HTMLDivElement>) => {
  if (event.target instanceof Element && event.target.closest("a[href^='data:']")) {
    event.preventDefault();
  }
};

export default function LinkPreviewDemo() {
  return (
    <div onClickCapture={handleClickCapture} className="flex max-w-lg flex-col items-center gap-4 pt-36 text-center">
      <p className="text-lg leading-relaxed text-neutral-700 dark:text-neutral-300">
        将鼠标悬停在{" "}
        <LinkPreview
          isStatic
          type="img"
          url={OFFLINE_PREVIEW_CARDS.museum}
          width={260}
          height={160}
          side="top"
          desc="组件博物馆预览卡片"
          className="font-semibold underline decoration-dotted underline-offset-4"
        >
          组件博物馆
        </LinkPreview>{" "}
        或{" "}
        <LinkPreview
          isStatic
          type="img"
          url={OFFLINE_PREVIEW_CARDS.settings}
          width={260}
          height={160}
          side="top"
          desc="扩展设置页预览卡片"
          className="font-semibold underline decoration-dotted underline-offset-4"
        >
          扩展设置页
        </LinkPreview>{" "}
        上，查看随指针微幅倾斜跟随的静态离线预览浮层。
      </p>
      <p className="text-xs text-muted-foreground">
        演示已启用 isStatic 静态模式与内联 SVG 预览图，不发起外部网络请求。
      </p>
    </div>
  );
}
