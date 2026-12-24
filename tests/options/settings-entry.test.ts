import { createMemoryHistory, createRouter } from "@tanstack/react-router";
import { expect, test } from "vitest";
import { routeTree } from "@/options/routeTree.gen";

test.each(["/", "/settings"])("从 %s 进入选项页时用基本配置替换占位入口", async (entry) => {
  const history = createMemoryHistory({ initialEntries: ["/bookmarks", entry] });
  const router = createRouter({ routeTree, history, isServer: false, origin: "https://example.test" });

  await router.load();

  expect(router.state.location.pathname).toBe("/settings/base");
  history.back();
  expect(history.location.pathname).toBe("/bookmarks");
});
