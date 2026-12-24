import { parseHTML } from "linkedom";
import { afterEach, assert, beforeEach, describe, expect, it, vi } from "vitest";
import type { ContentScriptContext } from "wxt/utils/content-script-context";
import { storage } from "@/storages";

const startContentScript = async (enabled?: boolean) => {
  vi.spyOn(storage, "get").mockResolvedValue(enabled);
  const watch = vi.spyOn(storage, "watch").mockImplementation(() => {});
  const unwatch = vi.spyOn(storage, "unwatch").mockImplementation(() => {});
  const onInvalidated = vi.fn<(callback: () => void) => void>();
  const { default: script } = await import("@/entrypoints/bilibili-home.content");
  await script.main({ isInvalid: false, onInvalidated } as unknown as ContentScriptContext);
  const callbacks = watch.mock.calls[0]?.[0];
  const onChange = callbacks?.hideBilibiliAdblockBanner;
  const invalidate = onInvalidated.mock.calls[0]?.[0];
  assert(onChange && invalidate);
  return { callbacks, onChange, unwatch, invalidate };
};

describe("B 站首页插件白名单横幅", () => {
  beforeEach(() => {
    const { document } = parseHTML(`<!doctype html><html><head></head><body>
      <div id="app">
        <div class="notice">其他公告</div>
        <div class="bili-feed4"><div class="adblock-tips">卡片内的提示</div></div>
      </div>
    </body></html>`);
    vi.stubGlobal("document", document);
    vi.stubGlobal("defineContentScript", (definition: unknown) => definition);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("默认隐藏后插入的顶部横幅，保留其他公告和卡片提示", async () => {
    await startContentScript();
    const banner = document.createElement("div");
    banner.className = "adblock-tips";
    banner.innerHTML = "<p>建议您将当前页面加入插件白名单</p>";
    document.getElementById("app")?.prepend(banner);

    const rule = document.querySelector("style")?.sheet?.cssRules[0] as CSSStyleRule;
    expect(rule.style.display).toBe("none");
    expect([...document.querySelectorAll(rule.selectorText)]).toEqual([banner]);
  });

  it("尊重已保存的关闭设置，切换时立即更新，脚本失效后恢复原样", async () => {
    const { callbacks, onChange, invalidate, unwatch } = await startContentScript(false);
    expect(storage.get).toHaveBeenCalledWith("hideBilibiliAdblockBanner");
    expect(document.querySelector("style")).toBeNull();

    onChange({ newValue: true });
    expect(document.querySelector("style")).not.toBeNull();
    onChange({ newValue: false });
    expect(document.querySelector("style")).toBeNull();
    onChange({ newValue: undefined });
    expect(document.querySelector("style")).not.toBeNull();

    invalidate();
    expect(unwatch).toHaveBeenCalledWith(callbacks);
    expect(document.querySelector("style")).toBeNull();
  });
});
