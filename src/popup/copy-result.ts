import { toast } from "react-toastify";

export const copyResult = async (text: string, successMessage: string) => {
  if (!text) return;

  try {
    await navigator.clipboard.writeText(text);
  } catch {
    toast.error("复制失败，请重试");
    return;
  }

  toast.success(successMessage);
};
