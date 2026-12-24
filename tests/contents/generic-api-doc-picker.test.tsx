import { act, createElement } from "react";
import { expect, test, vi } from "vitest";
import sessionHandler from "@/background/messages/genericCaptureSession";
import GenericApiDocPicker from "@/contents/generic-api-doc-picker";
import { createEmptyGenericCaptureSession, markGenericCaptureSessionPicking } from "@/generic-api-doc/session";
import type { GenericCaptureSessionCommand } from "@/generic-api-doc/session-command";
import type { GenericPickerMessage, GenericPickerResponse } from "@/generic-api-doc/types";
import { Storage } from "@/lib/extension-storage";
import { deferred, renderElement } from "../helpers/react";

const mocks = vi.hoisted(() => ({ send: vi.fn() }));
vi.mock("@/lib/extension-messaging", () => ({ sendToBackground: mocks.send }));

const renderPicker = async () => {
  let session = markGenericCaptureSessionPicking(createEmptyGenericCaptureSession("picker"));
  vi.spyOn(Storage.prototype, "get").mockImplementation(async () => session);
  vi.spyOn(Storage.prototype, "set").mockImplementation(async (_key, value) => {
    session = value as typeof session;
  });
  mocks.send.mockImplementation(async ({ body }: { body: GenericCaptureSessionCommand }) => {
    let result!: typeof session;
    await sessionHandler(
      { body },
      {
        send: (value) => {
          result = value;
        }
      }
    );
    return result;
  });
  let listener!: (
    message: GenericPickerMessage,
    sender: object,
    respond: (response: GenericPickerResponse) => void
  ) => boolean | undefined;
  const removeListener = vi.fn();
  vi.stubGlobal("chrome", {
    runtime: {
      onMessage: {
        addListener: (value: typeof listener) => {
          listener = value;
        },
        removeListener
      }
    }
  });
  const page = await renderElement(createElement(GenericApiDocPicker));
  Object.defineProperty(window, "location", { configurable: true, value: { href: "https://example.com/api" } });
  const target = { sessionId: session.sessionId, attemptId: session.attemptId, tabId: 1 };
  const start = () => listener({ type: "generic-picker:start", ...target }, {}, vi.fn());
  return { page, listener, removeListener, target, start, getSession: () => session };
};

test.each([false, true])("页面选区通过后台提交，空选区=%s 时回写错误", async (empty) => {
  const { page, listener, removeListener, target, getSession } = await renderPicker();
  window.getSelection = vi.fn().mockReturnValue({ toString: () => (empty ? "" : "GET /users") });
  try {
    const response = deferred<GenericPickerResponse>();
    await act(async () => {
      expect(listener({ type: "generic-picker:read-selection", ...target }, {}, response.resolve)).toBe(true);
      await response.promise;
    });
    expect((await response.promise).success).toBe(!empty);
    const session = getSession();
    expect(session.status).toBe(empty ? "error" : "picked");
    expect(mocks.send).toHaveBeenCalledWith(expect.objectContaining({ name: "genericCaptureSession" }));
    if (!empty) expect(session.capture?.visibleText).toBe("GET /users");
  } finally {
    await page.cleanup();
  }
  expect(removeListener).toHaveBeenCalledWith(listener);
});

const hover = (element: HTMLElement) => {
  element.dispatchEvent(Object.assign(new Event("mousemove", { bubbles: true }), { clientX: 34, clientY: 56 }));
};

test.each([
  { scenario: "直接点击", hoverFirst: false, invalid: false },
  { scenario: "先悬停其他区域", hoverFirst: true, invalid: false },
  { scenario: "悬停后点击空白处", hoverFirst: true, invalid: true }
])("点选只采集实际点击的区域：$scenario", async ({ hoverFirst, invalid }) => {
  const { page, start, getSession } = await renderPicker();
  try {
    const first = document.createElement("section");
    const second = document.createElement("section");
    first.textContent = "GET /alpha";
    second.textContent = "GET /beta";
    document.body.append(first, second);
    start();
    if (hoverFirst) hover(first);
    await act(async () => {
      (invalid ? document.body : second).click();
    });
    const session = getSession();
    if (invalid) {
      expect(session.error).toBe("未找到可提取的文档区域");
      expect(session.capture).toBeNull();
    } else {
      expect(session.status).toBe("picked");
      expect(session.capture?.visibleText).toBe("GET /beta");
    }
  } finally {
    await page.cleanup();
  }
});

test.each(["scroll", "resize"])("点选时 %s 后高亮鼠标下的新区域，重置后停止更新", async (eventType) => {
  const { page, listener, start } = await renderPicker();
  try {
    const first = document.createElement("section");
    const second = document.createElement("section");
    document.body.append(first, second);
    second.getBoundingClientRect = () => ({ ...first.getBoundingClientRect(), top: 40 });
    const hitTest = vi.fn().mockReturnValueOnce(second).mockReturnValue(null);
    document.elementFromPoint = hitTest;
    start();
    hover(first);
    const overlay = document.getElementById("__generic-api-doc-picker-overlay__");
    expect(overlay?.style.top).toBe("0px");
    window.dispatchEvent(new Event(eventType));
    expect(hitTest).toHaveBeenCalledWith(34, 56);
    expect(overlay?.style.top).toBe("40px");
    window.dispatchEvent(new Event(eventType));
    expect(overlay?.style.display).toBe("none");
    listener({ type: "generic-picker:reset" }, {}, vi.fn());
    window.dispatchEvent(new Event(eventType));
    expect(hitTest).toHaveBeenCalledTimes(2);
  } finally {
    await page.cleanup();
  }
});
