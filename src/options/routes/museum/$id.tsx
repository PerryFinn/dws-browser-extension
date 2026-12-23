import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, ChevronLeft, ChevronRight, Code2 } from "lucide-react";
import { Suspense, useCallback, useRef, useState } from "react";
import CopyButton from "@/components/copy-btn";
import Loading from "@/components/loading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ComponentStage } from "@/options/components/component-stage";
import {
  getAdjacentExhibits,
  getLazyExhibitDemo,
  getMuseumExhibitById,
  MUSEUM_CATEGORY_LABELS,
  MUSEUM_STATUS_LABELS
} from "./-registry";
import type { MuseumExhibit } from "./-types";

export const Route = createFileRoute("/museum/$id")({
  loader: ({ params }) => {
    const exhibit = getMuseumExhibitById(params.id);
    if (!exhibit) {
      throw notFound();
    }
    return exhibit;
  },
  notFoundComponent: ExhibitNotFound,
  component: MuseumDetailRoute
});

function ExhibitNotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center gap-3 py-16 text-center">
      <h1 className="text-lg font-semibold text-foreground">未找到该展品</h1>
      <p className="text-sm text-muted-foreground">对应组件可能尚未收录或标识已变更。</p>
      <Button asChild size="sm" variant="outline">
        <Link to="/museum" className="gap-1.5">
          <ArrowLeft className="size-4" aria-hidden="true" />
          返回组件博物馆
        </Link>
      </Button>
    </div>
  );
}

function StageLoading() {
  return (
    <div className="m-auto flex flex-col items-center gap-2 text-xs text-muted-foreground">
      <Loading className="size-6 animate-spin" />
      <span>正在加载展品…</span>
    </div>
  );
}

function MuseumExhibitView({ exhibit }: { exhibit: MuseumExhibit }) {
  const customResetRef = useRef<(() => void) | null>(null);
  const [, setRetryVersion] = useState(0);
  const { prev, next } = getAdjacentExhibits(exhibit.id);
  const statusLabel = MUSEUM_STATUS_LABELS[exhibit.status];
  const LazyDemo = getLazyExhibitDemo(exhibit.id);

  const registerReset = useCallback((resetFn: (() => void) | null) => {
    customResetRef.current = resetFn;
  }, []);

  const handleReset = useCallback(() => {
    if (customResetRef.current) {
      customResetRef.current();
      return true;
    }
    return false;
  }, []);

  const handleRetry = useCallback(() => {
    setRetryVersion((prev) => prev + 1);
  }, []);

  return (
    <div className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col gap-5 pb-4">
      <header className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button asChild variant="ghost" size="sm" className="-ml-2 gap-1.5 text-muted-foreground">
            <Link to="/museum">
              <ArrowLeft className="size-4" aria-hidden="true" />
              返回组件博物馆
            </Link>
          </Button>

          <nav aria-label="展品切换" className="flex items-center gap-1.5">
            {prev ? (
              <Button asChild variant="outline" size="sm" className="gap-1">
                <Link to="/museum/$id" params={{ id: prev.id }}>
                  <ChevronLeft className="size-4" aria-hidden="true" />
                  {prev.title}
                </Link>
              </Button>
            ) : (
              <Button type="button" variant="outline" size="sm" disabled className="gap-1">
                <ChevronLeft className="size-4" aria-hidden="true" />
                上一个
              </Button>
            )}
            {next ? (
              <Button asChild variant="outline" size="sm" className="gap-1">
                <Link to="/museum/$id" params={{ id: next.id }}>
                  {next.title}
                  <ChevronRight className="size-4" aria-hidden="true" />
                </Link>
              </Button>
            ) : (
              <Button type="button" variant="outline" size="sm" disabled className="gap-1">
                下一个
                <ChevronRight className="size-4" aria-hidden="true" />
              </Button>
            )}
          </nav>
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">{exhibit.title}</h1>
            <span className="font-mono text-sm text-muted-foreground">{exhibit.name}</span>
            {statusLabel ? <Badge>{statusLabel}</Badge> : null}
            <Badge variant="outline" className="border-input">
              {MUSEUM_CATEGORY_LABELS[exhibit.category]}
            </Badge>
          </div>
          <p className="max-w-3xl text-sm text-muted-foreground">{exhibit.summary}</p>
          <div className="flex flex-wrap items-center gap-1.5 pt-1 text-xs text-muted-foreground">
            <Code2 className="size-3.5 shrink-0" aria-hidden="true" />
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-foreground">
              {exhibit.sourcePath}
            </code>
            <CopyButton
              text={exhibit.sourcePath}
              title="复制源码路径"
              className="size-6 rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            />
          </div>
        </div>
      </header>

      <ComponentStage
        theme={exhibit.stage.theme}
        layout={exhibit.stage.layout}
        backdrop={exhibit.stage.backdrop}
        remountOnLayoutChange={exhibit.stage.remountOnLayoutChange}
        stageLabel={`${exhibit.title} 预览展台`}
        onReset={handleReset}
        onRetry={handleRetry}
        toolbarLeading={
          <div className="flex flex-wrap items-center gap-1.5">
            {exhibit.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-md border border-input/80 bg-background/70 px-2 py-0.5 text-[11px] text-muted-foreground"
              >
                {tag}
              </span>
            ))}
          </div>
        }
      >
        <Suspense fallback={<StageLoading />}>
          <LazyDemo registerReset={registerReset} />
        </Suspense>
      </ComponentStage>
    </div>
  );
}

function MuseumDetailRoute() {
  const exhibit = Route.useLoaderData();
  // 通过 key 在切换相邻展品时自动重置展台预设、重置回调与错误边界。
  return <MuseumExhibitView key={exhibit.id} exhibit={exhibit} />;
}
