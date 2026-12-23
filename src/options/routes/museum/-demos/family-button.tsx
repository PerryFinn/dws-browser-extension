import { LayoutGroup } from "framer-motion";
import { Bookmark, Compass, Sparkles } from "lucide-react";
import { useEffect, useRef } from "react";
import { FamilyButton, type FamilyButtonHandle } from "@/components/complex-ui/family-button";
import type { MuseumDemoProps } from "../-types";

const QUICK_ITEMS = [
  { id: "museum", icon: Compass, label: "组件博物馆", hint: "浏览已收录展品" },
  { id: "bookmarks", icon: Bookmark, label: "智能书签", hint: "语义检索常用链接" },
  { id: "extract", icon: Sparkles, label: "接口提取", hint: "一键生成结构化 JSON" }
];

export default function FamilyButtonDemo({ registerReset }: MuseumDemoProps) {
  const buttonRef = useRef<FamilyButtonHandle>(null);

  useEffect(() => {
    registerReset?.(() => buttonRef.current?.collapse());
    return () => registerReset?.(null);
  }, [registerReset]);

  return (
    <div className="flex flex-col items-center gap-4">
      <LayoutGroup id="museum-family-button">
        <FamilyButton
          ref={buttonRef}
          containerWidth={280}
          containerHeight={216}
          className="border-neutral-200 bg-white text-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
        >
          <div className="flex h-full w-full cursor-default flex-col p-4">
            <p className="mb-3 text-center text-[11px] font-medium tracking-wide text-neutral-400">Quick Actions</p>
            <ul className="space-y-2">
              {QUICK_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <li
                    key={item.id}
                    className="flex items-center gap-3 rounded-xl bg-neutral-100/80 px-3 py-2 dark:bg-neutral-800/80"
                  >
                    <Icon className="size-4 shrink-0 text-neutral-600 dark:text-neutral-300" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium">{item.label}</p>
                      <p className="truncate text-[10px] text-neutral-500 dark:text-neutral-400">{item.hint}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </FamilyButton>
      </LayoutGroup>
      <p className="text-xs text-muted-foreground">点击「+」按钮展开面板，点击底部「×」或右上角「重置」收起。</p>
    </div>
  );
}
