import {
  Clipboard,
  ClipboardCheck,
  ExternalLink,
  FileSearch,
  MousePointer2,
  RefreshCcw,
  Settings2,
  Sparkles,
  Zap
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ToastContainer, toast } from "react-toastify";
import type {
  GenericExtractApiDocReqBody,
  GenericExtractApiDocResBody
} from "@/background/messages/genericExtractApiDoc";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { UpdateNotice } from "@/components/update-notice";
import { bindGenericPickerSession } from "@/generic-api-doc/picker-message";
import { buildGenericPrompt, resolveGenericPromptTemplateForCopy } from "@/generic-api-doc/prompt";
import type { GenericCaptureSession } from "@/generic-api-doc/session";
import { sendGenericCaptureSessionCommand } from "@/generic-api-doc/session-command";
import { deriveGenericPanelState } from "@/generic-api-doc/session-view";
import type { GenericModelConfig, GenericPickerMessage, GenericPickerResponse } from "@/generic-api-doc/types";
import { sendToBackground } from "@/lib/extension-messaging";
import { useStorage } from "@/lib/extension-storage-hook";
import { openGenericApiSettingsTab } from "@/popup/generic/open-options";
import { isQuickExtractShortcut, resolveQuickExtractSession } from "@/popup/generic/quick-extract";
import { storage } from "@/storages";
import {
  GENERIC_CAPTURE_SESSION_STORAGE_KEY,
  GENERIC_MODEL_CONFIG_STORAGE_KEY,
  GENERIC_MODEL_CONNECTION_STATUS_KEY,
  GENERIC_PROMPT_TEMPLATE_STORAGE_KEY,
  type GenericModelConnectionStatus,
  genericApiDocCaptureSessionStorageDefaultValue,
  genericApiDocModelConfigDefaultValue,
  genericApiDocStorageDefaultValues,
  isGenericModelConfigComplete
} from "@/storages/generic-api-doc";

const isUnsupportedTabUrl = (url: string | undefined): boolean => {
  if (!url) {
    return true;
  }

  return /^(chrome|edge|about|file):/i.test(url);
};

const resolveTabMessageError = (tabUrl: string | undefined, error: unknown): string => {
  if (isUnsupportedTabUrl(tabUrl)) {
    return "当前页面不支持注入通用提取脚本，请切到普通网页后重试";
  }

  const message = error instanceof Error ? error.message : String(error);

  if (message.includes("Receiving end does not exist")) {
    return "当前页面尚未建立采集桥接，请刷新页面后重试";
  }

  return message;
};

const buildModelConfig = ({
  providerType,
  baseUrl,
  modelId,
  apiKey
}: {
  providerType: GenericModelConfig["apiType"];
  baseUrl: string;
  modelId: string;
  apiKey: string;
}): GenericModelConfig => ({
  apiType: providerType,
  baseUrl,
  modelId,
  apiKey
});

export interface GenericPanelProps {
  tab: chrome.tabs.Tab | null;
  pageError?: string | null;
  isSwqaPage?: boolean;
  onRefresh: () => Promise<void> | void;
  onUseSwqa?: () => void;
}

export function GenericPanel({ tab, pageError, isSwqaPage, onRefresh, onUseSwqa }: GenericPanelProps) {
  const [savedModelConfig, , savedModelConfigState] = useStorage<GenericModelConfig>(
    { key: GENERIC_MODEL_CONFIG_STORAGE_KEY, instance: storage },
    genericApiDocModelConfigDefaultValue
  );
  const [connectionStatus] = useStorage<GenericModelConnectionStatus>(
    { key: GENERIC_MODEL_CONNECTION_STATUS_KEY, instance: storage },
    "untested" as GenericModelConnectionStatus
  );
  const [storedPromptTemplate, , storedPromptTemplateState] = useStorage<string>(
    { key: GENERIC_PROMPT_TEMPLATE_STORAGE_KEY, instance: storage },
    genericApiDocStorageDefaultValues[GENERIC_PROMPT_TEMPLATE_STORAGE_KEY]
  );
  const [session] = useStorage<GenericCaptureSession>(
    { key: GENERIC_CAPTURE_SESSION_STORAGE_KEY, instance: storage },
    genericApiDocCaptureSessionStorageDefaultValue
  );
  const [transientError, setTransientError] = useState<string | null>(pageError ?? null);
  const [operation, setOperation] = useState<"idle" | "capturing" | "extracting">("idle");
  const isCapturing = operation === "capturing";
  const isExtracting = operation === "extracting";
  const operationIdRef = useRef(0);
  const shouldResetPickerOnUnmountRef = useRef(true);
  const quickExtractButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setTransientError(pageError ?? null);
  }, [pageError]);

  useEffect(() => {
    setOperation("idle");
    return () => {
      operationIdRef.current += 1;
      if (tab?.id && shouldResetPickerOnUnmountRef.current) {
        void chrome.tabs
          .sendMessage(tab.id, { type: "generic-picker:reset" } satisfies GenericPickerMessage)
          .catch(() => {});
      }
    };
  }, [tab?.id]);

  const isModelConfigHydrated = !savedModelConfigState.isLoading;
  const isPromptTemplateHydrated = !storedPromptTemplateState.isLoading;
  const modelConfig = useMemo(
    () =>
      buildModelConfig({
        providerType: savedModelConfig.apiType,
        baseUrl: savedModelConfig.baseUrl,
        modelId: savedModelConfig.modelId,
        apiKey: savedModelConfig.apiKey
      }),
    [savedModelConfig]
  );

  const isConfigComplete = isGenericModelConfigComplete(modelConfig);
  const isRestrictedPage = !!tab?.url && isUnsupportedTabUrl(tab.url);
  const isPageSupported = !!tab?.id && !!tab.url && !isRestrictedPage;
  const promptTemplateForCopy = resolveGenericPromptTemplateForCopy(storedPromptTemplate);
  const viewState = deriveGenericPanelState({
    session,
    tab,
    isConfigHydrated: isModelConfigHydrated,
    isConfigComplete,
    isCapturing,
    isExtracting,
    isPageSupported
  });
  const result = session.result;
  const errorMessage = transientError ?? session.error;

  const promptText = useMemo(() => {
    if (!isPromptTemplateHydrated || !result) {
      return "";
    }

    return buildGenericPrompt({
      template: promptTemplateForCopy,
      extractionResult: result,
      url: result.source.url
    });
  }, [isPromptTemplateHydrated, promptTemplateForCopy, result]);

  const resultJsonText = useMemo(() => {
    if (!result) {
      return "";
    }

    return JSON.stringify(result, null, 2);
  }, [result]);

  const sendPickerMessage = async (message: GenericPickerMessage): Promise<GenericPickerResponse> => {
    if (!tab?.id) {
      return { success: false, message: "未找到当前标签页" };
    }

    try {
      const response = (await chrome.tabs.sendMessage(tab.id, message)) as GenericPickerResponse | undefined;

      if (!response) {
        return { success: false, message: "页面未返回采集结果" };
      }

      return response;
    } catch (error) {
      return {
        success: false,
        message: resolveTabMessageError(tab.url, error)
      };
    }
  };

  const ensureReadyToCapture = (): boolean => {
    if (!isPageSupported) {
      const message = resolveTabMessageError(tab?.url, pageError ?? "当前页面不支持通用提取");
      setTransientError(message);
      toast.error(message);
      return false;
    }

    return true;
  };

  const beginOperation = (next: "capturing" | "extracting") => {
    const id = ++operationIdRef.current;
    setOperation(next);
    setTransientError(null);
    return id;
  };

  const finishOperation = (id: number) => {
    if (id === operationIdRef.current) setOperation("idle");
  };

  const captureSession = async (message: GenericPickerMessage, operationId: number) => {
    const previousSession = session;
    // background 完成 picking 写入后，再把本次 attempt 交给页面脚本接管。
    const pickingSession = await sendGenericCaptureSessionCommand({ type: "start", previousSession });
    const target = { sessionId: pickingSession.sessionId, attemptId: pickingSession.attemptId };
    try {
      if (operationId !== operationIdRef.current) {
        await sendGenericCaptureSessionCommand({ type: "restore", target, previousSession });
        return null;
      }
      const response = await sendPickerMessage(
        bindGenericPickerSession(message, pickingSession.sessionId, pickingSession.attemptId, tab?.id)
      );
      if (operationId !== operationIdRef.current) return null;
      if (!response.success) throw new Error(response.message);
      return pickingSession;
    } catch (error) {
      if (operationId !== operationIdRef.current) return null;
      await sendGenericCaptureSessionCommand({ type: "restore", target, previousSession }).catch(() => {});
      throw error;
    }
  };

  const reportError = (error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    setTransientError(message);
    toast.error(message);
  };

  const handleCapture = async (message: GenericPickerMessage) => {
    if (!ensureReadyToCapture()) return;
    const id = beginOperation("capturing");
    try {
      if (!(await captureSession(message, id))) return;
      if (message.type === "generic-picker:start") {
        // 点选模式下 popup 一定会因为回到页面而关闭，这里显式避免卸载时把刚启动的 picker 重置掉。
        shouldResetPickerOnUnmountRef.current = false;
        window.close();
      }
    } catch (error) {
      if (id === operationIdRef.current) reportError(error);
    } finally {
      finishOperation(id);
    }
  };

  const extractSession = async (sessionToExtract: GenericCaptureSession, successMessage: string) => {
    const id = beginOperation("extracting");

    try {
      const response = await sendToBackground<GenericExtractApiDocReqBody, GenericExtractApiDocResBody>({
        name: "genericExtractApiDoc" as never,
        body: {
          sessionId: sessionToExtract.sessionId,
          attemptId: sessionToExtract.attemptId,
          config: modelConfig
        }
      });
      if (id !== operationIdRef.current) return false;

      if (!response.success) {
        setTransientError(response.message);
        toast.error(response.message);
        return false;
      }

      toast.success(successMessage);
      return true;
    } catch (err) {
      if (id === operationIdRef.current) reportError(err);
      return false;
    } finally {
      finishOperation(id);
    }
  };

  const handleExtract = async () => {
    if (!session.capture || !session.source || viewState.isTabMismatch) {
      const message = "请先点选区域或读取当前选中文本";
      setTransientError(message);
      toast.error(message);
      return;
    }

    if (!isConfigComplete) {
      const message = "通用提取模型配置未完成，请先到设置页填写";
      setTransientError(message);
      toast.error(message);
      return;
    }

    await extractSession(session, "通用提取完成");
  };

  const handleQuickExtract = async () => {
    if (!ensureReadyToCapture()) {
      return;
    }

    if (!isModelConfigHydrated || !isConfigComplete) {
      const message = "通用提取模型配置未完成，请先到设置页填写";
      setTransientError(message);
      toast.error(message);
      return;
    }

    const id = beginOperation("capturing");

    try {
      const pickingSession = await captureSession({ type: "generic-picker:read-selection" }, id);
      if (!pickingSession) return;
      const capturedSession = await storage.get<GenericCaptureSession>(GENERIC_CAPTURE_SESSION_STORAGE_KEY);
      if (id !== operationIdRef.current) return;
      const resolution = resolveQuickExtractSession(capturedSession, pickingSession, tab ?? {});
      if (!resolution.success) throw new Error(resolution.message);
      await extractSession(resolution.session, "选区已提取，可以复制了");
    } catch (error) {
      if (id === operationIdRef.current) reportError(error);
    } finally {
      finishOperation(id);
    }
  };

  const handleClearSession = async () => {
    // 清空同时作废当前窗口的回调，旧请求不能关闭新操作的 loading 或重新显示旧错误。
    const id = ++operationIdRef.current;
    shouldResetPickerOnUnmountRef.current = true;
    setTransientError(null);
    try {
      await sendGenericCaptureSessionCommand({ type: "reset" });
      if (id === operationIdRef.current && tab?.id) {
        await chrome.tabs
          .sendMessage(tab.id, { type: "generic-picker:reset" } satisfies GenericPickerMessage)
          .catch(() => {});
      }
    } catch (error) {
      if (id === operationIdRef.current) reportError(error);
    } finally {
      finishOperation(id);
    }
  };

  const handleCopyJson = async () => {
    if (!resultJsonText) {
      return;
    }

    await navigator.clipboard.writeText(resultJsonText);
    toast.success("已复制 Generic JSON");
  };

  const handleCopyPrompt = async () => {
    if (!promptText) {
      return;
    }

    await navigator.clipboard.writeText(promptText);
    toast.success("已复制 Generic Prompt");
  };

  const handleOpenOptions = () => {
    void openGenericApiSettingsTab({
      runtimeGetURL: (path) => chrome.runtime.getURL(path),
      createTab: (createProperties) => chrome.tabs.create(createProperties)
    });
  };

  const disableQuickExtract = viewState.disableCaptureActions || !isModelConfigHydrated || !isConfigComplete;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!disableQuickExtract && isQuickExtractShortcut(event)) {
        event.preventDefault();
        quickExtractButtonRef.current?.click();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [disableQuickExtract]);

  return (
    <TooltipProvider delayDuration={200}>
      <div className="w-[520px] p-4 space-y-4">
        <UpdateNotice />

        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-sky-500" />
              通用 API 文档提取
            </h1>
            <p className="text-xs text-gray-500">从网页中提取单个接口的文档。</p>
          </div>
          <div className="flex items-center gap-1">
            {isSwqaPage && onUseSwqa ? (
              <Button variant="ghost" size="sm" onClick={onUseSwqa}>
                <ExternalLink className="h-4 w-4 mr-1" />
                改回 SWQA
              </Button>
            ) : null}
            <Button variant="ghost" size="sm" onClick={handleOpenOptions}>
              <Settings2 className="h-4 w-4 mr-1" />
              设置
            </Button>
            <Button
              variant="ghost"
              size="sm"
              aria-label="刷新当前标签页"
              title="刷新当前标签页"
              onClick={() => void onRefresh()}
            >
              <RefreshCcw className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="rounded-md border p-3 text-sm space-y-2">
          <div className="font-semibold">{tab?.title || "当前页面"}</div>
          <div className="break-all text-gray-600">{tab?.url || "未读取到当前页面 URL"}</div>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                className="flex items-center gap-1.5 text-xs cursor-pointer hover:opacity-80"
                onClick={handleOpenOptions}
              >
                <span
                  className={`inline-block h-2 w-2 shrink-0 rounded-full ${
                    !isModelConfigHydrated || !isConfigComplete
                      ? "bg-gray-300"
                      : connectionStatus === "success"
                        ? "bg-green-500"
                        : connectionStatus === "failed"
                          ? "bg-red-500"
                          : "bg-gray-300"
                  }`}
                />
                <span className="text-gray-500">模型服务</span>
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              <p>
                {!isModelConfigHydrated
                  ? "加载中..."
                  : !isConfigComplete
                    ? "未配置，点击前往设置"
                    : connectionStatus === "success"
                      ? "连接正常"
                      : connectionStatus === "failed"
                        ? "连接失败，点击前往设置"
                        : "待测试，点击前往设置"}
              </p>
            </TooltipContent>
          </Tooltip>
        </div>

        {viewState.isTabMismatch ? (
          <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800 space-y-2">
            <div>
              {isRestrictedPage
                ? "当前采集内容来自其他标签页，请返回原标签页提取。"
                : "当前采集内容来自其他标签页，不能直接提取。请清空后重新采集，或直接在当前页重新点选。"}
            </div>
          </div>
        ) : null}

        <div className="relative overflow-hidden rounded-xl border border-sky-200 bg-sky-50/80 p-3 shadow-xs">
          <div
            aria-hidden="true"
            className="absolute -top-10 -right-8 h-24 w-24 rounded-full bg-cyan-200/50 blur-2xl"
          />
          <div className="relative flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-sky-600 shadow-sm ring-1 ring-sky-100">
              <Zap className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-slate-900">
                {isRestrictedPage ? "当前页面不支持采集" : "选中，一步成稿"}
              </div>
              <div className="text-xs text-slate-600">
                {isRestrictedPage ? "请切换到普通网页，再打开扩展。" : "先在网页选中接口文档，再一键完成读取与提取。"}
              </div>
            </div>
            <Button
              ref={quickExtractButtonRef}
              disabled={disableQuickExtract}
              loading={isCapturing || isExtracting}
              onClick={() => void handleQuickExtract()}
              className="shrink-0 bg-sky-600 text-white shadow-sm hover:bg-sky-700"
            >
              一键提取
              <kbd className="ml-2 rounded border border-white/25 bg-white/15 px-1.5 py-0.5 text-[10px] leading-none font-medium">
                ⌘↵
              </kbd>
            </Button>
          </div>
        </div>

        <div className="flex items-center gap-3 text-[11px] text-gray-400">
          <span className="h-px flex-1 bg-gray-200" />
          或分步操作
          <span className="h-px flex-1 bg-gray-200" />
        </div>

        <div className="grid grid-cols-3 gap-2">
          <Button
            variant="default"
            disabled={viewState.disableCaptureActions}
            loading={isCapturing}
            onClick={() => void handleCapture({ type: "generic-picker:start" })}
          >
            <MousePointer2 className="h-4 w-4 mr-1" />
            开始点选
          </Button>
          <Button
            variant="default"
            disabled={viewState.disableCaptureActions}
            loading={isCapturing}
            onClick={() => void handleCapture({ type: "generic-picker:read-selection" })}
          >
            <FileSearch className="h-4 w-4 mr-1" />
            读取选区
          </Button>
          <Button
            variant="default"
            disabled={viewState.disableExtract}
            loading={isExtracting}
            onClick={() => void handleExtract()}
          >
            提取并生成
          </Button>
        </div>

        {viewState.canClearSession ? (
          <div className="flex justify-end">
            <Button variant="outline" size="sm" onClick={() => void handleClearSession()}>
              取消/清空当前采集
            </Button>
          </div>
        ) : null}

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label>采集预览</Label>
            {session.source ? (
              <span className="text-xs text-gray-500">
                {session.source.mode === "generic-dom" ? "DOM 点选" : "文本选区"}
              </span>
            ) : null}
          </div>
          <div className="min-h-24 rounded-md border bg-gray-50 p-2 text-xs text-gray-700 whitespace-pre-wrap">
            {isRestrictedPage && !session.capture ? "暂无采集内容" : viewState.previewText}
          </div>
        </div>

        {viewState.captureDiagnostics ? (
          <div className="rounded-md border bg-gray-50 p-3 text-xs text-gray-700 space-y-1">
            <div>采集来源：{viewState.captureDiagnostics.sourceModeLabel}</div>
            <div>结构摘要：{viewState.captureDiagnostics.hasDomSummary ? "已生成" : "缺失"}</div>
            <div>正文长度：{viewState.captureDiagnostics.charCount} 字</div>
            <div>已截断：{viewState.captureDiagnostics.truncated ? "是" : "否"}</div>
            <div>不确定项：{viewState.captureDiagnostics.uncertaintyCount} 个</div>
            {viewState.captureDiagnostics.shouldRepick ? (
              <div className="text-amber-700">当前采集证据偏弱，建议重新点选更聚焦的接口文档区域。</div>
            ) : null}
          </div>
        ) : null}

        <div className="space-y-2">
          <div className="flex items-center justify-start gap-2">
            <Label>Prompt 预览</Label>
            <Button
              variant="default"
              size="sm"
              disabled={!isPromptTemplateHydrated || !promptText || isExtracting}
              onClick={() => void handleCopyPrompt()}
            >
              <ClipboardCheck className="h-4 w-4 mr-1" />
              复制 Prompt
            </Button>
          </div>
          <div className="h-36 overflow-auto rounded-md border bg-gray-50 p-2 text-xs font-mono whitespace-pre-wrap">
            {!isPromptTemplateHydrated
              ? "正在加载已保存 Prompt 模板..."
              : promptText || "提取完成后会在这里显示最终 Prompt"}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-start gap-2">
            <Label>统一 JSON</Label>
            <Button
              variant="default"
              size="sm"
              disabled={!resultJsonText || isExtracting}
              onClick={() => void handleCopyJson()}
            >
              <Clipboard className="h-4 w-4 mr-1" />
              复制 JSON
            </Button>
          </div>
          <div className="h-40 overflow-auto rounded-md border bg-gray-50 p-2 text-xs font-mono whitespace-pre-wrap">
            {resultJsonText || "提取完成后会在这里显示结构化 JSON"}
          </div>
        </div>

        <div className="space-y-2">
          <Label>不确定项</Label>
          <div className="rounded-md border bg-gray-50 p-2 text-xs text-gray-700 space-y-2">
            {result?.uncertainties.length ? (
              result.uncertainties.map((item) => (
                <div key={`${item.field}:${item.reason}`} className="rounded bg-white p-2 border">
                  <div className="font-semibold">{item.field}</div>
                  <div className="text-gray-600">{item.reason}</div>
                </div>
              ))
            ) : (
              <span className="text-gray-400">暂无不确定项</span>
            )}
          </div>
        </div>

        {errorMessage ? (
          <div className="rounded-md border border-red-300 bg-red-50 p-2 text-sm text-red-700">{errorMessage}</div>
        ) : null}

        <ToastContainer autoClose={1500} />
      </div>
    </TooltipProvider>
  );
}
