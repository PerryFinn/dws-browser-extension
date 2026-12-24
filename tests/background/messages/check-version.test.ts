import { expect, test, vi } from "vitest";
import handler from "@/background/messages/checkVersion";
import { fetchWithTimeout, parseRemoteVersionInfo } from "@/background/version-check";
import { storage } from "@/storages";
import { deferred } from "../../helpers/react";

test("版本检查会拒绝非法语义化版本号", () => {
  expect(parseRemoteVersionInfo({ version: "latest" })).toBe(null);
  expect(parseRemoteVersionInfo({ version: "1.2" })).toBe(null);
});
test("版本检查会规范化合法版本号并保留可选字段", () => {
  expect(
    parseRemoteVersionInfo({
      version: " v1.2.3 ",
      downloadUrl: "https://example.com/download",
      message: "更新说明"
    })
  ).toEqual({
    version: "1.2.3",
    downloadUrl: "https://example.com/download",
    message: "更新说明"
  });
});
test("版本检查请求超时后会中止 fetch", async () => {
  await expect(
    fetchWithTimeout("https://example.com/extension/info", {
      timeoutMs: 1,
      fetchImpl: (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("aborted by signal")));
        })
    })
  ).rejects.toThrow(/超时/);
});

test("相同配置共享请求，切换地址或缓存时长后只让最新请求写缓存", async () => {
  const first = deferred<Response>();
  const second = deferred<Response>();
  const fetch = vi
    .spyOn(globalThis, "fetch")
    .mockReturnValueOnce(first.promise)
    .mockReturnValueOnce(second.promise)
    .mockResolvedValue(Response.json({ version: "3.0.0" }));
  vi.spyOn(storage, "get").mockResolvedValue(undefined);
  const write = vi.spyOn(storage, "set").mockResolvedValue();
  const config = { localVersion: "1.0.0", checkUrl: "https://example.com/v1", ttlMinutes: 45 };
  const updated = { ...config, checkUrl: "https://example.com/v2" };
  const latest = { ...updated, ttlMinutes: 15 };
  const send = vi.fn();
  const requests = [config, { ...config }, updated, latest].map((body) => handler({ body }, { send }));
  try {
    await Promise.resolve();
    expect(fetch).toHaveBeenCalledTimes(3);
    await requests[3];
  } finally {
    second.resolve(Response.json({ version: "2.0.0" }));
    first.reject(new Error("已断开连接"));
  }
  await Promise.all(requests);
  expect(send).toHaveBeenCalledTimes(4);
  expect(write).toHaveBeenCalledExactlyOnceWith(
    "versionCheckCache",
    expect.objectContaining({ ...latest, remoteVersion: "3.0.0" })
  );
});

test("同配置命中缓存时跳过请求，手动重查仍会请求网络", async () => {
  const config = { localVersion: "1.0.0", checkUrl: "https://example.com/check", ttlMinutes: 45 };
  vi.spyOn(storage, "get").mockResolvedValue({ ...config, checkedAt: Date.now(), remoteVersion: "1.0.1" });
  vi.spyOn(storage, "set").mockResolvedValue();
  const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ version: "1.0.2" }));
  const send = vi.fn();
  await handler({ body: config }, { send });
  expect(send).toHaveBeenCalledWith({ isSuccess: true, cached: true });
  expect(fetch).not.toHaveBeenCalled();
  await handler({ body: { ...config, force: true } }, { send });
  expect(fetch).toHaveBeenCalledTimes(1);
});
