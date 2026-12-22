import { useCallback, useRef } from "react";
import { Badge } from "@/components/ui/badge";
import { ComponentStage } from "@/options/components/component-stage";
import { IntentRuleCard, type IntentRuleCardHandle } from "./-wip/intent-rule-card";

/**
 * 组件开发实验所（单文件自由画布，仅在开发环境加载，不会进入生产构建）。
 *
 * 当前挂载复刻实验组件：IntentRuleCard（自然语言意图规则编排卡片）。
 */
export default function LabCanvas() {
  const cardRef = useRef<IntentRuleCardHandle>(null);

  const handleStageReset = useCallback(() => {
    cardRef.current?.reset();
    return true;
  }, []);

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
          用于临时开发、复刻与调试组件的独立画布。当前正在调试{" "}
          <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">IntentRuleCard</code>
          （自然语言意图规则卡片）。点击「Set it
          up」解析编排后，可任意悬停或点击全部步骤标签与原文短语进行溯源与参数切换。
        </p>
      </header>

      <ComponentStage
        theme="light"
        layout="center"
        backdrop="plain"
        stageLabel="IntentRuleCard 实验画布"
        onReset={handleStageReset}
        toolbarLeading={
          <code className="rounded bg-background/80 px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
            src/options/routes/lab/-wip/intent-rule-card
          </code>
        }
      >
        {/* 顶部固定锚定高度容器（预留运行态预览与行内编辑面板同时展开高度），确保卡片顶边始终静止不跳动 */}
        <div className="flex min-h-[650px] w-full items-start justify-center pt-5 pb-6">
          <IntentRuleCard ref={cardRef} />
        </div>
      </ComponentStage>
    </div>
  );
}
