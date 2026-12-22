import type { IntentRuleSpec, RuleClarificationSpec, RulePhase, RuleStepPillSpec } from "./types";

/** 统一动效缓动曲线 */
export const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;
export const EASE_STANDARD = [0.4, 0, 0.2, 1] as const;

/** 兼顾参考视频节奏与跟手响应的紧凑时序参数（毫秒） */
export const RULE_TIMINGS = {
  /** 点击 Set it up 后，原文令牌逐个高亮的起始延时与错峰步长 */
  readStartDelayMs: 35,
  readTokenStaggerMs: 85,
  /** 原文全部高亮后短暂停顿即展开步骤区并同步起飞 */
  readHoldAfterHighlightMs: 220,
  /** 单个飞行令牌的飞行时长 */
  tokenFlightDurationMs: 440,
  /** 飞行令牌各波次的错峰延时（6 个令牌分 3 波紧凑起飞，展开瞬间即起飞无空等） */
  tokenFlightDelaysMs: [0, 40, 130, 170, 260, 320] as const,
  /** 起飞后原文对应词语淡回柔灰的偏移时长 */
  tokenRestoreOffsetMs: 190,
  /** 全部胶囊落位后稍作停顿再进入澄清 / 就绪态 */
  afterLandingHoldMs: 130,
  /** 开启扫描：逐行点亮图标、绘制连线并高亮对应原文的步长 */
  activateStepIntervalMs: 145,
  /** 最后一步点亮后进入运行态（展开预览并切红按钮）的延时 */
  activateFinishDelayMs: 180,
  /** 减少动效模式下的简化时序 */
  reducedReadDurationMs: 150,
  reducedExtractDurationMs: 150,
  reducedActivateDurationMs: 150
} as const;

/** 默认演示规则：还原参考视频主线流程，并支持全部 6 个提取胶囊点击溯源与参数切换 */
export const DEFAULT_LEAD_RULE_SPEC: IntentRuleSpec = {
  id: "lead-routing-q4",
  sourceCount: 2,
  scheduleLabel: "Checks for new leads every 5 min",
  pollIntervalSeconds: 300,
  segments: [
    { type: "text", text: "When a lead comes in from " },
    { type: "token", id: "website-form", text: "the website form", tone: "blue", stepId: "pulls-from" },
    { type: "text", text: " or " },
    { type: "token", id: "sales-inbox", text: "sales@inbox", tone: "blue", stepId: "pulls-from" },
    { type: "text", text: ", add it to the " },
    { type: "token", id: "leads-sheet", text: "Leads", tone: "green", stepId: "writes-to" },
    { type: "text", text: " sheet on the " },
    { type: "token", id: "q4-tab", text: "Q4 tab", tone: "neutral", stepId: "writes-to" },
    { type: "text", text: ", and " },
    { type: "token", id: "deals-channel", text: "ping me in #deals", tone: "neutral", stepId: "tells-you-in" },
    { type: "text", text: " if it's " },
    { type: "token", id: "over-10k", text: "over $10k", tone: "neutral", stepId: "only-when" },
    { type: "text", text: "." }
  ],
  steps: [
    {
      id: "pulls-from",
      label: "Pulls from",
      icon: "inbox-down",
      pills: [
        {
          tokenId: "website-form",
          label: "Website form",
          tone: "blue",
          badgeIcon: "globe-stand",
          clarificationId: "lead-form"
        },
        {
          tokenId: "sales-inbox",
          label: "sales@inbox",
          tone: "blue",
          badgeIcon: "at-mark",
          clarificationId: "lead-inbox"
        }
      ]
    },
    {
      id: "writes-to",
      label: "Writes to",
      icon: "grid-2x2",
      pills: [
        {
          tokenId: "leads-sheet",
          label: "Leads",
          tone: "green",
          badgeIcon: "sheet-grid",
          clarificationId: "target-sheet"
        },
        {
          tokenId: "q4-tab",
          label: "Q4",
          tone: "neutral",
          clarificationId: "target-tab"
        }
      ]
    },
    {
      id: "only-when",
      label: "Only when",
      icon: "funnel",
      pills: [{ tokenId: "over-10k", label: "over $10k", tone: "neutral", clarificationId: "money-column" }]
    },
    {
      id: "tells-you-in",
      label: "Tells you in",
      icon: "bell",
      pills: [{ tokenId: "deals-channel", label: "#deals", tone: "neutral", clarificationId: "notify-channel" }]
    }
  ],
  clarifications: [
    {
      id: "lead-form",
      tokenId: "website-form",
      defaultOptionId: "website-form",
      question: "Which web form should this rule watch?",
      options: [
        {
          id: "website-form",
          label: "Website form",
          description: "contact & demo requests",
          pillLabel: "Website form",
          promptText: "the website form"
        },
        {
          id: "pricing-form",
          label: "Pricing form",
          description: "enterprise quote requests",
          pillLabel: "Pricing form",
          promptText: "the pricing form"
        },
        {
          id: "waitlist-form",
          label: "Waitlist form",
          description: "early access signups",
          pillLabel: "Waitlist form",
          promptText: "the waitlist form"
        }
      ]
    },
    {
      id: "lead-inbox",
      tokenId: "sales-inbox",
      defaultOptionId: "sales-inbox",
      question: "Which shared inbox should we pull lead emails from?",
      options: [
        {
          id: "sales-inbox",
          label: "sales@inbox",
          description: "primary sales alias",
          pillLabel: "sales@inbox",
          promptText: "sales@inbox"
        },
        {
          id: "hello-inbox",
          label: "hello@inbox",
          description: "general inquiries",
          pillLabel: "hello@inbox",
          promptText: "hello@inbox"
        },
        {
          id: "partners-inbox",
          label: "partners@inbox",
          description: "partner referrals",
          pillLabel: "partners@inbox",
          promptText: "partners@inbox"
        }
      ]
    },
    {
      id: "target-sheet",
      tokenId: "leads-sheet",
      defaultOptionId: "leads",
      question: "Which spreadsheet should incoming leads be added to?",
      options: [
        {
          id: "leads",
          label: "Leads",
          description: "sales team tracker",
          pillLabel: "Leads",
          promptText: "Leads"
        },
        {
          id: "crm-pipeline",
          label: "CRM Pipeline",
          description: "master revenue workbook",
          pillLabel: "CRM Pipeline",
          promptText: "CRM Pipeline"
        }
      ]
    },
    {
      id: "target-tab",
      tokenId: "q4-tab",
      defaultOptionId: "q4",
      question: "Which worksheet tab should new rows be appended to?",
      options: [
        {
          id: "q4",
          label: "Q4",
          description: "current quarter",
          pillLabel: "Q4",
          promptText: "Q4 tab"
        },
        {
          id: "q1",
          label: "Q1",
          description: "upcoming quarter",
          pillLabel: "Q1",
          promptText: "Q1 tab"
        },
        {
          id: "all-leads",
          label: "All leads",
          description: "rolling archive tab",
          pillLabel: "All leads",
          promptText: "All leads tab"
        }
      ]
    },
    {
      id: "money-column",
      tokenId: "over-10k",
      question: (answers) => {
        const sheetLabel = answers["target-sheet"] === "crm-pipeline" ? "CRM Pipeline" : "Leads";
        return `${sheetLabel} has two money columns. Which one should be over $10k?`;
      },
      options: [
        {
          id: "deal-size",
          label: "Deal size",
          description: "what we'd charge",
          pillLabel: "Deal size over $10k"
        },
        {
          id: "budget",
          label: "Budget",
          description: "what they told us",
          pillLabel: "Budget over $10k"
        }
      ]
    },
    {
      id: "notify-channel",
      tokenId: "deals-channel",
      defaultOptionId: "deals",
      question: "Where should high-value lead alerts be sent?",
      options: [
        {
          id: "deals",
          label: "#deals",
          description: "sales notifications",
          pillLabel: "#deals",
          promptText: "ping me in #deals"
        },
        {
          id: "enterprise",
          label: "#enterprise",
          description: "large-account room",
          pillLabel: "#enterprise",
          promptText: "ping me in #enterprise"
        },
        {
          id: "direct-dm",
          label: "@me (DM)",
          description: "private direct message",
          pillLabel: "@me (DM)",
          promptText: "DM me directly"
        }
      ]
    }
  ],
  buildSamplePreview: (answers) => {
    const selectedColumn = answers["money-column"] === "budget" ? "budget" : "deal size";
    const formText =
      answers["lead-form"] === "pricing-form"
        ? "the pricing form"
        : answers["lead-form"] === "waitlist-form"
          ? "the waitlist form"
          : "the website form";
    const sheetText = answers["target-sheet"] === "crm-pipeline" ? "CRM Pipeline" : "Leads";
    const tabText = answers["target-tab"] === "q1" ? "Q1" : answers["target-tab"] === "all-leads" ? "All leads" : "Q4";
    const channelText =
      answers["notify-channel"] === "enterprise"
        ? "#enterprise"
        : answers["notify-channel"] === "direct-dm"
          ? "your DMs"
          : "#deals";

    return {
      caption: `You'll get messages like this in ${channelText}`,
      headline: `Ana Souza at Fieldnote, ${selectedColumn} $14,200`,
      detail: `Came in from ${formText}. Added to ${sheetText}, ${tabText}.`
    };
  }
};

/** 收集规则中所有原文实体令牌的 id（保持阅读顺序） */
export function getPromptTokenIds(spec: IntentRuleSpec): string[] {
  const ids: string[] = [];
  for (const segment of spec.segments) {
    if (segment.type === "token") {
      ids.push(segment.id);
    }
  }
  return ids;
}

/** 提取所有声明了 defaultOptionId 的默认预选答案，并与外部传入的 initialAnswers 合并 */
export function buildInitialAnswers(
  spec: IntentRuleSpec,
  initialAnswers?: Readonly<Record<string, string>>
): Record<string, string> {
  const merged: Record<string, string> = {};
  for (const item of spec.clarifications) {
    if (item.defaultOptionId) {
      merged[item.id] = item.defaultOptionId;
    }
  }
  if (initialAnswers) {
    for (const [key, value] of Object.entries(initialAnswers)) {
      if (value !== undefined) {
        merged[key] = value;
      }
    }
  }
  return merged;
}

/** 构造 tokenId -> RuleStepPillSpec 的快速索引 */
export function buildPillLookup(spec: IntentRuleSpec): Map<string, RuleStepPillSpec> {
  const map = new Map<string, RuleStepPillSpec>();
  for (const step of spec.steps) {
    for (const pill of step.pills) {
      map.set(pill.tokenId, pill);
    }
  }
  return map;
}

/** 构造 clarificationId -> RuleClarificationSpec 的快速索引 */
export function buildClarificationLookup(spec: IntentRuleSpec): Map<string, RuleClarificationSpec> {
  const map = new Map<string, RuleClarificationSpec>();
  for (const clarification of spec.clarifications) {
    map.set(clarification.id, clarification);
  }
  return map;
}

/** 构造 tokenId -> RuleClarificationSpec 的快速索引，用于原文短语与胶囊的双向点击与悬停联动 */
export function buildTokenClarificationLookup(spec: IntentRuleSpec): Map<string, RuleClarificationSpec> {
  const clarificationById = buildClarificationLookup(spec);
  const map = new Map<string, RuleClarificationSpec>();
  for (const clarification of spec.clarifications) {
    map.set(clarification.tokenId, clarification);
  }
  for (const step of spec.steps) {
    for (const pill of step.pills) {
      if (pill.clarificationId) {
        const matched = clarificationById.get(pill.clarificationId);
        if (matched) {
          map.set(pill.tokenId, matched);
        }
      }
    }
  }
  return map;
}

/** 统计尚未回答的必填澄清项数量（已配置 defaultOptionId 的可选项默认视为已决） */
export function countUnresolvedClarifications(
  clarifications: readonly RuleClarificationSpec[],
  answers: Readonly<Record<string, string>>
): number {
  let count = 0;
  for (const item of clarifications) {
    const effectiveAnswer = answers[item.id] ?? item.defaultOptionId;
    if (!effectiveAnswer) {
      count += 1;
    }
  }
  return count;
}

/** 解析面板提问文案 */
export function resolveClarificationQuestion(
  clarification: RuleClarificationSpec,
  answers: Readonly<Record<string, string>>
): string {
  return typeof clarification.question === "function" ? clarification.question(answers) : clarification.question;
}

/** 计算指定胶囊当前应展示的文案 */
export function resolvePillDisplayLabel(
  pill: RuleStepPillSpec,
  clarification: RuleClarificationSpec | undefined,
  selectedOptionId: string | undefined
): string {
  const effectiveId = selectedOptionId ?? clarification?.defaultOptionId;
  if (!clarification || !effectiveId) {
    return pill.label;
  }
  const matched = clarification.options.find((opt) => opt.id === effectiveId);
  return matched ? matched.pillLabel : pill.label;
}

/** 计算原文实体片段当前应展示的短语文案（当选项配置了 promptText 时保持与胶囊同步） */
export function resolvePromptTokenDisplayText(
  defaultText: string,
  clarification: RuleClarificationSpec | undefined,
  selectedOptionId: string | undefined
): string {
  const effectiveId = selectedOptionId ?? clarification?.defaultOptionId;
  if (!clarification || !effectiveId) {
    return defaultText;
  }
  const matched = clarification.options.find((opt) => opt.id === effectiveId);
  return matched?.promptText ?? defaultText;
}

/** 计算顶部状态标签文案 */
export function getHeaderStatusLabel(phase: RulePhase, sourceCount: number, unresolvedCount: number): string {
  switch (phase) {
    case "idle":
      return "New automation";
    case "reading":
      return "Reading what you wrote";
    case "extracting":
      return "Setting it up";
    case "needs-input":
      return unresolvedCount <= 1 ? "One question" : `${unresolvedCount} questions`;
    case "ready":
      return "Ready";
    case "activating":
      return "Turning on";
    case "active":
      return sourceCount === 1 ? "On, watching 1 source" : `On, watching ${sourceCount} sources`;
    case "paused":
      return "Off";
  }
}

/** 计算底部左侧说明文案（运行态由独立倒计时组件渲染） */
export function getFooterStatusLabel(phase: RulePhase, scheduleLabel: string, unresolvedCount: number): string {
  switch (phase) {
    case "idle":
    case "reading":
    case "extracting":
      return "Nothing runs until you turn it on";
    case "needs-input":
      return unresolvedCount <= 1 ? "Answer the question to turn it on" : "Answer the questions to turn it on";
    case "ready":
    case "activating":
    case "paused":
    case "active":
      return scheduleLabel;
  }
}

/** 计算主按钮展示文案 */
export function getActionButtonLabel(phase: RulePhase): string {
  switch (phase) {
    case "idle":
      return "Set it up";
    case "reading":
    case "extracting":
      return "Reading";
    case "needs-input":
    case "ready":
    case "paused":
      return "Turn on";
    case "activating":
      return "Turning on";
    case "active":
      return "Turn off";
  }
}

/** 将剩余秒数格式化为 M:SS（如 300 -> "5:00"，299 -> "4:59"） */
export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${seconds < 10 ? `0${seconds}` : String(seconds)}`;
}

/** 为第 index 个起飞令牌计算延迟毫秒数（超出预设波次时自动平滑递增） */
export function getTokenFlightDelayMs(index: number): number {
  const preset = RULE_TIMINGS.tokenFlightDelaysMs[index];
  if (preset !== undefined) {
    return preset;
  }
  const last = RULE_TIMINGS.tokenFlightDelaysMs[RULE_TIMINGS.tokenFlightDelaysMs.length - 1] ?? 0;
  return last + (index - RULE_TIMINGS.tokenFlightDelaysMs.length + 1) * 65;
}
