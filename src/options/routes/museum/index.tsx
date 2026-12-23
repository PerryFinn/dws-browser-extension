import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowUpRight, Search, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ExhibitCover } from "./-components/exhibit-cover";
import {
  filterMuseumExhibits,
  MUSEUM_CATEGORIES,
  MUSEUM_CATEGORY_LABELS,
  MUSEUM_EXHIBITS,
  MUSEUM_STATUS_LABELS,
  parseMuseumSearch
} from "./-registry";
import type { MuseumCategoryFilter, MuseumSearchParams } from "./-types";

export const Route = createFileRoute("/museum/")({
  validateSearch: parseMuseumSearch,
  staticData: {
    title: "组件博物馆"
  },
  component: MuseumCatalogPage
});

const IN_USE_COUNT = MUSEUM_EXHIBITS.filter((exhibit) => exhibit.status === "in-use").length;

function MuseumCatalogPage() {
  const { category, q } = Route.useSearch();
  const navigate = useNavigate({ from: "/museum/" });
  const activeCategory: MuseumCategoryFilter = category ?? "all";
  const [queryInput, setQueryInput] = useState(q ?? "");

  // 同步浏览器前进/后退或重置按钮带来的 URL 变化，同时保留输入中的尾部空格。
  useEffect(() => {
    const next = q ?? "";
    setQueryInput((prev) => (prev.trim() === next ? prev : next));
  }, [q]);

  const updateSearch = (nextCategory: MuseumCategoryFilter, nextQuery: string) => {
    const nextSearch: MuseumSearchParams = {};
    if (nextCategory !== "all") {
      nextSearch.category = nextCategory;
    }
    const trimmed = nextQuery.trim();
    if (trimmed) {
      nextSearch.q = trimmed;
    }
    void navigate({ search: nextSearch, replace: true });
  };

  const filteredExhibits = useMemo(
    () => filterMuseumExhibits(MUSEUM_EXHIBITS, { category: activeCategory, query: q ?? "" }),
    [activeCategory, q]
  );

  const hasActiveFilter = activeCategory !== "all" || Boolean(q);

  const handleResetFilters = () => {
    setQueryInput("");
    void navigate({ search: {}, replace: true });
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 pb-6">
      <header className="flex flex-col gap-3 border-b border-input/80 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">组件博物馆</h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            收录仓库中收集与复刻的交互与视觉组件。目录页仅展示静态缩略封面，点击任意展品即可进入独立展台按需加载并交互体验。
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
          <Badge variant="secondary">共 {MUSEUM_EXHIBITS.length} 件</Badge>
          <Badge variant="outline" className="border-input">
            {IN_USE_COUNT} 件使用中
          </Badge>
        </div>
      </header>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <fieldset aria-label="按分类筛选展品" className="m-0 flex flex-wrap items-center gap-1.5 border-0 p-0">
          {MUSEUM_CATEGORIES.map((item) => {
            const isActive = activeCategory === item.value;
            return (
              <button
                key={item.value}
                type="button"
                aria-pressed={isActive}
                onClick={() => updateSearch(item.value, queryInput)}
                className="inline-flex min-h-8 items-center rounded-full border border-input bg-background px-3 text-xs font-medium text-muted-foreground select-none hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground motion-safe:transition-colors"
              >
                {item.label}
              </button>
            );
          })}
        </fieldset>

        <div className="relative w-full sm:w-64">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={queryInput}
            onChange={(event) => {
              const value = event.target.value;
              setQueryInput(value);
              updateSearch(activeCategory, value);
            }}
            placeholder="搜索名称、简介或标签…"
            aria-label="搜索展品"
            className="h-9 pr-8 pl-9 text-sm"
          />
          {queryInput ? (
            <button
              type="button"
              aria-label="清空搜索关键词"
              onClick={() => {
                setQueryInput("");
                updateSearch(activeCategory, "");
              }}
              className="absolute top-1/2 right-2 flex size-5 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      {filteredExhibits.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-input py-16 text-center">
          <p className="text-sm font-medium text-foreground">未找到匹配的展品</p>
          <p className="text-xs text-muted-foreground">可以尝试切换分类，或清空关键词后重新浏览。</p>
          {hasActiveFilter ? (
            <Button type="button" size="sm" variant="outline" onClick={handleResetFilters}>
              重置筛选
            </Button>
          ) : null}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredExhibits.map((exhibit) => {
            const statusLabel = MUSEUM_STATUS_LABELS[exhibit.status];
            return (
              <Link
                key={exhibit.id}
                to="/museum/$id"
                params={{ id: exhibit.id }}
                className="group flex flex-col overflow-hidden rounded-xl border border-input bg-card text-card-foreground shadow-2xs hover:border-foreground/25 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-safe:transition-[border-color,box-shadow]"
              >
                <ExhibitCover id={exhibit.id} />
                <div className="flex flex-1 flex-col gap-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1">
                        <h2 className="truncate text-sm font-semibold text-foreground">{exhibit.title}</h2>
                        <ArrowUpRight
                          className="size-3.5 shrink-0 text-muted-foreground opacity-0 group-hover:opacity-100 motion-safe:transition-opacity"
                          aria-hidden="true"
                        />
                      </div>
                      <p className="truncate font-mono text-xs text-muted-foreground">{exhibit.name}</p>
                    </div>
                    {statusLabel ? <Badge className="shrink-0">{statusLabel}</Badge> : null}
                  </div>

                  <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">{exhibit.summary}</p>

                  <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                      {MUSEUM_CATEGORY_LABELS[exhibit.category]}
                    </span>
                    {exhibit.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md border border-input/80 px-2 py-0.5 text-[11px] text-muted-foreground"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
