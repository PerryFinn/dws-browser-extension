import { fetchWithTimeout, parseRemoteVersionInfo } from "@/background/version-check";
import type { VersionCheckCache } from "@/components/update-notice-types";
import type { ExtensionMessaging } from "@/lib/extension-messaging";
import { storage } from "@/storages";

/**
 * 版本检查消息处理器
 *
 * 集中管理版本检查逻辑：
 * - 多个 UI 实例共享同一配置的检查
 * - 统一缓存与重试策略
 * - 失败时使用短 TTL（5 分钟）而非默认 6 小时
 */

export type CheckVersionReqBody = {
  localVersion: string;
  checkUrl: string;
  ttlMinutes: number;
  force?: boolean;
};

export type CheckVersionResBody = {
  isSuccess: boolean;
  error?: string;
  cached?: boolean;
};

const CACHE_KEY = "versionCheckCache";
// 失败后 5 分钟内不重复请求，避免频繁重试
const ERROR_RETRY_TTL_MS = 5 * 60 * 1000;

const matchesSettings = (
  current: Pick<VersionCheckCache, "localVersion" | "checkUrl" | "ttlMinutes">,
  next: CheckVersionReqBody
) =>
  current.localVersion === next.localVersion &&
  current.checkUrl === next.checkUrl &&
  current.ttlMinutes === next.ttlMinutes;

const isCacheValid = (cache: VersionCheckCache | null | undefined, ctx: CheckVersionReqBody, now: number) => {
  if (!cache?.checkedAt || !matchesSettings(cache, ctx)) return false;
  // 失败时使用短 TTL，成功时使用配置 TTL
  const ttl = cache.error ? ERROR_RETRY_TTL_MS : ctx.ttlMinutes * 60 * 1000;
  return now - cache.checkedAt < ttl;
};

const writeCache = (ctx: CheckVersionReqBody, now: number, patch: Partial<VersionCheckCache>) => {
  // 缓存只有一个位置，旧配置的延迟响应不能覆盖新结果。
  if (pendingCheck?.request !== ctx) return;
  const next: VersionCheckCache = {
    checkedAt: now,
    localVersion: ctx.localVersion,
    checkUrl: ctx.checkUrl,
    ttlMinutes: ctx.ttlMinutes,
    ...patch
  };
  return storage.set(CACHE_KEY, next);
};

let pendingCheck: { request: CheckVersionReqBody; promise: Promise<CheckVersionResBody> } | null = null;

const doCheck = async (req: CheckVersionReqBody): Promise<CheckVersionResBody> => {
  const now = Date.now();
  const cache = (await storage.get(CACHE_KEY)) as VersionCheckCache | null | undefined;

  if (!req.force && isCacheValid(cache, req, now)) {
    return { isSuccess: true, cached: true };
  }

  let response: Response;
  try {
    response = await fetchWithTimeout(req.checkUrl);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await writeCache(req, now, { error: message });
    return { isSuccess: false, error: message };
  }

  if (!response.ok) {
    const message = `HTTP ${response.status} ${response.statusText}`;
    await writeCache(req, now, { error: message });
    return { isSuccess: false, error: message };
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch (error) {
    const message = error instanceof Error ? error.message : "响应不是合法 JSON";
    await writeCache(req, now, { error: message });
    return { isSuccess: false, error: message };
  }

  const info = parseRemoteVersionInfo(data);
  if (!info) {
    const message = "版本信息格式不正确";
    await writeCache(req, now, { error: message });
    return { isSuccess: false, error: message };
  }

  await writeCache(req, now, {
    remoteVersion: info.version,
    downloadUrl: info.downloadUrl,
    message: info.message
  });
  return { isSuccess: true };
};

const handler: ExtensionMessaging.MessageHandler<CheckVersionReqBody, CheckVersionResBody> = async (req, res) => {
  const body = req.body;
  if (!body?.localVersion || !body?.checkUrl) {
    res.send({ isSuccess: false, error: "缺少必要参数" });
    return;
  }

  if (pendingCheck && matchesSettings(pendingCheck.request, body)) {
    res.send(await pendingCheck.promise);
    return;
  }

  const request = { ...body };
  const promise = doCheck(request).finally(() => {
    if (pendingCheck?.request === request) pendingCheck = null;
  });
  pendingCheck = { request, promise };
  res.send(await promise);
};

export default handler;
