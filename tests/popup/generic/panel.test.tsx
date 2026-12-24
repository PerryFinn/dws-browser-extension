import { act, createElement } from "react";
import { beforeEach, expect, test, vi } from "vitest";
import sessionHandler from "@/background/messages/genericCaptureSession";
import {
  createEmptyGenericCaptureSession,
  markGenericCaptureSessionPicked,
  markGenericCaptureSessionPicking
} from "@/generic-api-doc/session";
import type { GenericCaptureSessionCommand } from "@/generic-api-doc/session-command";
import { Storage } from "@/lib/extension-storage";
import { GenericPanel, type GenericPanelProps } from "@/popup/generic/panel";
import {
  GENERIC_CAPTURE_SESSION_STORAGE_KEY,
  GENERIC_MODEL_CONFIG_STORAGE_KEY,
  GENERIC_MODEL_CONNECTION_STATUS_KEY
} from "@/storages/generic-api-doc";
import { deferred, renderElement } from "../../helpers/react";

const mocks = vi.hoisted(() => ({
  command: vi.fn(),
  send: vi.fn(),
  storageGet: vi.fn(),
  storageSet: vi.fn(),
  backgroundSend: vi.fn(),
  success: vi.fn(),
  error: vi.fn()
}));
vi.mock("@/lib/extension-messaging", () => ({
  sendToBackground: (message: { name: string; body: unknown }) =>
    message.name === "genericCaptureSession" ? mocks.command(message.body) : mocks.backgroundSend(message)
}));
vi.mock("@/storages", () => ({ storage: { get: mocks.storageGet, set: mocks.storageSet } }));
vi.mock("@/components/update-notice", () => ({ UpdateNotice: () => null }));
vi.mock("react-toastify", () => ({
  ToastContainer: () => null,
  toast: { error: mocks.error, success: mocks.success }
}));
vi.mock("@/lib/extension-storage-hook", () => ({
  useStorage: ({ key }: { key: string }) => [
    key === GENERIC_CAPTURE_SESSION_STORAGE_KEY
      ? session
      : key === GENERIC_MODEL_CONFIG_STORAGE_KEY
        ? { apiType: "openai-compatible", baseUrl: "https://example.com/v1", modelId: "test", apiKey: "test-key" }
        : key === GENERIC_MODEL_CONNECTION_STATUS_KEY
          ? "untested"
          : "生成接口 {{json}}",
    vi.fn(),
    { isLoading: false }
  ]
}));

let session = createEmptyGenericCaptureSession("test-session");
const renderPanel = async (props: Partial<GenericPanelProps> = {}) => {
  const page = await renderElement(
    createElement(GenericPanel, {
      tab: { id: 1, url: "https://example.com/docs" } as chrome.tabs.Tab,
      onRefresh: vi.fn(),
      ...props
    })
  );
  vi.stubGlobal("chrome", { tabs: { sendMessage: mocks.send } });
  return page;
};
const findReadSelection = (container: HTMLElement) => {
  const button = [...container.querySelectorAll("button")].find((element) => element.textContent?.includes("读取选区"));
  if (!button) throw new Error("未找到读取选区按钮");
  return button;
};

beforeEach(() => {
  vi.resetAllMocks();
  session = createEmptyGenericCaptureSession("test-session");
  mocks.command.mockImplementation(async (command: GenericCaptureSessionCommand) => {
    let result!: typeof session;
    await sessionHandler(
      { body: command },
      {
        send: (value) => {
          result = value;
        }
      }
    );
    return result;
  });
  mocks.storageGet.mockImplementation(async () => session);
  mocks.storageSet.mockImplementation(async (_key, next) => {
    session = next;
  });
  vi.spyOn(Storage.prototype, "get").mockImplementation(mocks.storageGet);
  vi.spyOn(Storage.prototype, "set").mockImplementation(mocks.storageSet);
  mocks.send.mockResolvedValue({ success: true });
});

const createPickedSession = () =>
  markGenericCaptureSessionPicked(markGenericCaptureSessionPicking(session), {
    source: { tabId: 1, url: "https://example.com/docs", title: "文档", mode: "generic-selection" },
    capture: {
      visibleText: "GET /users",
      previewText: "GET /users",
      domSummary: null,
      pickedAt: 1,
      charCount: 10,
      truncated: false,
      qualityHints: []
    }
  });

test.each(["chrome://newtab/", "edge://settings/", "about:blank", "file:///docs.html"])(
  "受限页面 %s 禁用采集并引导切换到普通网页",
  async (url) => {
    const page = await renderPanel({ tab: { id: 1, url } as chrome.tabs.Tab });
    try {
      expect(page.container.textContent).toContain("当前页面不支持采集");
      expect(page.container.textContent).toContain("普通网页");
      expect(page.container.textContent).not.toContain("先在网页选中接口文档");
      expect(page.container.textContent).not.toContain("请先点选区域");
      expect(findReadSelection(page.container).disabled).toBe(true);
    } finally {
      await page.cleanup();
    }
  }
);

test("受限页面保留其他标签页的采集预览和清空入口", async () => {
  session = createPickedSession();
  const page = await renderPanel({ tab: { id: 2, url: "chrome://newtab/" } as chrome.tabs.Tab });
  try {
    expect(page.container.textContent).toContain("GET /users");
    expect(page.container.textContent).toContain("取消/清空当前采集");
    expect(page.container.textContent).not.toContain("在当前页重新点选");
  } finally {
    await page.cleanup();
  }
});

test("刷新按钮有可访问名称，加载和读取失败不误报页面受限，切换普通网页后恢复采集", async () => {
  const onRefresh = vi.fn();
  const page = await renderPanel({ tab: null, onRefresh });
  try {
    expect(page.container.textContent).not.toContain("当前页面不支持采集");
    await page.render(createElement(GenericPanel, { tab: null, pageError: "读取标签页失败", onRefresh }));
    expect(page.container.textContent).toContain("读取标签页失败");
    expect(page.container.textContent).not.toContain("当前页面不支持采集");
    await page.render(
      createElement(GenericPanel, { tab: { id: 2, url: "chrome://newtab/" } as chrome.tabs.Tab, onRefresh })
    );
    expect(page.container.textContent).toContain("当前页面不支持采集");
    const refresh = page.container.querySelector<HTMLButtonElement>('button[aria-label="刷新当前标签页"]');
    expect(refresh).not.toBeNull();
    await act(async () => refresh?.click());
    expect(onRefresh).toHaveBeenCalledOnce();
    await page.render(
      createElement(GenericPanel, {
        tab: { id: 1, url: "https://example.com/docs" } as chrome.tabs.Tab,
        onRefresh
      })
    );
    expect(page.container.textContent).not.toContain("当前页面不支持采集");
    expect(findReadSelection(page.container).disabled).toBe(false);
  } finally {
    await page.cleanup();
  }
});

test("等待采集 session 保存时即禁用重复采集", async () => {
  const saving = deferred<void>();
  mocks.storageSet.mockReturnValue(saving.promise);
  const page = await renderPanel();
  try {
    await act(async () => findReadSelection(page.container).click());
    expect(findReadSelection(page.container).disabled).toBe(true);
    expect(mocks.send).not.toHaveBeenCalled();
  } finally {
    await act(async () => saving.resolve());
    await page.cleanup();
  }
});

test.each(["读取选区", "一键提取", "开始点选"])("%s 初始化期间卸载后恢复原会话，再次进入可继续采集", async (label) => {
  session = createPickedSession();
  const previousSession = session;
  const saving = deferred<void>();
  mocks.storageSet.mockImplementationOnce(async (_key, next) => {
    session = next;
    await saving.promise;
  });
  const page = await renderPanel();
  try {
    const button = [...page.container.querySelectorAll("button")].find((element) =>
      element.textContent?.includes(label)
    );
    if (!button) throw new Error(`未找到 ${label} 按钮`);
    await act(async () => button.click());
    expect(session.status).toBe("picking");

    await page.render(null);
    await act(async () => saving.resolve());

    expect(session).toEqual(previousSession);
    expect(mocks.send).toHaveBeenCalledTimes(1);
    expect(mocks.send).toHaveBeenCalledWith(1, { type: "generic-picker:reset" });
    expect(mocks.backgroundSend).not.toHaveBeenCalled();
    expect(mocks.error).not.toHaveBeenCalled();

    await page.render(
      createElement(GenericPanel, {
        tab: { id: 1, url: "https://example.com/docs" } as chrome.tabs.Tab,
        onRefresh: vi.fn()
      })
    );
    expect(findReadSelection(page.container).disabled).toBe(false);
  } finally {
    await act(async () => saving.resolve());
    await page.cleanup();
  }
});

test.each(["清空", "新采集"])("失效采集的收尾不覆盖后续%s会话", async (nextAction) => {
  const saving = deferred<void>();
  mocks.storageSet.mockImplementationOnce(async (_key, next) => {
    session = next;
    await saving.promise;
  });
  const page = await renderPanel();
  try {
    await act(async () => findReadSelection(page.container).click());
    await page.render(null);
    let nextSession = session;
    await act(async () => {
      const clearing = mocks.command({ type: "reset" });
      saving.resolve();
      nextSession = await clearing;
      if (nextAction === "新采集") nextSession = await mocks.command({ type: "start", previousSession: nextSession });
    });

    expect(session).toEqual(nextSession);
    expect(mocks.storageSet).toHaveBeenCalledTimes(nextAction === "新采集" ? 3 : 2);
    expect(mocks.send).toHaveBeenCalledTimes(1);
    expect(mocks.send).toHaveBeenCalledWith(1, { type: "generic-picker:reset" });
  } finally {
    await act(async () => saving.resolve());
    await page.cleanup();
  }
});

test("清空提取后可以立即重新采集，旧错误不会重新出现", async () => {
  session = createPickedSession();
  const extracting = deferred<unknown>();
  const capturing = deferred<void>();
  mocks.backgroundSend.mockReturnValue(extracting.promise);
  const page = await renderPanel();
  const clickButton = async (text: string) => {
    const button = [...page.container.querySelectorAll("button")].find((element) =>
      element.textContent?.includes(text)
    );
    if (!button) throw new Error(`未找到 ${text} 按钮`);
    await act(async () => button.click());
  };
  try {
    await clickButton("提取并生成");
    await clickButton("取消/清空当前采集");
    expect(findReadSelection(page.container).disabled).toBe(false);
    mocks.storageSet.mockReturnValueOnce(capturing.promise);
    await clickButton("读取选区");
    await act(async () => extracting.resolve({ success: false, message: "旧请求失败" }));
    expect(findReadSelection(page.container).disabled).toBe(true);
    expect(page.container.textContent).not.toContain("旧请求失败");
    expect(mocks.error).not.toHaveBeenCalled();
  } finally {
    await act(async () => extracting.resolve({ success: false, message: "旧请求失败" }));
    await act(async () => capturing.resolve());
    await page.cleanup();
  }
});

test.each(["读取选区", "一键提取", "开始点选"])("%s 保存 session 失败时显示错误并恢复操作", async (label) => {
  mocks.storageSet.mockRejectedValueOnce(new Error("存储写入失败"));
  const page = await renderPanel();
  try {
    const button = [...page.container.querySelectorAll("button")].find((element) =>
      element.textContent?.includes(label)
    );
    await act(async () => button?.click());
    expect(page.container.textContent).toContain("存储写入失败");
    expect(findReadSelection(page.container).disabled).toBe(false);
    expect(mocks.send).not.toHaveBeenCalled();
    expect(session.status).toBe("idle");
  } finally {
    await page.cleanup();
  }
});

test.each(["JSON", "Prompt"])("通用提取复制 %s 被拒绝时提示重试，写入完成后才提示成功", async (kind) => {
  session = {
    ...createPickedSession(),
    status: "done",
    result: {
      source: { url: "https://example.com/docs", title: "文档", mode: "generic-selection" },
      endpoint: { name: "用户列表", method: "GET", path: "/users" },
      request: { pathParams: [], queryParams: [], headers: [], body: null },
      response: { successBody: null },
      uncertainties: []
    }
  };
  const json = JSON.stringify(session.result, null, 2);
  const page = await renderPanel();
  try {
    const copy = [...page.container.querySelectorAll("button")].find((item) => item.textContent === `复制 ${kind}`);
    if (!copy) throw new Error(`未找到复制 ${kind} 按钮`);
    const retry = deferred<void>();
    const writeText = vi
      .fn()
      .mockRejectedValueOnce(new DOMException("Denied", "NotAllowedError"))
      .mockReturnValueOnce(retry.promise);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    await act(async () => copy.click());
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith("复制失败，请重试");
    expect(copy.disabled).toBe(false);
    await act(async () => copy.click());
    expect(writeText).toHaveBeenNthCalledWith(2, kind === "JSON" ? json : `生成接口 ${json}`);
    expect(mocks.success).not.toHaveBeenCalled();
    await act(async () => retry.resolve());
    expect(mocks.success).toHaveBeenCalledExactlyOnceWith(`已复制 Generic ${kind}`);
  } finally {
    await page.cleanup();
  }
});
