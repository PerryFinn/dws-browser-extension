import type { ComponentType } from "react";
import type { ComponentStagePreset } from "@/options/components/component-stage";

export type MuseumCategory = "interaction" | "overlay" | "text" | "background";

export type MuseumCategoryFilter = "all" | MuseumCategory;

export type MuseumStatus = "in-use" | "collection";

export type MuseumExhibitId =
  | "intent-rule-card"
  | "flight-check-in"
  | "expandable"
  | "family-button"
  | "link-preview"
  | "animated-tooltip"
  | "background-beams-with-collision"
  | "sparkles-text"
  | "text-generate-effect";

export interface MuseumDemoProps {
  /** 可选：注册自定义重置函数（如 ref.reset / ref.collapse）；未注册时由展台通过 key 重挂 */
  registerReset?: (resetFn: (() => void) | null) => void;
}

export interface MuseumExhibitMeta {
  id: MuseumExhibitId;
  name: string;
  title: string;
  summary: string;
  category: MuseumCategory;
  status: MuseumStatus;
  tags: readonly string[];
  sourcePath: string;
  stage: Required<Pick<ComponentStagePreset, "theme" | "layout" | "backdrop">> & {
    remountOnLayoutChange?: boolean;
  };
}

export interface MuseumExhibit extends MuseumExhibitMeta {
  loadDemo: () => Promise<{ default: ComponentType<MuseumDemoProps> }>;
}

export interface MuseumSearchParams {
  category?: MuseumCategory;
  q?: string;
}
