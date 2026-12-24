import type { StorageCallbackMap } from "@/lib/extension-storage";
import { localStorageInitialValue, storage } from "@/storages";

export default defineContentScript({
  matches: ["https://www.bilibili.com/", "https://www.bilibili.com/?*"],
  runAt: "document_start",
  async main(ctx) {
    const key = "hideBilibiliAdblockBanner";
    const enabled = await storage.get<boolean>(key);
    if (ctx.isInvalid) {
      return;
    }

    const style = document.createElement("style");
    style.textContent = "#app > .adblock-tips { display: none !important; }";
    const setBannerHidden = (hidden: unknown) => {
      if (hidden ?? localStorageInitialValue[key].defaultValue) {
        (document.head ?? document.documentElement).append(style);
      } else {
        style.remove();
      }
    };
    const callbacks: StorageCallbackMap = {
      [key]: ({ newValue }) => setBannerHidden(newValue)
    };
    storage.watch(callbacks);
    ctx.onInvalidated(() => {
      storage.unwatch(callbacks);
      style.remove();
    });
    setBannerHidden(enabled);
  }
});
