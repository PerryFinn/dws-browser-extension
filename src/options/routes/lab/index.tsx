import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { lazy, Suspense } from "react";
import Loading from "@/components/loading";
import { Button } from "@/components/ui/button";
import { canAccessLab } from "./-guard";

// 使用 import.meta.env.DEV 字面量，确保生产构建静态剔除实验画布与临时依赖。
const LabCanvas = import.meta.env.DEV ? lazy(() => import("./-canvas")) : null;

export const Route = createFileRoute("/lab/")({
  beforeLoad: () => {
    if (!canAccessLab(import.meta.env.DEV)) {
      throw notFound();
    }
  },
  notFoundComponent: LabNotFound,
  component: LabRouteComponent
});

function LabNotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center gap-3 py-16 text-center">
      <h1 className="text-lg font-semibold text-foreground">组件开发实验所仅在开发环境可用</h1>
      <p className="text-sm text-muted-foreground">可以前往组件博物馆浏览已收录的组件展品。</p>
      <Button asChild size="sm" variant="outline">
        <Link to="/museum" className="gap-1.5">
          <ArrowLeft className="size-4" aria-hidden="true" />
          前往组件博物馆
        </Link>
      </Button>
    </div>
  );
}

function LabRouteComponent() {
  if (!LabCanvas) {
    return <LabNotFound />;
  }
  return (
    <Suspense
      fallback={
        <div className="m-auto flex flex-col items-center gap-2 py-16 text-xs text-muted-foreground">
          <Loading className="size-6 animate-spin" />
          <span>正在加载实验画布…</span>
        </div>
      }
    >
      <LabCanvas />
    </Suspense>
  );
}
