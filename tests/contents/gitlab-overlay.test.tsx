import { act, createElement, type ReactNode, type Ref, useImperativeHandle } from "react";
import { expect, test, vi } from "vitest";
import GitlabOverlay from "@/contents/gitlab-overlay";
import { storage } from "@/storages";
import { renderElement } from "../helpers/react";

const collapse = vi.fn();
vi.mock("@/components/complex-ui/family-button", () => ({
  FamilyButton({ children, ref }: { children: ReactNode; ref: Ref<{ collapse: () => void }> }) {
    useImperativeHandle(ref, () => ({ collapse }));
    return children;
  }
}));
vi.mock("@/storages", () => ({
  localStorageInitialValue: { gitlabProjectsDisplayMode: { defaultValue: "overlay" } },
  storage: {
    get: async (key: string) => (key === "gitlabUserName" ? "test" : undefined),
    set: vi.fn(),
    watch: vi.fn(),
    unwatch: vi.fn()
  }
}));

const renderOverlay = async () => {
  const projects = ["Alpha", "Beta"].map((name, id) => ({
    name,
    id,
    namespace: "work",
    webUrl: `https://example.com/${name}`,
    frequency: 2 - id,
    lastAccessedOn: Date.now()
  }));
  vi.stubGlobal("localStorage", { getItem: () => JSON.stringify(projects) });
  vi.stubGlobal("requestAnimationFrame", vi.fn());
  vi.stubGlobal("open", vi.fn());
  const view = await renderElement(createElement(GitlabOverlay));
  for (const item of view.container.querySelectorAll("li")) item.scrollIntoView = vi.fn();
  return view;
};

const press = async (target: Element | null, key: string, isComposing = false) => {
  if (!target) throw new Error("未找到按键目标");
  // linkedom 不会自动派发 focusin，React 在此环境下需要先跟踪输入框。
  if (target.tagName === "INPUT") {
    Object.assign(target, { attachEvent: vi.fn(), detachEvent: vi.fn() });
    target.dispatchEvent(new window.Event("focusin", { bubbles: true }));
  }
  const event = new window.Event("keydown", { bubbles: true, cancelable: true });
  Object.assign(event, { key, isComposing });
  await act(async () => {
    target.dispatchEvent(event);
  });
  return event.defaultPrevented;
};

test("搜索框高亮第一项后，另一项的链接和按钮保留原生键盘操作", async () => {
  const { container, cleanup } = await renderOverlay();
  try {
    const search = container.querySelector("input[type=search]");
    await press(search, "ArrowDown");
    const beta = container.querySelector("li:last-child");
    if (!beta) throw new Error("未找到 Beta");
    expect(await press(beta.querySelector("button[title=编辑名称]"), "Enter")).toBe(false);
    expect(await press(beta.querySelector("a"), "Enter")).toBe(false);
    const avatar = beta.querySelector<HTMLButtonElement>("button[aria-label='Open Beta']");
    expect(await press(avatar, "Enter")).toBe(false);
    expect(await press(avatar, " ")).toBe(false);
    expect(window.open).not.toHaveBeenCalled();
    avatar?.click();
    expect(window.open).toHaveBeenCalledExactlyOnceWith("https://example.com/Beta", "_self");
  } finally {
    await cleanup();
  }
});

test("搜索框用方向键和回车打开项目，Escape 可从项目按钮收起面板", async () => {
  const { container, cleanup } = await renderOverlay();
  try {
    const search = container.querySelector("input[type=search]");
    await press(search, "ArrowDown");
    await press(search, "ArrowDown");
    await press(search, "Enter", true);
    expect(window.open).not.toHaveBeenCalled();
    await press(search, "Enter");
    expect(window.open).toHaveBeenLastCalledWith("https://example.com/Beta", "_self");
    await press(search, "ArrowUp");
    await press(search, "Enter");
    expect(window.open).toHaveBeenLastCalledWith("https://example.com/Alpha", "_self");
    await press(container.querySelector("button"), "Escape");
    expect(collapse).toHaveBeenCalledOnce();
  } finally {
    await cleanup();
  }
});

test("编辑别名时输入法选词不会保存或取消，结束合成后回车可保存", async () => {
  const { container, cleanup } = await renderOverlay();
  try {
    await act(async () => container.querySelector<HTMLButtonElement>("button[title=编辑名称]")?.click());
    const input = container.querySelector("input[type=text]");
    expect(await press(input, "Enter", true)).toBe(false);
    expect(await press(input, "Escape", true)).toBe(false);
    expect(container.contains(input)).toBe(true);
    expect(storage.set).not.toHaveBeenCalled();
    await press(input, "Enter");
    expect(storage.set).toHaveBeenCalledOnce();
    expect(container.contains(input)).toBe(false);
    expect(collapse).not.toHaveBeenCalled();
  } finally {
    await cleanup();
  }
});
