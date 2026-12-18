import { act, createElement, createRef, forwardRef, type ReactNode } from "react";
import { describe, expect, test, vi } from "vitest";
import { FlightCheckIn, type FlightCheckInHandle } from "@/components/complex-ui/flight-check-in";
import { renderElement } from "../../helpers/react";

const motionState = vi.hoisted(() => ({ reducedMotion: true }));

const MOTION_ONLY_PROPS = new Set([
  "initial",
  "animate",
  "exit",
  "transition",
  "variants",
  "layout",
  "layoutId",
  "layoutRoot",
  "whileHover",
  "whileTap",
  "whileFocus",
  "viewport",
  "whileInView"
]);

vi.mock("framer-motion", () => {
  const motion = new Proxy(
    {},
    {
      get: (_target, tag: string) =>
        forwardRef<HTMLElement, Record<string, unknown>>(function MockMotion(props, ref) {
          const domProps: Record<string, unknown> = { ref };
          for (const [key, value] of Object.entries(props)) {
            if (!MOTION_ONLY_PROPS.has(key)) {
              domProps[key] = value;
            }
          }
          return createElement(tag, domProps);
        })
    }
  );
  return {
    motion,
    AnimatePresence: ({ children }: { children: ReactNode }) => children,
    MotionConfig: ({ children }: { children: ReactNode }) => children,
    useReducedMotion: () => motionState.reducedMotion
  };
});

const installMinimalStubs = () => {
  vi.stubGlobal(
    "ResizeObserver",
    class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  );
  let rafSeq = 0;
  const rafTimers = new Map<number, ReturnType<typeof setTimeout>>();
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
    rafSeq += 1;
    const id = rafSeq;
    const handle = setTimeout(() => {
      rafTimers.delete(id);
      cb(performance.now());
    }, 16);
    rafTimers.set(id, handle);
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => {
    const handle = rafTimers.get(id);
    if (handle !== undefined) {
      clearTimeout(handle);
      rafTimers.delete(id);
    }
  });
};

const getVisibleText = (root: HTMLElement): string => {
  const chunks: string[] = [];
  const walk = (node: Node) => {
    if (node.nodeType === 3) {
      chunks.push(node.textContent ?? "");
      return;
    }
    if (node.nodeType === 1) {
      const el = node as HTMLElement;
      if (el.getAttribute("aria-hidden") === "true") return;
      for (const child of Array.from(el.childNodes)) {
        walk(child);
      }
    }
  };
  walk(root);
  return chunks.join(" ").replace(/\s+/g, " ").trim();
};

const findButtonByText = (container: HTMLElement, text: string) =>
  Array.from(container.querySelectorAll("button")).find((btn) => btn.textContent?.trim() === text) ?? null;

const findButtonByAriaLabel = (container: HTMLElement, label: string) =>
  container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);

describe("FlightCheckIn 交互与可访问性", () => {
  test("初始渲染展示完整航班信息、三个折叠步骤且不暴露未落位乘客名", async () => {
    vi.useFakeTimers();
    motionState.reducedMotion = true;
    installMinimalStubs();
    const page = await renderElement(createElement(FlightCheckIn));
    try {
      const article = page.container.querySelector("article");
      expect(article?.getAttribute("lang")).toBe("en");
      const visible = getVisibleText(page.container);
      expect(visible).toContain("FLIGHT 208");
      expect(visible).toContain("10 DEC");
      expect(visible).toContain("JFK");
      expect(visible).toContain("LIS");
      expect(visible).toContain("B12");
      expect(visible).toContain("Check in for your flight");
      expect(visible).not.toContain("Mika Ruiz");
      expect(findButtonByText(page.container, "Scan")).not.toBeNull();
      expect(findButtonByText(page.container, "Pick one")).not.toBeNull();
      expect(findButtonByText(page.container, "Optional")).not.toBeNull();
    } finally {
      await page.cleanup();
      expect(vi.getTimerCount()).toBe(0);
      vi.useRealTimers();
    }
  });

  test("完整流程（Scan → 键盘逛座与选中 14A → 行李撤销再提交 → Add to Wallet → reset）", async () => {
    vi.useFakeTimers();
    motionState.reducedMotion = true;
    installMinimalStubs();
    const onCheckInComplete = vi.fn();
    const onAddToWallet = vi.fn();
    const onProgressChange = vi.fn();
    const ref = createRef<FlightCheckInHandle>();

    const page = await renderElement(
      createElement(FlightCheckIn, { ref, onCheckInComplete, onAddToWallet, onProgressChange })
    );
    try {
      // 1. 扫描护照并自动展开选座
      await act(async () => {
        findButtonByText(page.container, "Scan")?.click();
      });
      await act(async () => {
        vi.advanceTimersByTime(300);
      });
      expect(getVisibleText(page.container)).toContain("Mika Ruiz");
      expect(findButtonByAriaLabel(page.container, "Seat 14A, window")).not.toBeNull();

      // 2. 已占用座位禁用；方向键仅移动 roving tabIndex 而不自动提交；点击 14A 提交
      expect(findButtonByAriaLabel(page.container, "Seat 13B, middle, occupied")?.disabled).toBe(true);
      const seat13A = findButtonByAriaLabel(page.container, "Seat 13A, window");
      expect(seat13A?.getAttribute("tabindex")).toBe("0");
      await act(async () => {
        const keyEvt = new globalThis.Event("keydown", { bubbles: true, cancelable: true });
        Object.defineProperty(keyEvt, "key", { value: "ArrowRight" });
        seat13A?.dispatchEvent(keyEvt);
      });
      expect(getVisibleText(page.container)).not.toContain("13F");
      expect(findButtonByAriaLabel(page.container, "Seat 13F, window")?.getAttribute("tabindex")).toBe("0");

      await act(async () => {
        findButtonByAriaLabel(page.container, "Seat 14A, window")?.click();
      });
      await act(async () => {
        vi.advanceTimersByTime(100);
      });
      expect(getVisibleText(page.container)).toContain("14A");
      expect(findButtonByAriaLabel(page.container, "Add checked bag")).not.toBeNull();

      // 3. 加 1 件后立刻减回 0，应取消自动提交
      await act(async () => {
        findButtonByAriaLabel(page.container, "Add checked bag")?.click();
      });
      await act(async () => {
        findButtonByAriaLabel(page.container, "Remove checked bag")?.click();
      });
      await act(async () => {
        vi.advanceTimersByTime(400);
      });
      expect(findButtonByText(page.container, "Add to Wallet")).toBeNull();

      // 4. 再次加 1 件并等待自动提交
      await act(async () => {
        findButtonByAriaLabel(page.container, "Add checked bag")?.click();
      });
      await act(async () => {
        vi.advanceTimersByTime(400);
      });
      expect(getVisibleText(page.container)).toContain("1 × 18 kg");
      expect(getVisibleText(page.container)).toContain("You're checked in");
      expect(page.container.querySelector('svg[aria-label="Boarding pass barcode"]')).not.toBeNull();
      expect(onCheckInComplete).toHaveBeenCalledWith({
        passengerName: "Mika Ruiz",
        seatId: "14A",
        bagCount: 1,
        bagWeightKg: 18.4,
        bagSummary: "1 × 18 kg"
      });

      // 5. 添加至 Wallet
      await act(async () => {
        findButtonByText(page.container, "Add to Wallet")?.click();
      });
      await act(async () => {
        vi.advanceTimersByTime(100);
      });
      expect(getVisibleText(page.container)).toContain("Added to Wallet");
      expect(onAddToWallet).toHaveBeenCalledTimes(1);

      // 6. reset 恢复初始状态
      await act(async () => {
        ref.current?.reset();
      });
      await act(async () => {
        vi.advanceTimersByTime(50);
      });
      expect(getVisibleText(page.container)).toContain("Check in for your flight");
      expect(getVisibleText(page.container)).not.toContain("Mika Ruiz");
      expect(findButtonByText(page.container, "Scan")).not.toBeNull();
    } finally {
      await page.cleanup();
      expect(vi.getTimerCount()).toBe(0);
      vi.useRealTimers();
    }
  });

  test("支持跳过可选行李，且完整动效模式下扫描中途卸载无计时器泄漏", async () => {
    vi.useFakeTimers();
    motionState.reducedMotion = false;
    installMinimalStubs();
    const page = await renderElement(createElement(FlightCheckIn));
    try {
      await act(async () => {
        findButtonByText(page.container, "Optional")?.click();
      });
      await act(async () => {
        findButtonByText(page.container, "Optional")?.click();
      });
      await act(async () => {
        vi.advanceTimersByTime(100);
      });
      expect(getVisibleText(page.container)).toContain("None");

      // 启动完整动效扫描（含 rAF 光束与解码节拍）后中途卸载
      await act(async () => {
        findButtonByText(page.container, "Scan")?.click();
      });
      await act(async () => {
        vi.advanceTimersByTime(150);
      });
      expect(getVisibleText(page.container)).toContain("Reading");
    } finally {
      await page.cleanup();
      expect(vi.getTimerCount()).toBe(0);
      vi.useRealTimers();
    }
  });
});
