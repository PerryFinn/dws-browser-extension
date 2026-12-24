import { act, type ComponentProps } from "react";
import { beforeEach, expect, onTestFinished, test, vi } from "vitest";
import { GenericApiDocSettings } from "@/options/components/generic-api-doc-settings";
import { GENERIC_MODEL_CONFIG_STORAGE_KEY, GENERIC_MODEL_CONNECTION_STATUS_KEY } from "@/storages/generic-api-doc";
import { deferred, renderElement } from "../../helpers/react";

const mocks = vi.hoisted(() => ({
  send: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
  storage: { get: vi.fn(), set: vi.fn(), watch: vi.fn(), unwatch: vi.fn() }
}));
// linkedom 下手动派发 input，交给组件实际的 onChange 回调。
vi.mock("@/components/catalyst-ui-kit/input", () => ({
  Input: ({ onChange, ...props }: { onChange: ComponentProps<"input">["onInput"] }) => (
    <input {...props} readOnly onInput={onChange} />
  )
}));
vi.mock("@/lib/extension-messaging", () => ({ sendToBackground: mocks.send }));
vi.mock("@/storages", () => ({ storage: mocks.storage }));
vi.mock("react-toastify", () => ({ toast: mocks.toast }));

const config = { apiType: "openai-compatible", baseUrl: "https://example.com/v1", modelId: "A", apiKey: "test" };

beforeEach(() => {
  const values = new Map<string, unknown>([[GENERIC_MODEL_CONFIG_STORAGE_KEY, config]]);
  mocks.storage.get.mockImplementation(async (key: string) => values.get(key));
  mocks.storage.set.mockImplementation(async (key: string, value: unknown) => {
    values.set(key, value);
  });
});

const renderSettings = async () => {
  const { container, cleanup } = await renderElement(<GenericApiDocSettings />);
  onTestFinished(cleanup);
  const click = async (label: string) => {
    const button = [...container.querySelectorAll("button")].find((item) => item.textContent === label);
    if (!button) throw new Error(`未找到按钮 ${label}`);
    await act(async () => button.click());
  };
  const editModel = async () => {
    const input = container.querySelector<HTMLInputElement>("#generic-model-id");
    if (!input) throw new Error("未找到模型配置");
    await act(async () => {
      input.value = "B";
      input.dispatchEvent(new window.Event("input", { bubbles: true }));
    });
  };
  return { click, editModel };
};

test("未保存的草稿测试失败只提示错误，保留已保存配置的连接状态", async () => {
  const { click, editModel } = await renderSettings();
  mocks.send.mockResolvedValueOnce({ success: false, message: "连接失败" });
  await editModel();
  await click("测试连接");
  expect(mocks.send).toHaveBeenCalledWith({
    name: "genericTestModelConfig",
    body: { config: { ...config, modelId: "B" } }
  });
  expect(mocks.toast.error).toHaveBeenCalledWith("连接失败");
  expect(mocks.storage.set).not.toHaveBeenCalled();
});

test("保存新配置后，旧测试的结果不能覆盖待测试状态", async () => {
  const { click, editModel } = await renderSettings();
  const response = deferred<unknown>();
  mocks.send.mockReturnValueOnce(response.promise);
  await click("测试连接");
  await editModel();
  await click("保存模型配置");
  await act(async () => response.resolve({ success: true }));
  expect(mocks.storage.set.mock.calls).toEqual([
    [GENERIC_MODEL_CONFIG_STORAGE_KEY, { ...config, modelId: "B" }],
    [GENERIC_MODEL_CONNECTION_STATUS_KEY, "untested"]
  ]);
});

test.each([
  [{ success: true }, "success"],
  [{ success: false, message: "连接失败" }, "failed"],
  [new Error("请求异常"), "failed"]
] as const)("已保存的配置测试结果 %o 应写入 %s", async (result, status) => {
  const { click } = await renderSettings();
  if (result instanceof Error) mocks.send.mockRejectedValueOnce(result);
  else mocks.send.mockResolvedValueOnce(result);
  await click("测试连接");
  expect(mocks.storage.set).toHaveBeenCalledWith(GENERIC_MODEL_CONNECTION_STATUS_KEY, status);
});

test("读取已保存配置失败时不把测试成功误报为连接失败", async () => {
  const { click } = await renderSettings();
  mocks.storage.get.mockRejectedValueOnce(new Error("storage unavailable"));
  mocks.send.mockResolvedValueOnce({ success: true });
  await click("测试连接");
  expect(mocks.toast.success).toHaveBeenCalledOnce();
  expect(mocks.toast.error).not.toHaveBeenCalled();
  expect(mocks.toast.warning).toHaveBeenCalledOnce();
  expect(mocks.storage.set).not.toHaveBeenCalled();
});
