import { AlertTriangle, RotateCcw } from "lucide-react";
import { Component, type ErrorInfo, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

interface StageErrorBoundaryProps {
  resetKey: string | number;
  onRetry?: () => void;
  children: ReactNode;
}

interface StageErrorBoundaryState {
  hasError: boolean;
  message: string;
}

const INITIAL_STATE: StageErrorBoundaryState = {
  hasError: false,
  message: ""
};

export class StageErrorBoundary extends Component<StageErrorBoundaryProps, StageErrorBoundaryState> {
  override state: StageErrorBoundaryState = INITIAL_STATE;

  static getDerivedStateFromError(error: unknown): StageErrorBoundaryState {
    const message = error instanceof Error ? error.message : String(error);
    return {
      hasError: true,
      message: message || "未知渲染异常"
    };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[ComponentStage] 渲染失败:", error, info.componentStack);
  }

  override componentDidUpdate(prevProps: StageErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState(INITIAL_STATE);
    }
  }

  private readonly handleRetry = () => {
    this.setState(INITIAL_STATE);
    this.props.onRetry?.();
  };

  override render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="m-auto flex max-w-md flex-col items-center gap-3 rounded-xl border border-destructive/30 bg-background/95 p-6 text-center text-foreground shadow-xs"
        >
          <div className="flex size-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <AlertTriangle className="size-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-semibold">组件渲染出错</p>
            <p className="break-words text-xs text-muted-foreground">{this.state.message}</p>
          </div>
          <Button type="button" size="sm" variant="outline" onClick={this.handleRetry} className="gap-1.5">
            <RotateCcw className="size-3.5" aria-hidden="true" />
            重试渲染
          </Button>
        </div>
      );
    }

    return this.props.children;
  }
}
