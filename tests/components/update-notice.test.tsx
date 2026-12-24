import { act, createElement } from "react";
import { expect, test, vi } from "vitest";
import { UpdateNotice } from "@/components/update-notice";
import { version } from "../../package.json";
import { deferred, renderElement } from "../helpers/react";

const mocks = vi.hoisted(() => ({
  send: vi.fn(),
  storage: { get: vi.fn(), watch: vi.fn(), unwatch: vi.fn() }
}));
vi.mock("@/lib/extension-messaging", () => ({ sendToBackground: mocks.send }));
vi.mock("@/storages", () => ({
  storage: mocks.storage,
  localStorageInitialValue: {
    versionCheckUrl: { defaultValue: "https://example.com/default" },
    versionCheckTtlMinutes: { defaultValue: 360 }
  }
}));

test("等地址和缓存时间都加载后，首次检查只使用保存值", async () => {
  const url = deferred<string>();
  const minutes = deferred<number>();
  mocks.storage.get.mockImplementation(async (key) => {
    if (key === "versionCheckUrl") return url.promise;
    if (key === "versionCheckTtlMinutes") return minutes.promise;
    return null;
  });
  const page = await renderElement(createElement(UpdateNotice));
  try {
    expect(mocks.send).not.toHaveBeenCalled();
    await act(async () => url.resolve("https://example.com/custom"));
    expect(mocks.send).not.toHaveBeenCalled();
    await act(async () => minutes.resolve(45));
    expect(mocks.send).toHaveBeenCalledExactlyOnceWith({
      name: "checkVersion",
      body: { localVersion: version, checkUrl: "https://example.com/custom", ttlMinutes: 45, force: false }
    });
  } finally {
    await page.cleanup();
  }
});

test("旧请求未完成时也检查最新配置，手动重查使用最新值", async () => {
  const first = deferred<void>();
  mocks.storage.get.mockResolvedValue(undefined);
  mocks.send.mockReturnValueOnce(first.promise);
  const page = await renderElement(createElement(UpdateNotice));
  try {
    const checkUrl = "https://example.com/new";
    await act(async () => {
      for (const [watch] of mocks.storage.watch.mock.calls) {
        watch.versionCheckUrl?.({ newValue: checkUrl });
        watch.versionCheckCache?.({
          newValue: { localVersion: version, checkUrl, ttlMinutes: 360, remoteVersion: "100.0.0" }
        });
      }
    });
    expect(mocks.send).toHaveBeenCalledTimes(2);
    expect(mocks.send.mock.lastCall?.[0].body).toMatchObject({ checkUrl, force: false });
    const button = [...page.container.querySelectorAll("button")].find((el) => el.textContent === "重新检查");
    expect(button).toBeDefined();
    await act(async () => button?.click());
    expect(mocks.send.mock.lastCall?.[0].body).toMatchObject({ checkUrl, force: true });
  } finally {
    await act(async () => first.resolve());
    await page.cleanup();
  }
});
