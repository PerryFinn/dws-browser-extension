import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "pathe";
import { describe, expect, test } from "vitest";
import {
  createLazyDemoCache,
  filterMuseumExhibits,
  getAdjacentExhibits,
  getMuseumExhibitById,
  MUSEUM_EXHIBITS,
  MUSEUM_STATUS_LABELS,
  parseMuseumSearch
} from "@/options/routes/museum/-registry";

const currentDir = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(currentDir, "..", "..");

describe("museum registry", () => {
  test("收录 complex-ui 全部 9 个组件，且 id 唯一、源码路径与懒加载演示均真实存在", () => {
    const complexUiDir = join(projectRoot, "src/components/complex-ui");
    const diskIds = fs
      .readdirSync(complexUiDir, { withFileTypes: true })
      .filter((entry) => !entry.name.startsWith("."))
      .map((entry) => (entry.isDirectory() ? entry.name : entry.name.replace(/\.tsx?$/, "")))
      .sort();

    const registeredIds = MUSEUM_EXHIBITS.map((exhibit) => exhibit.id);
    expect(new Set(registeredIds).size).toBe(registeredIds.length);
    expect([...registeredIds].sort()).toEqual(diskIds);
    expect(MUSEUM_EXHIBITS).toHaveLength(9);

    for (const exhibit of MUSEUM_EXHIBITS) {
      expect(fs.existsSync(join(projectRoot, exhibit.sourcePath)), `缺少源码路径：${exhibit.sourcePath}`).toBe(true);
      expect(
        fs.existsSync(join(projectRoot, `src/options/routes/museum/-demos/${exhibit.id}.tsx`)),
        `缺少博物馆懒加载演示：${exhibit.id}`
      ).toBe(true);
    }
  });

  test("getMuseumExhibitById 能准确命中或返回 undefined", () => {
    expect(getMuseumExhibitById("intent-rule-card")?.name).toBe("IntentRuleCard");
    expect(getMuseumExhibitById("flight-check-in")?.name).toBe("FlightCheckIn");
    expect(getMuseumExhibitById("not-exists")).toBeUndefined();
  });

  test("getAdjacentExhibits 正确处理首尾与中间展品", () => {
    const first = MUSEUM_EXHIBITS[0];
    const second = MUSEUM_EXHIBITS[1];
    const last = MUSEUM_EXHIBITS[MUSEUM_EXHIBITS.length - 1];
    const secondLast = MUSEUM_EXHIBITS[MUSEUM_EXHIBITS.length - 2];
    if (!first || !second || !last || !secondLast) {
      throw new Error("展品注册表不应为空");
    }

    expect(getAdjacentExhibits(first.id)).toEqual({ prev: null, next: second });
    expect(getAdjacentExhibits(second.id).prev?.id).toBe(first.id);
    expect(getAdjacentExhibits(last.id)).toEqual({ prev: secondLast, next: null });
  });

  test("filterMuseumExhibits 支持分类、大小写不敏感关键词与空结果", () => {
    expect(filterMuseumExhibits(MUSEUM_EXHIBITS, {})).toHaveLength(9);
    expect(filterMuseumExhibits(MUSEUM_EXHIBITS, { category: "text" }).map((item) => item.id)).toEqual([
      "sparkles-text",
      "text-generate-effect"
    ]);
    expect(filterMuseumExhibits(MUSEUM_EXHIBITS, { query: "  HOVERCARD " }).map((item) => item.id)).toEqual([
      "link-preview"
    ]);
    expect(filterMuseumExhibits(MUSEUM_EXHIBITS, { category: "background", query: "flight" })).toEqual([]);
  });

  test("parseMuseumSearch 保留合法参数并丢弃非法分类与空白关键词", () => {
    expect(parseMuseumSearch({})).toEqual({});
    expect(parseMuseumSearch({ category: "overlay", q: "  tooltip  " })).toEqual({
      category: "overlay",
      q: "tooltip"
    });
    expect(parseMuseumSearch({ category: "unknown", q: "   " })).toEqual({});
    expect(parseMuseumSearch({ category: 123, q: null })).toEqual({});
  });

  test("状态文案仅对使用中展品展示「使用中」，不展示「仅收藏」或「业务已用」", () => {
    expect(MUSEUM_STATUS_LABELS).toEqual({
      "in-use": "使用中",
      collection: null
    });
    for (const relPath of ["src/options/routes/museum/index.tsx", "src/options/routes/museum/$id.tsx"]) {
      const source = fs.readFileSync(join(projectRoot, relPath), "utf8");
      expect(source).not.toContain("仅收藏");
      expect(source).not.toContain("业务已用");
    }
    const detailSource = fs.readFileSync(join(projectRoot, "src/options/routes/museum/$id.tsx"), "utf8");
    expect(detailSource).not.toContain("引用位置");
    expect(detailSource).toContain("CopyButton");
  });

  test("createLazyDemoCache 命中时复用同一实例，未知展品抛出错误", () => {
    const cache = createLazyDemoCache((id: string) =>
      id === "demo" ? () => Promise.resolve({ default: () => null }) : undefined
    );
    expect(cache.get("demo")).toBe(cache.get("demo"));
    expect(() => cache.get("missing")).toThrow("未知的博物馆展品");
  });
});
