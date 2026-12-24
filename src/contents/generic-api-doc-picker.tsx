import { useEffect } from "react";
import { resolveGenericPickerTabId } from "@/generic-api-doc/picker-message";
import { sanitizePickedElement, sanitizeSelectionText } from "@/generic-api-doc/sanitize";
import { sendGenericCaptureSessionCommand } from "@/generic-api-doc/session-command";
import type { GenericPickerMessage, GenericPickerResponse, GenericSanitizedCapture } from "@/generic-api-doc/types";

// popup 关闭后由页面脚本继续采集，通过 background 的串行入口提交 session。

const PICKER_OVERLAY_ID = "__generic-api-doc-picker-overlay__";
const PICKER_NOTICE_ID = "__generic-api-doc-picker-notice__";
const PICKER_SUCCESS_NOTICE = "已采集接口文档片段，请重新打开插件继续提取";

let activePickerCleanup: (() => void) | null = null;
let activeNoticeTimer: number | null = null;

const getPickerOverlay = (): HTMLDivElement => {
  let overlay = document.getElementById(PICKER_OVERLAY_ID) as HTMLDivElement | null;

  if (overlay) {
    return overlay;
  }

  overlay = document.createElement("div");
  overlay.id = PICKER_OVERLAY_ID;
  Object.assign(overlay.style, {
    position: "fixed",
    pointerEvents: "none",
    zIndex: "2147483647",
    border: "2px solid #2563eb",
    background: "rgba(37, 99, 235, 0.12)",
    boxShadow: "0 0 0 1px rgba(37, 99, 235, 0.32)",
    borderRadius: "8px",
    display: "none"
  });
  document.documentElement.append(overlay);

  return overlay;
};

const hidePickerOverlay = () => {
  const overlay = document.getElementById(PICKER_OVERLAY_ID) as HTMLDivElement | null;

  if (!overlay) {
    return;
  }

  overlay.style.display = "none";
};

const showPickerNotice = (message: string) => {
  let notice = document.getElementById(PICKER_NOTICE_ID) as HTMLDivElement | null;

  if (!notice) {
    notice = document.createElement("div");
    notice.id = PICKER_NOTICE_ID;
    Object.assign(notice.style, {
      position: "fixed",
      top: "20px",
      right: "20px",
      zIndex: "2147483647",
      maxWidth: "320px",
      padding: "12px 16px",
      borderRadius: "12px",
      background: "rgba(15, 23, 42, 0.92)",
      color: "#f8fafc",
      fontSize: "14px",
      lineHeight: "20px",
      boxShadow: "0 10px 30px rgba(15, 23, 42, 0.28)"
    });
    document.documentElement.append(notice);
  }

  notice.textContent = message;
  notice.style.display = "block";

  if (activeNoticeTimer) {
    window.clearTimeout(activeNoticeTimer);
  }

  activeNoticeTimer = window.setTimeout(() => {
    notice?.remove();
    activeNoticeTimer = null;
  }, 2400);
};

const updatePickerOverlay = (target: HTMLElement | null) => {
  const overlay = getPickerOverlay();

  if (!target) {
    overlay.style.display = "none";
    return;
  }

  const rect = target.getBoundingClientRect();

  overlay.style.display = "block";
  overlay.style.top = `${rect.top}px`;
  overlay.style.left = `${rect.left}px`;
  overlay.style.width = `${rect.width}px`;
  overlay.style.height = `${rect.height}px`;
};

const resolvePickTarget = (eventTarget: EventTarget | null): HTMLElement | null => {
  if (!(eventTarget instanceof HTMLElement)) {
    return null;
  }

  const overlay = document.getElementById(PICKER_OVERLAY_ID);

  if (overlay?.contains(eventTarget)) {
    return null;
  }

  if (eventTarget === document.body || eventTarget === document.documentElement) {
    return null;
  }

  return eventTarget.closest("*");
};

const cleanupActivePicker = () => {
  if (activePickerCleanup) {
    activePickerCleanup();
    activePickerCleanup = null;
  }

  hidePickerOverlay();
};

const persistPickedSession = async (input: {
  sessionId: string;
  attemptId: string;
  tabId?: number;
  source: { url: string; title: string; mode: "generic-dom" | "generic-selection" };
  capture: GenericSanitizedCapture;
}) => {
  if (typeof input.tabId !== "number") {
    throw new Error("未找到当前标签页信息");
  }

  await sendGenericCaptureSessionCommand({
    type: "picked",
    target: { sessionId: input.sessionId, attemptId: input.attemptId },
    source: {
      tabId: input.tabId,
      url: input.source.url,
      title: input.source.title,
      mode: input.source.mode
    },
    capture: input.capture
  });
};

const persistPickerError = async (sessionId: string, attemptId: string, message: string) => {
  try {
    await sendGenericCaptureSessionCommand({ type: "error", target: { sessionId, attemptId }, message });
  } catch (error) {
    console.warn("[generic-api-doc-picker] failed to persist error", error);
  }
};

const startDomPicker = (handlers: {
  onPicked: (target: HTMLElement) => void | Promise<void>;
  onCancel: (message: string) => void | Promise<void>;
}) => {
  cleanupActivePicker();

  let pointer: { x: number; y: number } | null = null;

  const finish = (task: void | Promise<void>) => {
    cleanup();
    void task;
  };

  const handleMouseMove = (event: MouseEvent) => {
    pointer = { x: event.clientX, y: event.clientY };
    updatePickerOverlay(resolvePickTarget(event.target));
  };

  const handleClick = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();

    const target = resolvePickTarget(event.target);
    if (!target) {
      finish(handlers.onCancel("未找到可提取的文档区域"));
      return;
    }

    finish(handlers.onPicked(target));
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      finish(handlers.onCancel("已取消点选"));
    }
  };

  const handleViewportChange = () => {
    // 页面滚动或重新布局后，鼠标可能没有移动，但指针下的元素已改变。
    if (pointer) updatePickerOverlay(resolvePickTarget(document.elementFromPoint(pointer.x, pointer.y)));
  };

  const cleanup = () => {
    document.removeEventListener("mousemove", handleMouseMove, true);
    document.removeEventListener("click", handleClick, true);
    document.removeEventListener("keydown", handleKeyDown, true);
    window.removeEventListener("scroll", handleViewportChange, true);
    window.removeEventListener("resize", handleViewportChange);
    hidePickerOverlay();
    activePickerCleanup = null;
  };

  activePickerCleanup = cleanup;

  document.addEventListener("mousemove", handleMouseMove, true);
  document.addEventListener("click", handleClick, true);
  document.addEventListener("keydown", handleKeyDown, true);
  window.addEventListener("scroll", handleViewportChange, true);
  window.addEventListener("resize", handleViewportChange);
};

const startSessionBackedPicker = (sessionId: string, attemptId: string, tabId?: number) => {
  startDomPicker({
    async onPicked(target) {
      try {
        // 页面侧完成 sanitize，再交给 background 写入，popup 重新打开时从 session 恢复。
        const result = sanitizePickedElement({
          element: target,
          url: window.location.href,
          title: document.title
        });
        await persistPickedSession({
          sessionId,
          attemptId,
          tabId,
          source: result.source,
          capture: result.capture
        });
        showPickerNotice(PICKER_SUCCESS_NOTICE);
      } catch (error) {
        await persistPickerError(sessionId, attemptId, error instanceof Error ? error.message : String(error));
      }
    },
    async onCancel(message) {
      await persistPickerError(sessionId, attemptId, message);
    }
  });
};

const readSelectionIntoSession = async (
  sessionId: string,
  attemptId: string,
  tabId?: number
): Promise<GenericPickerResponse> => {
  try {
    const result = sanitizeSelectionText({
      text: window.getSelection()?.toString() ?? "",
      url: window.location.href,
      title: document.title
    });
    await persistPickedSession({
      sessionId,
      attemptId,
      tabId,
      source: result.source,
      capture: result.capture
    });
    return { success: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await persistPickerError(sessionId, attemptId, message);
    return { success: false, message };
  }
};

const isGenericPickerMessage = (value: unknown): value is GenericPickerMessage => {
  if (!value || typeof value !== "object") {
    return false;
  }

  const type = (value as { type?: string }).type;

  return type === "generic-picker:start" || type === "generic-picker:read-selection" || type === "generic-picker:reset";
};

function GenericApiDocPicker() {
  useEffect(() => {
    const listener = (
      message: unknown,
      _sender: chrome.runtime.MessageSender,
      sendResponse: (response: GenericPickerResponse) => void
    ) => {
      if (!isGenericPickerMessage(message)) {
        return undefined;
      }

      if (message.type === "generic-picker:reset") {
        cleanupActivePicker();
        sendResponse({ success: true });
        return undefined;
      }

      if (!message.sessionId || !message.attemptId) {
        sendResponse({ success: false, message: "缺少采集会话标识" });
        return undefined;
      }

      const targetTabId = resolveGenericPickerTabId(message);

      if (message.type === "generic-picker:read-selection") {
        // 等待选区写入 session 后再响应，保证 popup 可以安全地紧接着发起模型提取。
        void readSelectionIntoSession(message.sessionId, message.attemptId, targetTabId).then(sendResponse);
        return true;
      }

      sendResponse({ success: true });
      startSessionBackedPicker(message.sessionId, message.attemptId, targetTabId);
      return undefined;
    };

    chrome.runtime.onMessage.addListener(listener);

    return () => {
      chrome.runtime.onMessage.removeListener(listener);
      cleanupActivePicker();
      if (activeNoticeTimer) {
        window.clearTimeout(activeNoticeTimer);
        activeNoticeTimer = null;
      }
      document.getElementById(PICKER_NOTICE_ID)?.remove();
    };
  }, []);

  return null;
}

export default GenericApiDocPicker;
