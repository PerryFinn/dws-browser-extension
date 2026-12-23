import { Grid3X3, Maximize2, Minimize2, Moon, RotateCcw, Square, Sun } from "lucide-react";
import { type HTMLAttributes, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { cn } from "@/utils";
import { StageErrorBoundary } from "./stage-error-boundary";

export type StageTheme = "light" | "dark";
export type StageLayout = "center" | "full";
export type StageBackdrop = "dots" | "tinted" | "plain";

export interface ComponentStagePreset {
  theme?: StageTheme;
  layout?: StageLayout;
  backdrop?: StageBackdrop;
  /** 切换居中/全宽画布时是否自动重挂内容（适用于挂载时采样宽度的组件） */
  remountOnLayoutChange?: boolean;
}

export interface ComponentStageProps extends ComponentStagePreset {
  stageLabel?: string;
  /** 返回 true 表示由调用方完成平滑重置，展台不再通过 key 强制重挂 */
  onReset?: () => boolean | undefined;
  /** 错误边界点击「重试渲染」时触发，便于调用方刷新懒加载组件实例 */
  onRetry?: () => void;
  toolbarLeading?: ReactNode;
  className?: string;
  children: ReactNode;
}

const SURFACE_CLASSES: Record<StageTheme, Record<StageBackdrop, string>> = {
  light: {
    dots: "bg-[#fafafa] text-neutral-950 bg-[radial-gradient(#d4d4d8_1px,transparent_1px)] bg-size-[16px_16px]",
    tinted: "bg-[#f2f3f5] text-neutral-950",
    plain: "bg-white text-neutral-950"
  },
  dark: {
    dots: "bg-neutral-950 text-neutral-50 bg-[radial-gradient(#27272a_1px,transparent_1px)] bg-size-[16px_16px]",
    tinted: "bg-neutral-900 text-neutral-50",
    plain: "bg-neutral-950 text-neutral-50"
  }
};

const TOOLBAR_FOCUSGROUP_ATTRS = {
  focusgroup: "toolbar wrap"
} as HTMLAttributes<HTMLDivElement>;

const TOGGLE_BUTTON_CLASS =
  "inline-flex min-h-8 min-w-8 items-center justify-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-muted-foreground select-none hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-xs aria-pressed:ring-1 aria-pressed:ring-input pointer-coarse:min-h-11 pointer-coarse:min-w-11 motion-safe:transition-colors forced-colors:aria-pressed:bg-[Highlight] forced-colors:aria-pressed:text-[HighlightText]";

const ACTION_BUTTON_CLASS =
  "inline-flex min-h-8 min-w-8 items-center justify-center gap-1.5 rounded-md border border-input bg-background px-2.5 text-xs font-medium text-foreground select-none hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-coarse:min-h-11 pointer-coarse:min-w-11 motion-safe:transition-colors";

const isToolbarButton = (node: EventTarget | null, bar: HTMLDivElement): node is HTMLButtonElement =>
  node instanceof HTMLElement && node.tagName === "BUTTON" && bar.contains(node);

export function ComponentStage({
  theme: initialTheme = "light",
  layout: initialLayout = "center",
  backdrop: initialBackdrop = "dots",
  remountOnLayoutChange = false,
  stageLabel = "组件预览展台",
  onReset,
  onRetry,
  toolbarLeading,
  className,
  children
}: ComponentStageProps) {
  const stageId = useId();
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [theme, setTheme] = useState<StageTheme>(initialTheme);
  const [layout, setLayout] = useState<StageLayout>(initialLayout);
  const [backdrop, setBackdrop] = useState<StageBackdrop>(initialBackdrop);
  const [mountKey, setMountKey] = useState(0);
  const [resetCount, setResetCount] = useState(0);

  // 仅在浏览器缺少原生 focusgroup 时启用 roving tabIndex 回退，避免双套键盘管理冲突。
  useEffect(() => {
    const bar = toolbarRef.current;
    if (!bar || (typeof HTMLElement !== "undefined" && "focusGroup" in HTMLElement.prototype)) {
      return;
    }

    const getItems = () => Array.from(bar.querySelectorAll<HTMLButtonElement>("button:not([disabled])"));
    const initialItems = getItems();
    if (!initialItems.some((item) => item.getAttribute("tabindex") === "0")) {
      initialItems.forEach((item, index) => {
        item.setAttribute("tabindex", index === 0 ? "0" : "-1");
      });
    }

    const syncActive = (target: EventTarget | null) => {
      if (!isToolbarButton(target, bar)) return;
      for (const item of getItems()) {
        item.setAttribute("tabindex", item === target ? "0" : "-1");
      }
    };

    const handleFocusIn = (event: FocusEvent) => {
      syncActive(event.target);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      const items = getItems();
      if (items.length === 0) return;

      const currentButton = isToolbarButton(event.target, bar)
        ? event.target
        : isToolbarButton(document.activeElement, bar)
          ? document.activeElement
          : null;
      const currentIndex = currentButton
        ? items.indexOf(currentButton)
        : items.findIndex((item) => item.getAttribute("tabindex") === "0");
      const direction =
        typeof window !== "undefined" && typeof window.getComputedStyle === "function"
          ? window.getComputedStyle(bar).direction
          : "ltr";
      const isRtl = direction === "rtl";

      let nextIndex: number | null = null;
      if (event.key === "ArrowRight") {
        const delta = isRtl ? -1 : 1;
        nextIndex = currentIndex === -1 ? 0 : (currentIndex + delta + items.length) % items.length;
      } else if (event.key === "ArrowLeft") {
        const delta = isRtl ? 1 : -1;
        nextIndex = currentIndex === -1 ? 0 : (currentIndex + delta + items.length) % items.length;
      } else if (event.key === "Home") {
        nextIndex = 0;
      } else if (event.key === "End") {
        nextIndex = items.length - 1;
      }

      if (nextIndex === null) return;
      const nextItem = items[nextIndex];
      if (!nextItem) return;

      event.preventDefault();
      syncActive(nextItem);
      nextItem.focus();
    };

    bar.addEventListener("focusin", handleFocusIn);
    bar.addEventListener("keydown", handleKeyDown);
    return () => {
      bar.removeEventListener("focusin", handleFocusIn);
      bar.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const handleReset = () => {
    const handled = onReset?.();
    if (handled !== true) {
      setMountKey((prev) => prev + 1);
    }
    setResetCount((prev) => prev + 1);
  };

  const handleRetry = () => {
    onRetry?.();
    setMountKey((prev) => prev + 1);
  };

  const contentKey = remountOnLayoutChange ? `${mountKey}-${layout}` : `${mountKey}`;
  const statusAnnouncement =
    resetCount === 0 ? "" : resetCount === 1 ? "已重置展台" : `已重置展台（第 ${resetCount} 次）`;

  return (
    <div className={cn("flex min-h-0 flex-1 flex-col gap-3", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-input bg-muted/40 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">{toolbarLeading}</div>
        <div
          ref={toolbarRef}
          role="toolbar"
          aria-label="展台控制"
          aria-controls={stageId}
          {...TOOLBAR_FOCUSGROUP_ATTRS}
          className="flex flex-wrap items-center gap-1.5"
        >
          <fieldset aria-label="展台主题" className="m-0 inline-flex items-center rounded-lg border-0 bg-muted p-0.5">
            <button
              type="button"
              aria-pressed={theme === "light"}
              onClick={() => setTheme("light")}
              className={TOGGLE_BUTTON_CLASS}
            >
              <Sun className="size-3.5" aria-hidden="true" />
              浅色
            </button>
            <button
              type="button"
              aria-pressed={theme === "dark"}
              onClick={() => setTheme("dark")}
              className={TOGGLE_BUTTON_CLASS}
            >
              <Moon className="size-3.5" aria-hidden="true" />
              深色
            </button>
          </fieldset>

          <hr aria-orientation="vertical" className="mx-0.5 h-4 border-0 border-l border-input" />

          <fieldset aria-label="画布布局" className="m-0 inline-flex items-center rounded-lg border-0 bg-muted p-0.5">
            <button
              type="button"
              aria-pressed={layout === "center"}
              onClick={() => setLayout("center")}
              className={TOGGLE_BUTTON_CLASS}
            >
              <Minimize2 className="size-3.5" aria-hidden="true" />
              居中
            </button>
            <button
              type="button"
              aria-pressed={layout === "full"}
              onClick={() => setLayout("full")}
              className={TOGGLE_BUTTON_CLASS}
            >
              <Maximize2 className="size-3.5" aria-hidden="true" />
              全宽
            </button>
          </fieldset>

          <hr aria-orientation="vertical" className="mx-0.5 h-4 border-0 border-l border-input" />

          <fieldset aria-label="展台底纹" className="m-0 inline-flex items-center rounded-lg border-0 bg-muted p-0.5">
            <button
              type="button"
              aria-pressed={backdrop === "dots"}
              onClick={() => setBackdrop("dots")}
              className={TOGGLE_BUTTON_CLASS}
            >
              <Grid3X3 className="size-3.5" aria-hidden="true" />
              点阵
            </button>
            <button
              type="button"
              aria-pressed={backdrop === "tinted"}
              onClick={() => setBackdrop("tinted")}
              className={TOGGLE_BUTTON_CLASS}
            >
              <Square className="size-3.5 fill-current opacity-35" aria-hidden="true" />
              柔灰
            </button>
            <button
              type="button"
              aria-pressed={backdrop === "plain"}
              onClick={() => setBackdrop("plain")}
              className={TOGGLE_BUTTON_CLASS}
            >
              <Square className="size-3.5" aria-hidden="true" />
              纯色
            </button>
          </fieldset>

          <hr aria-orientation="vertical" className="mx-0.5 h-4 border-0 border-l border-input" />

          <button type="button" onClick={handleReset} className={ACTION_BUTTON_CLASS}>
            <RotateCcw className="size-3.5" aria-hidden="true" />
            重置
          </button>
        </div>
      </div>

      <p role="status" className="sr-only">
        {statusAnnouncement}
      </p>

      <section
        id={stageId}
        aria-label={stageLabel}
        data-stage-theme={theme}
        data-stage-layout={layout}
        data-stage-backdrop={backdrop}
        style={{ colorScheme: theme }}
        className={cn(
          "relative flex min-h-[460px] flex-1 transform-gpu rounded-xl border border-input",
          theme === "dark" && "dark",
          SURFACE_CLASSES[theme][backdrop],
          layout === "center" ? "overflow-auto p-6 sm:p-10" : "overflow-hidden"
        )}
      >
        <StageErrorBoundary resetKey={contentKey} onRetry={handleRetry}>
          <div
            key={contentKey}
            className={cn(
              layout === "center"
                ? "m-auto flex w-full items-center justify-center"
                : "flex h-full min-h-[460px] w-full"
            )}
          >
            {children}
          </div>
        </StageErrorBoundary>
      </section>
    </div>
  );
}
