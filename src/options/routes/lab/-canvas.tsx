import { FlaskConical } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ComponentStage } from "@/options/components/component-stage";

/**
 * 组件开发实验所（单文件自由画布，仅在开发环境加载，不会进入生产构建）。
 *
 * 使用建议：
 * 1. 临时草稿文件可放在 `src/options/routes/lab/-wip/` 下（以 `-` 开头，不会被识别为路由）。
 * 2. 直接在下方替换为正在开发或复刻的组件；若需要纯白板，可移除外层 ComponentStage。
 * 3. 完成后移入 `src/components/complex-ui/` 并在 `museum/-registry.ts` 注册，同时恢复本文件。
 */
export default function LabCanvas() {
  return (
    <div className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col gap-5 pb-4">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">组件开发实验所</h1>
          <Badge variant="outline" className="border-input">
            DEV ONLY
          </Badge>
        </div>
        <p className="max-w-2xl text-sm text-muted-foreground">
          用于临时开发、复刻与调试组件的独立画布。生产构建会自动剔除本页及临时实验代码，完成后再整理收编到组件博物馆。
        </p>
      </header>

      <ComponentStage
        theme="light"
        layout="center"
        backdrop="dots"
        stageLabel="组件开发实验画布"
        toolbarLeading={
          <code className="rounded bg-background/80 px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
            src/options/routes/lab/-canvas.tsx
          </code>
        }
      >
        <div className="flex max-w-md flex-col items-center gap-3 rounded-2xl border border-dashed border-input bg-background/80 p-8 text-center text-foreground backdrop-blur-xs">
          <div className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <FlaskConical className="size-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-semibold">实验画布已就绪</p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              编辑{" "}
              <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px] text-foreground">
                src/options/routes/lab/-canvas.tsx
              </code>{" "}
              直接挂载待调试的组件；临时拆分文件可放在同级{" "}
              <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px] text-foreground">-wip/</code> 目录。
            </p>
          </div>
        </div>
      </ComponentStage>
    </div>
  );
}
