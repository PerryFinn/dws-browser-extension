import { type ComponentType, lazy } from "react";
import type {
  MuseumCategory,
  MuseumCategoryFilter,
  MuseumDemoProps,
  MuseumExhibit,
  MuseumExhibitId,
  MuseumSearchParams,
  MuseumStatus
} from "./-types";

export const MUSEUM_CATEGORIES: ReadonlyArray<{ value: MuseumCategoryFilter; label: string }> = [
  { value: "all", label: "全部" },
  { value: "interaction", label: "交互体验" },
  { value: "overlay", label: "悬浮提示" },
  { value: "text", label: "动效文字" },
  { value: "background", label: "视觉背景" }
];

export const MUSEUM_CATEGORY_LABELS: Record<MuseumCategory, string> = {
  interaction: "交互体验",
  overlay: "悬浮提示",
  text: "动效文字",
  background: "视觉背景"
};

export const MUSEUM_STATUS_LABELS: Record<MuseumStatus, string | null> = {
  "in-use": "使用中",
  collection: null
};

const VALID_CATEGORIES = new Set<string>(Object.keys(MUSEUM_CATEGORY_LABELS));

export const MUSEUM_EXHIBITS: readonly MuseumExhibit[] = [
  {
    id: "intent-rule-card",
    name: "IntentRuleCard",
    title: "自然语言意图规则卡片",
    summary: "将一句自然语言拆解为可校验管线步骤，支持短语飞入变形、行内歧义澄清、全胶囊双向溯源编辑与按位滚槽倒计时。",
    category: "interaction",
    status: "collection",
    tags: ["自然语言编排", "飞行变形", "双向溯源"],
    sourcePath: "src/components/complex-ui/intent-rule-card",
    stage: { theme: "light", layout: "center", backdrop: "plain" },
    loadDemo: () => import("./-demos/intent-rule-card")
  },
  {
    id: "flight-check-in",
    name: "FlightCheckIn",
    title: "航班值机卡片",
    summary: "多步骤值机交互卡片，涵盖护照 MRZ 扫描解码、客舱选座、行李称重与登机牌抛物线入袋动效。",
    category: "interaction",
    status: "collection",
    tags: ["多步骤", "SVG 路径", "微交互"],
    sourcePath: "src/components/complex-ui/flight-check-in",
    stage: { theme: "light", layout: "center", backdrop: "tinted" },
    loadDemo: () => import("./-demos/flight-check-in")
  },
  {
    id: "expandable",
    name: "Expandable",
    title: "弹簧展开卡片",
    summary: "基于尺寸测量与弹簧物理插值的可展开容器，支持多方向展开及模糊/位移等入场预设。",
    category: "interaction",
    status: "in-use",
    tags: ["容器", "弹簧动画", "可组合"],
    sourcePath: "src/components/complex-ui/expandable.tsx",
    stage: { theme: "light", layout: "center", backdrop: "dots" },
    loadDemo: () => import("./-demos/expandable")
  },
  {
    id: "family-button",
    name: "FamilyButton",
    title: "可展开悬浮按钮",
    summary: "由紧凑圆角按钮平滑过渡为内容面板的悬浮控件，带共享布局旋转切换与命令式收起能力。",
    category: "interaction",
    status: "in-use",
    tags: ["悬浮按钮", "layoutId", "面板"],
    sourcePath: "src/components/complex-ui/family-button.tsx",
    stage: { theme: "light", layout: "center", backdrop: "dots" },
    loadDemo: () => import("./-demos/family-button")
  },
  {
    id: "link-preview",
    name: "LinkPreview",
    title: "悬浮链接预览",
    summary: "基于 HoverCard 的媒体预览浮层，支持图片与视频模式及随指针微幅倾斜跟随的弹簧动效。",
    category: "overlay",
    status: "in-use",
    tags: ["HoverCard", "预览浮层", "指针跟随"],
    sourcePath: "src/components/complex-ui/link-preview.tsx",
    stage: { theme: "light", layout: "center", backdrop: "dots" },
    loadDemo: () => import("./-demos/link-preview")
  },
  {
    id: "animated-tooltip",
    name: "AnimatedTooltip",
    title: "弹性头像提示",
    summary: "叠放头像列表的悬浮信息提示，根据指针在头像上的横向位置实时驱动旋转与位移弹性响应。",
    category: "overlay",
    status: "collection",
    tags: ["Tooltip", "头像栈", "弹簧"],
    sourcePath: "src/components/complex-ui/animated-tooltip.tsx",
    stage: { theme: "light", layout: "center", backdrop: "dots" },
    loadDemo: () => import("./-demos/animated-tooltip")
  },
  {
    id: "background-beams-with-collision",
    name: "BackgroundBeamsWithCollision",
    title: "碰撞光束背景",
    summary: "竖向渐变光束下落并在底部触发粒子扩散碰撞的装饰背景容器，适合全宽或主视觉区域。",
    category: "background",
    status: "collection",
    tags: ["背景", "粒子碰撞", "氛围"],
    sourcePath: "src/components/complex-ui/background-beams-with-collision.tsx",
    stage: { theme: "dark", layout: "full", backdrop: "plain", remountOnLayoutChange: true },
    loadDemo: () => import("./-demos/background-beams-with-collision")
  },
  {
    id: "sparkles-text",
    name: "SparklesText",
    title: "星芒闪烁文字",
    summary: "在标题周围持续随机生成并缩放旋转的四芒星装饰，可自定义双色主题与星芒数量。",
    category: "text",
    status: "collection",
    tags: ["文字", "星芒", "装饰"],
    sourcePath: "src/components/complex-ui/sparkles-text.tsx",
    stage: { theme: "dark", layout: "center", backdrop: "dots" },
    loadDemo: () => import("./-demos/sparkles-text")
  },
  {
    id: "text-generate-effect",
    name: "TextGenerateEffect",
    title: "逐词浮现文字",
    summary: "按空格拆词后以交错延迟配合模糊淡入呈现文本，适合开场标语与引导文案（点击重置可重播）。",
    category: "text",
    status: "collection",
    tags: ["文字", "交错入场", "模糊"],
    sourcePath: "src/components/complex-ui/text-generate-effect.tsx",
    stage: { theme: "light", layout: "center", backdrop: "dots" },
    loadDemo: () => import("./-demos/text-generate-effect")
  }
];

const EXHIBIT_MAP = new Map<string, MuseumExhibit>(MUSEUM_EXHIBITS.map((exhibit) => [exhibit.id, exhibit]));

export const createLazyDemoCache = <K, P>(
  getLoader: (key: K) => (() => Promise<{ default: ComponentType<P> }>) | undefined
) => {
  const cache = new Map<K, ComponentType<P>>();

  const get = (key: K): ComponentType<P> => {
    const cached = cache.get(key);
    if (cached) {
      return cached;
    }
    const loader = getLoader(key);
    if (!loader) {
      throw new Error(`未知的博物馆展品：${String(key)}`);
    }
    const LazyComponent = lazy(() =>
      loader().catch((error: unknown) => {
        if (cache.get(key) === LazyComponent) {
          cache.delete(key);
        }
        throw error;
      })
    );
    cache.set(key, LazyComponent);
    return LazyComponent;
  };

  return { get };
};

const lazyDemoCache = createLazyDemoCache<MuseumExhibitId, MuseumDemoProps>((id) => EXHIBIT_MAP.get(id)?.loadDemo);

export const getMuseumExhibitById = (id: string): MuseumExhibit | undefined => EXHIBIT_MAP.get(id);

export const getAdjacentExhibits = (
  id: MuseumExhibitId
): { prev: MuseumExhibit | null; next: MuseumExhibit | null } => {
  const index = MUSEUM_EXHIBITS.findIndex((exhibit) => exhibit.id === id);
  if (index === -1) {
    return { prev: null, next: null };
  }
  return {
    prev: MUSEUM_EXHIBITS[index - 1] ?? null,
    next: MUSEUM_EXHIBITS[index + 1] ?? null
  };
};

export const filterMuseumExhibits = (
  exhibits: readonly MuseumExhibit[],
  { category = "all", query = "" }: { category?: MuseumCategoryFilter; query?: string }
): MuseumExhibit[] => {
  const normalizedQuery = query.trim().toLowerCase();
  return exhibits.filter((exhibit) => {
    if (category !== "all" && exhibit.category !== category) {
      return false;
    }
    if (!normalizedQuery) {
      return true;
    }
    return (
      exhibit.name.toLowerCase().includes(normalizedQuery) ||
      exhibit.title.toLowerCase().includes(normalizedQuery) ||
      exhibit.summary.toLowerCase().includes(normalizedQuery) ||
      exhibit.tags.some((tag) => tag.toLowerCase().includes(normalizedQuery))
    );
  });
};

export const parseMuseumSearch = (search: Record<string, unknown>): MuseumSearchParams => {
  const result: MuseumSearchParams = {};
  if (typeof search.category === "string" && VALID_CATEGORIES.has(search.category)) {
    result.category = search.category as MuseumCategory;
  }
  if (typeof search.q === "string") {
    const trimmed = search.q.trim();
    if (trimmed) {
      result.q = trimmed;
    }
  }
  return result;
};

export const getLazyExhibitDemo = (id: MuseumExhibitId): ComponentType<MuseumDemoProps> => lazyDemoCache.get(id);
