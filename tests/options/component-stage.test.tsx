import { act, Suspense, useCallback, useEffect, useState } from "react";
import { describe, expect, test, vi } from "vitest";
import { ComponentStage } from "@/options/components/component-stage";
import { createLazyDemoCache } from "@/options/routes/museum/-registry";
import { renderElement } from "../helpers/react";

const findButton = (container: HTMLElement, label: string): HTMLButtonElement => {
  const button = Array.from(container.querySelectorAll("button")).find((item) => item.textContent?.includes(label));
  if (!button) {
    throw new Error(`未找到按钮：${label}`);
  }
  return button as HTMLButtonElement;
};

const clickButton = async (button: HTMLButtonElement) => {
  await act(async () => {
    button.click();
  });
};

const pressKey = async (target: HTMLElement, key: string) => {
  await act(async () => {
    const event = new globalThis.Event("keydown", { bubbles: true, cancelable: true });
    Object.defineProperty(event, "key", { value: key });
    target.dispatchEvent(event);
  });
};

function CounterChild({ onMount }: { onMount: () => void }) {
  useEffect(() => {
    onMount();
  }, [onMount]);
  return <div>child</div>;
}

function FlakyChild({ state }: { state: { shouldThrow: boolean } }) {
  if (state.shouldThrow) {
    throw new Error("boom");
  }
  return <div>recovered</div>;
}

function LoadedLazyDemo() {
  return <div>lazy-loaded</div>;
}

function LazyRetryHarness({ cache }: { cache: ReturnType<typeof createLazyDemoCache<string, Record<string, never>>> }) {
  const [, setRetryVersion] = useState(0);
  const LazyDemo = cache.get("demo");
  const handleRetry = useCallback(() => {
    setRetryVersion((prev) => prev + 1);
  }, []);
  return (
    <ComponentStage onRetry={handleRetry}>
      <Suspense fallback={<div>loading</div>}>
        <LazyDemo />
      </Suspense>
    </ComponentStage>
  );
}

describe("ComponentStage", () => {
  test("渲染无障碍工具栏结构，且重置按钮不带 aria-pressed", async () => {
    const { container, cleanup } = await renderElement(
      <ComponentStage>
        <div>demo</div>
      </ComponentStage>
    );
    try {
      const toolbar = container.querySelector('[role="toolbar"]');
      const stage = container.querySelector("section[data-stage-theme]");
      expect(toolbar).not.toBeNull();
      expect(stage).not.toBeNull();
      expect(toolbar?.getAttribute("aria-controls")).toBe(stage?.getAttribute("id"));
      expect(container.querySelectorAll('[role="toolbar"] fieldset')).toHaveLength(3);
      expect(container.querySelectorAll('[role="toolbar"] hr[aria-orientation="vertical"]')).toHaveLength(3);
      expect(findButton(container, "重置").hasAttribute("aria-pressed")).toBe(false);
    } finally {
      await cleanup();
    }
  });

  test("切换主题、画布布局与底纹会同步更新 aria-pressed、.dark 与 color-scheme", async () => {
    const { container, cleanup } = await renderElement(
      <ComponentStage theme="light" layout="center" backdrop="dots">
        <div>demo</div>
      </ComponentStage>
    );
    try {
      const stage = container.querySelector("section[data-stage-theme]") as HTMLElement;
      expect(stage.classList.contains("dark")).toBe(false);
      expect(stage.getAttribute("data-stage-theme")).toBe("light");

      const darkBtn = findButton(container, "深色");
      const lightBtn = findButton(container, "浅色");
      await clickButton(darkBtn);
      expect(darkBtn.getAttribute("aria-pressed")).toBe("true");
      expect(lightBtn.getAttribute("aria-pressed")).toBe("false");
      expect(stage.classList.contains("dark")).toBe(true);
      expect(stage.getAttribute("style")).toMatch(/color-scheme:\s*dark/);

      const fullBtn = findButton(container, "全宽");
      await clickButton(fullBtn);
      expect(fullBtn.getAttribute("aria-pressed")).toBe("true");
      expect(stage.getAttribute("data-stage-layout")).toBe("full");

      const tintedBtn = findButton(container, "柔灰");
      await clickButton(tintedBtn);
      expect(tintedBtn.getAttribute("aria-pressed")).toBe("true");
      expect(stage.getAttribute("data-stage-backdrop")).toBe("tinted");
    } finally {
      await cleanup();
    }
  });

  test("重置在无自定义回调时重挂子组件并播报状态；返回 true 时仅委托调用", async () => {
    const onMount = vi.fn();

    const first = await renderElement(
      <ComponentStage>
        <CounterChild onMount={onMount} />
      </ComponentStage>
    );
    try {
      expect(onMount).toHaveBeenCalledTimes(1);
      await clickButton(findButton(first.container, "重置"));
      expect(onMount).toHaveBeenCalledTimes(2);
      expect(first.container.querySelector('[role="status"]')?.textContent).toBe("已重置展台");
      await clickButton(findButton(first.container, "重置"));
      expect(first.container.querySelector('[role="status"]')?.textContent).toBe("已重置展台（第 2 次）");
    } finally {
      await first.cleanup();
    }

    onMount.mockClear();
    const customReset = vi.fn(() => true);
    const second = await renderElement(
      <ComponentStage onReset={customReset}>
        <CounterChild onMount={onMount} />
      </ComponentStage>
    );
    try {
      expect(onMount).toHaveBeenCalledTimes(1);
      await clickButton(findButton(second.container, "重置"));
      expect(customReset).toHaveBeenCalledTimes(1);
      expect(onMount).toHaveBeenCalledTimes(1);
    } finally {
      await second.cleanup();
    }
  });

  test("ErrorBoundary 捕获渲染异常并在点击重试后恢复", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const flakyState = { shouldThrow: true };

    const { container, cleanup } = await renderElement(
      <ComponentStage>
        <FlakyChild state={flakyState} />
      </ComponentStage>
    );
    try {
      expect(container.querySelector('[role="alert"]')?.textContent).toContain("boom");
      flakyState.shouldThrow = false;
      await clickButton(findButton(container, "重试渲染"));
      expect(container.querySelector('[role="alert"]')).toBeNull();
      expect(container.textContent).toContain("recovered");
    } finally {
      await cleanup();
    }
  });

  test("懒加载失败时自动清缓存，点击重试渲染会重新拉取并恢复", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const loader = vi
      .fn<() => Promise<{ default: typeof LoadedLazyDemo }>>()
      .mockRejectedValueOnce(new Error("chunk failed"))
      .mockResolvedValueOnce({ default: LoadedLazyDemo });
    const cache = createLazyDemoCache((id: string) => (id === "demo" ? loader : undefined));

    const { container, cleanup } = await renderElement(<LazyRetryHarness cache={cache} />);
    try {
      await act(async () => {
        await Promise.resolve();
      });
      expect(loader).toHaveBeenCalledTimes(1);
      expect(container.querySelector('[role="alert"]')?.textContent).toContain("chunk failed");

      await clickButton(findButton(container, "重试渲染"));
      await act(async () => {
        await Promise.resolve();
      });
      expect(loader).toHaveBeenCalledTimes(2);
      expect(container.querySelector('[role="alert"]')).toBeNull();
      expect(container.textContent).toContain("lazy-loaded");
    } finally {
      await cleanup();
    }
  });

  test("缺少原生 focusGroup 时启用 roving tabIndex 方向键与 Home/End 导航", async () => {
    const { container, cleanup } = await renderElement(
      <ComponentStage>
        <div>demo</div>
      </ComponentStage>
    );
    try {
      const toolbar = container.querySelector('[role="toolbar"]') as HTMLElement;
      const buttons = Array.from(toolbar.querySelectorAll("button")) as HTMLButtonElement[];
      expect(buttons.length).toBeGreaterThan(2);
      expect(buttons.map((btn) => btn.getAttribute("tabindex"))).toEqual(["0", ...buttons.slice(1).map(() => "-1")]);

      const first = buttons[0];
      const second = buttons[1];
      const last = buttons[buttons.length - 1];
      if (!first || !second || !last) {
        throw new Error("工具栏按钮不足");
      }

      first.focus();
      await pressKey(first, "ArrowRight");
      expect(second.getAttribute("tabindex")).toBe("0");
      expect(first.getAttribute("tabindex")).toBe("-1");

      await pressKey(second, "End");
      expect(last.getAttribute("tabindex")).toBe("0");

      await pressKey(last, "Home");
      expect(first.getAttribute("tabindex")).toBe("0");

      await pressKey(first, "ArrowLeft");
      expect(last.getAttribute("tabindex")).toBe("0");
    } finally {
      await cleanup();
    }
  });
});
