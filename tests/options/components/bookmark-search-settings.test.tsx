import { act, type ComponentProps, type ComponentType, createElement } from "react";
import { expect, test, vi } from "vitest";
import type { GenericModelConfig } from "@/generic-api-doc/types";
import { Route } from "@/options/routes/bookmarks";
import { BOOKMARK_SEARCH_MODEL_CONFIG_KEY } from "@/services/bookmark-search/storage";
import { deferred, renderElement } from "../../helpers/react";

const mocks = vi.hoisted(() => ({
  blocker: vi.fn(),
  storage: { get: vi.fn(), set: vi.fn(), watch: vi.fn(), unwatch: vi.fn() }
}));
// linkedom 不会合成文本框的 change 事件，直接用 input 驱动相同的回调。
vi.mock("@/components/catalyst-ui-kit/input", () => ({
  Input: ({ onChange, ...props }: ComponentProps<"input">) => createElement("input", { ...props, onInput: onChange })
}));
vi.mock("@/storages", () => ({ storage: mocks.storage }));
vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  useBlocker: mocks.blocker
}));

const config: GenericModelConfig = {
  apiType: "openai-compatible",
  baseUrl: "https://example.com/v1",
  modelId: "saved",
  apiKey: "test"
};

const renderPage = () => renderElement(createElement(Route.options.component as ComponentType));
const blocker = () => mocks.blocker.mock.lastCall?.[0];
const editModel = async (container: HTMLElement) => {
  const input = container.querySelector<HTMLInputElement>("#bookmark-model-id");
  if (!input) throw new Error("未展开配置表单");
  await act(async () => {
    input.value = "draft";
    input.dispatchEvent(new window.Event("input", { bubbles: true }));
  });
  return input;
};
const click = async (container: HTMLElement, label: string) => {
  const button = [...container.querySelectorAll("button")].find((element) => element.textContent === label);
  if (!button) throw new Error(`未找到${label}按钮`);
  await act(async () => button.click());
};

test("加载已有配置时不展开表单，点击修改后显示已保存的值", async () => {
  const read = deferred<GenericModelConfig>();
  mocks.storage.get.mockImplementation(async (key) => (key === BOOKMARK_SEARCH_MODEL_CONFIG_KEY ? read.promise : []));
  const page = await renderPage();
  try {
    expect(page.container.querySelector("#bookmark-model-id")).toBeNull();
    await act(async () => read.resolve(config));
    expect(page.container.querySelector("#bookmark-model-id")).toBeNull();
    await click(page.container, "修改配置");
    expect(page.container.querySelector<HTMLInputElement>("#bookmark-model-id")?.value).toBe("saved");
    expect(blocker().disabled).toBe(true);
  } finally {
    await page.cleanup();
  }
});

test("首次配置自动展开，离开时保护草稿，重置或保存后放行", async () => {
  mocks.storage.get.mockResolvedValue(undefined);
  const page = await renderPage();
  try {
    const input = await editModel(page.container);
    expect(blocker().disabled).toBe(false);
    expect(blocker().enableBeforeUnload()).toBe(true);
    window.confirm = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true);
    expect(blocker().shouldBlockFn()).toBe(true);
    expect(input.value).toBe("draft");
    expect(blocker().shouldBlockFn()).toBe(false);
    await click(page.container, "重置");
    expect(input.value).toBe("");
    expect(blocker().disabled).toBe(true);
    await editModel(page.container);
    await click(page.container, "保存模型配置");
    expect(mocks.storage.set).toHaveBeenCalledWith(
      BOOKMARK_SEARCH_MODEL_CONFIG_KEY,
      expect.objectContaining({ modelId: "draft" })
    );
    expect(blocker().disabled).toBe(true);
  } finally {
    await page.cleanup();
  }
});

test("另一页补全配置后仍显示本地草稿，保存失败时仍提醒离开", async () => {
  mocks.storage.get.mockResolvedValue(undefined);
  mocks.storage.set.mockRejectedValueOnce(new Error("写入失败"));
  const page = await renderPage();
  try {
    await editModel(page.container);
    await act(async () => {
      for (const [callbacks] of mocks.storage.watch.mock.calls) {
        callbacks[BOOKMARK_SEARCH_MODEL_CONFIG_KEY]?.({ newValue: config });
      }
    });
    await click(page.container, "保存模型配置");
    expect(page.container.querySelector<HTMLInputElement>("#bookmark-model-id")?.value).toBe("draft");
    expect(blocker().disabled).toBe(false);
    expect(blocker().enableBeforeUnload()).toBe(true);
  } finally {
    await page.cleanup();
  }
});
