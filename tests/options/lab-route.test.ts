import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "pathe";
import { describe, expect, test } from "vitest";
import { canAccessLab } from "@/options/routes/lab/-guard";

const currentDir = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(currentDir, "..", "..");

describe("lab route guard", () => {
  test("仅在开发环境允许访问实验所", () => {
    expect(canAccessLab(true)).toBe(true);
    expect(canAccessLab(false)).toBe(false);
  });

  test("实验所路由与侧边栏入口均使用 import.meta.env.DEV 守卫，且旧 comps 路由已移除", () => {
    const labRouteSource = fs.readFileSync(join(projectRoot, "src/options/routes/lab/index.tsx"), "utf8");
    const sidebarSource = fs.readFileSync(join(projectRoot, "src/options/components/sidebar.tsx"), "utf8");

    expect(labRouteSource).toContain('import.meta.env.DEV ? lazy(() => import("./-canvas")) : null');
    expect(labRouteSource).toContain("canAccessLab(import.meta.env.DEV)");
    expect(sidebarSource).toContain("import.meta.env.DEV");
    expect(sidebarSource).toContain('to="/museum"');
    expect(sidebarSource).toContain('to="/lab"');
    expect(sidebarSource).not.toContain('to="/comps"');
    expect(fs.existsSync(join(projectRoot, "src/options/routes/comps"))).toBe(false);
  });
});
