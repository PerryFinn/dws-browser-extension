import { act, type ComponentProps, createElement } from "react";
import { expect, test, vi } from "vitest";
import { VersionCheckSettings } from "@/options/components/version-check-settings";
import { renderElement } from "../helpers/react";

const mocks = vi.hoisted(() => ({
  error: vi.fn(),
  storage: { get: vi.fn(), set: vi.fn(), watch: vi.fn(), unwatch: vi.fn() }
}));
vi.mock("react-toastify", () => ({ toast: { error: mocks.error } }));
vi.mock("@/components/catalyst-ui-kit/input", () => ({
  Input: ({ onChange, ...props }: ComponentProps<"input">) => createElement("input", { ...props, onInput: onChange })
}));
vi.mock("@/storages", () => ({
  storage: mocks.storage,
  localStorageInitialValue: {
    versionCheckUrl: { defaultValue: "https://example.com/default" },
    versionCheckTtlMinutes: { defaultValue: 360 }
  }
}));

const renderSettings = async () => {
  mocks.storage.get.mockImplementation(async (key) => (key === "versionCheckUrl" ? "https://example.com/custom" : 45));
  mocks.storage.set.mockImplementation(async (key, newValue) => {
    for (const [watch] of mocks.storage.watch.mock.calls) watch[key]?.({ newValue });
  });
  const page = await renderElement(createElement(VersionCheckSettings));
  const [url, minutes] = page.container.querySelectorAll("input");
  if (!url || !minutes) throw new Error("未找到版本检查输入框");
  return { url, minutes, cleanup: page.cleanup };
};

const edit = async (input: HTMLInputElement, value: string) => {
  await act(async () => {
    input.value = value;
    input.dispatchEvent(new window.Event("input", { bubbles: true }));
  });
};
const blur = async (input: HTMLInputElement) => {
  await act(async () => {
    input.dispatchEvent(new window.Event("focusout", { bubbles: true }));
  });
};

test("分钟清空后可输入 15，失焦前不写入", async () => {
  const { minutes, cleanup } = await renderSettings();
  try {
    await edit(minutes, "");
    expect(minutes.value).toBe("");
    await edit(minutes, "1");
    await edit(minutes, "15");
    expect(mocks.storage.set).not.toHaveBeenCalled();
    await blur(minutes);
    expect(mocks.storage.set).toHaveBeenCalledExactlyOnceWith("versionCheckTtlMinutes", 15);
    expect(minutes.value).toBe("15");
  } finally {
    await cleanup();
  }
});

test("地址逐字输入和输入法选词期间不保存，按回车提交完整地址，清空恢复默认", async () => {
  const { url, cleanup } = await renderSettings();
  try {
    // linkedom 不会自动派发 focusin，先让 React 跟踪该输入框。
    Object.assign(url, { attachEvent: vi.fn(), detachEvent: vi.fn() });
    url.dispatchEvent(new window.Event("focusin", { bubbles: true }));
    url.blur = () => {
      url.dispatchEvent(new window.Event("focusout", { bubbles: true }));
    };
    const enter = async (isComposing: boolean) => {
      await act(async () => {
        url.dispatchEvent(Object.assign(new window.Event("keydown", { bubbles: true }), { key: "Enter", isComposing }));
      });
    };
    await edit(url, "https://example.com/c");
    await edit(url, "https://example.com/check");
    await enter(true);
    expect(mocks.storage.set).not.toHaveBeenCalled();
    await enter(false);
    expect(mocks.storage.set).toHaveBeenCalledExactlyOnceWith("versionCheckUrl", "https://example.com/check");
    await edit(url, "");
    await blur(url);
    expect(url.value).toBe("https://example.com/default");
  } finally {
    await cleanup();
  }
});

test("无效地址或分钟数恢复先前值并提示，不写入无效配置", async () => {
  const { url, minutes, cleanup } = await renderSettings();
  try {
    await edit(url, "https://");
    await blur(url);
    expect(url.value).toBe("https://example.com/custom");
    for (const value of ["", "0", "-1", "0.5"]) {
      await edit(minutes, value);
      await blur(minutes);
      expect(minutes.value).toBe("45");
    }
    expect(mocks.storage.set).not.toHaveBeenCalled();
    expect(mocks.error).toHaveBeenCalledTimes(5);
  } finally {
    await cleanup();
  }
});

test("保存失败时提示并保留输入，再次失焦重试", async () => {
  const { minutes, cleanup } = await renderSettings();
  try {
    mocks.storage.set.mockRejectedValueOnce(new Error("写入失败"));
    await edit(minutes, "30");
    await blur(minutes);
    expect(mocks.error).toHaveBeenCalledTimes(1);
    expect(minutes.value).toBe("30");
    await blur(minutes);
    expect(mocks.storage.set).toHaveBeenCalledTimes(2);
    expect(minutes.value).toBe("30");
  } finally {
    await cleanup();
  }
});
