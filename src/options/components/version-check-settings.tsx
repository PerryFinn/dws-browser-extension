import { type KeyboardEvent, useState } from "react";
import { toast } from "react-toastify";
import { Description, Field, Label } from "@/components/catalyst-ui-kit/fieldset";
import { Input } from "@/components/catalyst-ui-kit/input";
import { useStorage } from "@/lib/extension-storage-hook";
import { localStorageInitialValue, storage } from "@/storages";
import { SettingsSection } from "./settings-section";

const defaultUrl = localStorageInitialValue.versionCheckUrl.defaultValue;
const defaultMinutes = localStorageInitialValue.versionCheckTtlMinutes.defaultValue;

const blurOnEnter = (event: KeyboardEvent<HTMLInputElement>) => {
  if (event.key === "Enter" && !event.nativeEvent.isComposing) event.currentTarget.blur();
};

export function VersionCheckSettings() {
  const [url, , urlState] = useStorage({ key: "versionCheckUrl", instance: storage }, defaultUrl);
  const [minutes, , minutesState] = useStorage({ key: "versionCheckTtlMinutes", instance: storage }, defaultMinutes);
  const [urlDraft, setUrlDraft] = useState<string>();
  const [minutesDraft, setMinutesDraft] = useState<string>();

  const saveUrl = async () => {
    if (urlDraft === undefined) return;
    const next = urlDraft.trim() || defaultUrl;
    if (!/^https?:\/\//i.test(next) || !URL.canParse(next)) {
      setUrlDraft(undefined);
      toast.error("请输入完整的 HTTP 或 HTTPS 地址，已恢复原值");
      return;
    }
    try {
      if (next !== url) await storage.set("versionCheckUrl", next);
      setUrlDraft(undefined);
    } catch {
      toast.error("版本检查地址保存失败，请重试");
    }
  };

  const saveMinutes = async () => {
    if (minutesDraft === undefined) return;
    const next = Number(minutesDraft);
    if (!Number.isSafeInteger(next) || next < 1) {
      setMinutesDraft(undefined);
      toast.error("缓存时间应为正整数，已恢复原值");
      return;
    }
    try {
      if (next !== minutes) await storage.set("versionCheckTtlMinutes", next);
      setMinutesDraft(undefined);
    } catch {
      toast.error("缓存时间保存失败，请重试");
    }
  };

  return (
    <SettingsSection title="版本检查" description="按回车或离开输入框时自动保存。" contentClassName="max-w-xl">
      <Field>
        <Label htmlFor="version-check-url">版本检查 URL</Label>
        <Description>用于获取最新版本信息。留空恢复默认地址。</Description>
        <Input
          id="version-check-url"
          name="version-check-url"
          type="url"
          placeholder={defaultUrl}
          disabled={urlState.isLoading}
          value={urlDraft ?? url}
          onChange={(event) => setUrlDraft(event.target.value)}
          onKeyDown={blurOnEnter}
          onBlur={() => void saveUrl()}
        />
      </Field>
      <Field>
        <Label htmlFor="version-check-ttl">检查缓存时间（分钟）</Label>
        <Description>在该时间内不重复请求版本信息</Description>
        <Input
          id="version-check-ttl"
          name="version-check-ttl"
          type="number"
          min={1}
          step={1}
          className="[&_input]:tabular-nums"
          disabled={minutesState.isLoading}
          value={minutesDraft ?? minutes}
          onChange={(event) => setMinutesDraft(event.target.value)}
          onKeyDown={blurOnEnter}
          onBlur={() => void saveMinutes()}
        />
      </Field>
    </SettingsSection>
  );
}
