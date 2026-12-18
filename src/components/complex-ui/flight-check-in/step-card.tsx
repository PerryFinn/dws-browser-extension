import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";
import { cn } from "@/utils";
import { EASE_OUT_EXPO } from "./constants";

interface StepCardProps {
  /** 图标元素（自动置于白色圆角方块中） */
  icon: ReactNode;
  /** 步骤标题 */
  title: string;
  /** 步骤副标题 */
  subtitle: string;
  /** 是否处于展开态 */
  isExpanded: boolean;
  /** 左侧标题区是否允许点击触发展开/操作 */
  onHeaderClick?: () => void;
  /** 左侧标题区是否禁用点击 */
  headerDisabled?: boolean;
  /** 右侧操作按钮或状态插槽（与左侧触发按钮为兄弟节点，避免嵌套 button） */
  trailing: ReactNode;
  /** 展开区内容 */
  children?: ReactNode;
  /** 展开内容面板 ID */
  panelId: string;
  /** 面板容器引用（用于无障碍焦点迁移） */
  cardRef?: (node: HTMLDivElement | null) => void;
}

/**
 * 值机步骤折叠卡片：支持平滑展开/收起、表面色微调（#f6f8fa → #f2f5f7）与完成后退场折叠。
 */
export function StepCard({
  icon,
  title,
  subtitle,
  isExpanded,
  onHeaderClick,
  headerDisabled = false,
  trailing,
  children,
  panelId,
  cardRef
}: StepCardProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const canClickHeader = Boolean(onHeaderClick) && !headerDisabled;

  const headerContent = (
    <>
      <span
        aria-hidden="true"
        className="flex size-[34px] shrink-0 items-center justify-center rounded-[10px] border border-[#e6e9ed] bg-white text-[#111415] shadow-[0_1px_1px_rgba(14,18,23,0.025)]"
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate text-[13.5px] font-medium leading-[1.25] tracking-[-0.01em] text-[#0e1217]">
          {title}
        </span>
        <span className="mt-[2px] block truncate text-[11.5px] font-normal leading-[1.25] text-[#787c82]">
          {subtitle}
        </span>
      </span>
    </>
  );

  return (
    <motion.div
      ref={cardRef}
      layout="position"
      initial={false}
      animate={{ opacity: 1, height: "auto" }}
      exit={
        prefersReducedMotion
          ? { opacity: 0, transition: { duration: 0.08 } }
          : {
              opacity: 0,
              height: 0,
              transition: {
                opacity: { duration: 0.11, ease: "easeOut" },
                height: { duration: 0.22, delay: 0.04, ease: EASE_OUT_EXPO }
              }
            }
      }
      className="overflow-hidden"
    >
      <div className="pb-[9px]">
        <div
          className={cn(
            "rounded-[17px] border px-[14px] py-[10px] transition-colors duration-200",
            isExpanded ? "border-[#e4e8ec] bg-[#f2f5f7] pb-[14px]" : "border-[#eceff2] bg-[#f6f8fa]"
          )}
        >
          <div className="flex items-center justify-between gap-[12px]">
            {canClickHeader ? (
              <button
                type="button"
                aria-expanded={isExpanded}
                aria-controls={panelId}
                onClick={onHeaderClick}
                className="fci-focus-ring flex min-w-0 flex-1 items-center gap-[12px] rounded-[11px] -m-[3px] p-[3px] text-left"
              >
                {headerContent}
              </button>
            ) : (
              <div className="flex min-w-0 flex-1 items-center gap-[12px]">{headerContent}</div>
            )}

            <div className="shrink-0">{trailing}</div>
          </div>

          <AnimatePresence initial={false}>
            {isExpanded && children && (
              <motion.div
                id={panelId}
                key="panel"
                initial={prefersReducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0.08 }
                    : {
                        height: { duration: 0.26, ease: EASE_OUT_EXPO },
                        opacity: { duration: 0.18, delay: 0.04, ease: "easeOut" }
                      }
                }
                className="overflow-hidden"
              >
                {children}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  );
}
