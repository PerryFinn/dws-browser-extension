import type { Ref } from "react";

/** 规则编排卡片的完整生命周期阶段 */
export type RulePhase =
  "idle" | "reading" | "extracting" | "needs-input" | "ready" | "activating" | "active" | "paused";

/** 令牌与胶囊的视觉色调 */
export type RuleTokenTone = "blue" | "green" | "neutral";

/** 步骤行左侧内置图标标识 */
export type RuleStepIconId = "inbox-down" | "grid-2x2" | "funnel" | "bell";

/** 胶囊前置小徽章图标标识 */
export type RuleBadgeIconId = "globe-stand" | "at-mark" | "sheet-grid";

/** 自然语言句子中的普通文本片段 */
export interface PromptTextSegment {
  type: "text";
  text: string;
}

/** 自然语言句子中可被识别与提取的实体片段 */
export interface PromptTokenSegment {
  type: "token";
  /** 实体唯一标识，用于串联原文高亮、飞行落位、步骤激活与胶囊编辑联动 */
  id: string;
  /** 原文默认展示文案 */
  text: string;
  /** 阅读与溯源高亮时展示的色调 */
  tone: RuleTokenTone;
  /** 所属管线步骤 id，用于在开启扫描时同步点亮原文 */
  stepId: string;
}

export type PromptSegment = PromptTextSegment | PromptTokenSegment;

/** 胶囊可选项定义 */
export interface RuleClarificationOption {
  id: string;
  /** 选项主标题（如 Deal size / Pricing form） */
  label: string;
  /** 选项补充说明（如 what we'd charge） */
  description: string;
  /** 选中后渲染在胶囊内的完整文案（如 Deal size over $10k） */
  pillLabel: string;
  /** 可选：选中后同步替换自然语言原文中的短语文案（省略则保持原短语不变） */
  promptText?: string;
}

/** 行内胶囊澄清 / 参数切换面板定义 */
export interface RuleClarificationSpec {
  id: string;
  /** 关联的原文令牌 id，悬停或展开编辑时双向高亮联动 */
  tokenId: string;
  /** 面板顶部提示问题（可为静态文案，或根据当前已选答案动态生成） */
  question: string | ((answers: Readonly<Record<string, string>>) => string);
  /** 候选项列表 */
  options: readonly RuleClarificationOption[];
  /**
   * 默认预选的选项 id：
   * - 省略时表示存在未决歧义（进入 needs-input 阶段自动展开引导必答）；
   * - 指定时表示默认已匹配就绪，不阻塞开启，用户随时点击胶囊或原文短语即可展开切换。
   */
  defaultOptionId?: string;
}

/** 单个结构化管线胶囊 */
export interface RuleStepPillSpec {
  /** 与 PromptTokenSegment.id 一一对应，驱动飞行落位与双向溯源 */
  tokenId: string;
  /** 提取后的规范化默认标签 */
  label: string;
  tone: RuleTokenTone;
  badgeIcon?: RuleBadgeIconId;
  /** 关联的行内选项配置 id（支持未决澄清与已就绪胶囊参数切换） */
  clarificationId?: string;
}

/** 结构化管线步骤行 */
export interface RuleStepSpec {
  id: string;
  label: string;
  icon: RuleStepIconId;
  pills: readonly RuleStepPillSpec[];
}

/** 激活后的示例输出预览 */
export interface RuleSamplePreview {
  caption: string;
  headline: string;
  detail: string;
}

/** 完整自然语言规则配置，支持跨业务场景复用 */
export interface IntentRuleSpec {
  id: string;
  /** 自然语言原文片段序列 */
  segments: readonly PromptSegment[];
  /** 解析出的结构化管线步骤 */
  steps: readonly RuleStepSpec[];
  /** 澄清与胶囊参数切换项列表（可为空数组） */
  clarifications: readonly RuleClarificationSpec[];
  /** 顶部运行态文案中显示的监听源数量 */
  sourceCount: number;
  /** 底部定时检查文案（如 Checks for new leads every 5 min） */
  scheduleLabel: string;
  /** 每次轮询的倒计时秒数（默认 300 秒 = 5:00） */
  pollIntervalSeconds: number;
  /** 根据已选答案动态生成激活态预览内容 */
  buildSamplePreview: (answers: Readonly<Record<string, string>>) => RuleSamplePreview;
}

/** 飞行令牌的起止几何坐标（相对卡片根节点） */
export interface RelativeRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** 单个飞行中令牌载荷 */
export interface FlyingTokenPayload {
  id: string;
  tokenId: string;
  sourceText: string;
  targetLabel: string;
  tone: RuleTokenTone;
  badgeIcon?: RuleBadgeIconId;
  from: RelativeRect;
  to: RelativeRect;
  delayMs: number;
  durationMs: number;
}

/** 暴露给父级的可命令式控制句柄 */
export interface IntentRuleCardHandle {
  reset: () => void;
}

export interface IntentRuleCardProps {
  /** 规则配置数据，默认内置视频同款线索分流规则 */
  spec?: IntentRuleSpec;
  /** 初始生命周期阶段（默认 idle） */
  initialPhase?: Extract<RulePhase, "idle" | "needs-input" | "ready" | "active" | "paused">;
  /** 初始预填的澄清选项映射 */
  initialAnswers?: Readonly<Record<string, string>>;
  /** 阶段变更回调 */
  onPhaseChange?: (phase: RulePhase) => void;
  /** 选项变更回调 */
  onAnswersChange?: (answers: Readonly<Record<string, string>>) => void;
  /** 自定义外层类名 */
  className?: string;
  /** React 19 ref 句柄 */
  ref?: Ref<IntentRuleCardHandle>;
}
