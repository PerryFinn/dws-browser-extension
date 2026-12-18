import { describe, expect, test } from "vitest";
import { Button } from "@/components/ui/button";
import { renderElement } from "../../helpers/react";

describe("Button", () => {
  test("asChild 模式仅向 Slot 传入单个子元素且不抛出异常", async () => {
    const { container, cleanup } = await renderElement(
      <Button asChild variant="outline" size="sm">
        <a href="#/museum">返回组件博物馆</a>
      </Button>
    );
    try {
      const anchor = container.querySelector("a");
      expect(anchor).not.toBeNull();
      expect(anchor?.getAttribute("href")).toBe("#/museum");
      expect(anchor?.textContent).toBe("返回组件博物馆");
      expect(container.querySelector("button")).toBeNull();
    } finally {
      await cleanup();
    }
  });
});
