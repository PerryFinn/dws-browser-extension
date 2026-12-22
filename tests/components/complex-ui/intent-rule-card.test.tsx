import { act, createElement, createRef, forwardRef, type ReactNode } from "react";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
  buildInitialAnswers,
  countUnresolvedClarifications,
  DEFAULT_LEAD_RULE_SPEC,
  formatCountdown,
  getActionButtonLabel,
  getFooterStatusLabel,
  getHeaderStatusLabel,
  getTokenFlightDelayMs,
  IntentRuleCard,
  type IntentRuleCardHandle,
  type IntentRuleSpec,
  resolveClarificationQuestion,
  resolvePillDisplayLabel,
  resolvePromptTokenDisplayText
} from "@/components/complex-ui/intent-rule-card";
import { renderElement } from "../../helpers/react";

const motionState = vi.hoisted(() => ({ reducedMotion: false }));

const MOTION_ONLY_PROPS = new Set([
  "initial",
  "animate",
  "exit",
  "transition",
  "variants",
  "layout",
  "layoutId",
  "layoutRoot",
  "whileHover",
  "whileTap",
  "whileFocus",
  "viewport",
  "whileInView"
]);

vi.mock("framer-motion", () => {
  const componentCache = new Map<string, ReturnType<typeof forwardRef<HTMLElement, Record<string, unknown>>>>();
  const motion = new Proxy(
    {},
    {
      get: (_target, tag: string) => {
        let Comp = componentCache.get(tag);
        if (!Comp) {
          Comp = forwardRef<HTMLElement, Record<string, unknown>>(function MockMotion(props, ref) {
            const domProps: Record<string, unknown> = { ref };
            for (const [key, value] of Object.entries(props)) {
              if (!MOTION_ONLY_PROPS.has(key)) {
                domProps[key] = value;
              }
            }
            return createElement(tag, domProps);
          });
          componentCache.set(tag, Comp);
        }
        return Comp;
      }
    }
  );
  return {
    motion,
    AnimatePresence: ({ children }: { children: ReactNode }) => children,
    MotionConfig: ({ children }: { children: ReactNode }) => children,
    useReducedMotion: () => motionState.reducedMotion
  };
});

const installRafStubs = () => {
  let rafSeq = 0;
  const rafTimers = new Map<number, ReturnType<typeof setTimeout>>();
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
    rafSeq += 1;
    const id = rafSeq;
    const handle = setTimeout(() => {
      rafTimers.delete(id);
      cb(performance.now());
    }, 16);
    rafTimers.set(id, handle);
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => {
    const handle = rafTimers.get(id);
    if (handle !== undefined) {
      clearTimeout(handle);
      rafTimers.delete(id);
    }
  });
};

const findButton = (container: HTMLElement, text: string): HTMLButtonElement => {
  const matched = Array.from(container.querySelectorAll("button")).find((btn) => btn.textContent?.includes(text));
  if (!matched) {
    throw new Error(`未找到包含文案「${text}」的按钮`);
  }
  return matched as HTMLButtonElement;
};

const findExactPillButton = (container: HTMLElement, exactText: string): HTMLButtonElement => {
  const matched = Array.from(container.querySelectorAll("ol button")).find(
    (btn) => btn.textContent?.trim() === exactText
  );
  if (!matched) {
    throw new Error(`未找到精确匹配文案「${exactText}」的步骤胶囊按钮`);
  }
  return matched as HTMLButtonElement;
};

const clickElement = async (element: HTMLElement) => {
  await act(async () => {
    element.click();
  });
};

const advanceTimers = async (ms: number) => {
  await act(async () => {
    vi.advanceTimersByTime(ms);
  });
};

afterEach(() => {
  motionState.reducedMotion = false;
  vi.useRealTimers();
});

describe("IntentRuleCard 纯函数辅助逻辑", () => {
  test("formatCountdown 正确格式化边界秒数", () => {
    expect(formatCountdown(300)).toBe("5:00");
    expect(formatCountdown(299)).toBe("4:59");
    expect(formatCountdown(65)).toBe("1:05");
    expect(formatCountdown(9)).toBe("0:09");
    expect(formatCountdown(0)).toBe("0:00");
    expect(formatCountdown(-10)).toBe("0:00");
  });

  test("状态文案与澄清计数随阶段准确映射", () => {
    expect(getHeaderStatusLabel("idle", 2, 1)).toBe("New automation");
    expect(getHeaderStatusLabel("reading", 2, 1)).toBe("Reading what you wrote");
    expect(getHeaderStatusLabel("extracting", 2, 1)).toBe("Setting it up");
    expect(getHeaderStatusLabel("needs-input", 2, 1)).toBe("One question");
    expect(getHeaderStatusLabel("needs-input", 2, 2)).toBe("2 questions");
    expect(getHeaderStatusLabel("ready", 2, 0)).toBe("Ready");
    expect(getHeaderStatusLabel("activating", 2, 0)).toBe("Turning on");
    expect(getHeaderStatusLabel("active", 2, 0)).toBe("On, watching 2 sources");
    expect(getHeaderStatusLabel("active", 1, 0)).toBe("On, watching 1 source");
    expect(getHeaderStatusLabel("paused", 2, 0)).toBe("Off");

    expect(getFooterStatusLabel("idle", "Checks every 5 min", 1)).toBe("Nothing runs until you turn it on");
    expect(getFooterStatusLabel("needs-input", "Checks every 5 min", 1)).toBe("Answer the question to turn it on");
    expect(getFooterStatusLabel("ready", "Checks every 5 min", 0)).toBe("Checks every 5 min");

    expect(getActionButtonLabel("idle")).toBe("Set it up");
    expect(getActionButtonLabel("reading")).toBe("Reading");
    expect(getActionButtonLabel("needs-input")).toBe("Turn on");
    expect(getActionButtonLabel("activating")).toBe("Turning on");
    expect(getActionButtonLabel("active")).toBe("Turn off");
  });

  test("澄清选项解析、默认预填合并、原文短语同步与样本预览满足预期", () => {
    const moneyClarification = DEFAULT_LEAD_RULE_SPEC.clarifications.find((item) => item.id === "money-column");
    const formClarification = DEFAULT_LEAD_RULE_SPEC.clarifications.find((item) => item.id === "lead-form");
    const conditionPill = DEFAULT_LEAD_RULE_SPEC.steps[2]?.pills[0];
    if (!moneyClarification || !formClarification || !conditionPill) {
      throw new Error("默认规则缺少预期澄清配置");
    }

    const defaults = buildInitialAnswers(DEFAULT_LEAD_RULE_SPEC);
    expect(defaults["lead-form"]).toBe("website-form");
    expect(defaults["money-column"]).toBeUndefined();

    expect(countUnresolvedClarifications(DEFAULT_LEAD_RULE_SPEC.clarifications, {})).toBe(1);
    expect(countUnresolvedClarifications(DEFAULT_LEAD_RULE_SPEC.clarifications, { "money-column": "deal-size" })).toBe(
      0
    );
    expect(resolvePillDisplayLabel(conditionPill, moneyClarification, undefined)).toBe("over $10k");
    expect(resolvePillDisplayLabel(conditionPill, moneyClarification, "deal-size")).toBe("Deal size over $10k");
    expect(resolvePillDisplayLabel(conditionPill, moneyClarification, "budget")).toBe("Budget over $10k");

    expect(resolvePromptTokenDisplayText("the website form", formClarification, "pricing-form")).toBe(
      "the pricing form"
    );
    expect(resolveClarificationQuestion(moneyClarification, { "target-sheet": "crm-pipeline" })).toContain(
      "CRM Pipeline has two money columns"
    );

    const preview = DEFAULT_LEAD_RULE_SPEC.buildSamplePreview({
      "lead-form": "pricing-form",
      "target-sheet": "crm-pipeline",
      "target-tab": "q1",
      "money-column": "budget",
      "notify-channel": "enterprise"
    });
    expect(preview.caption).toContain("#enterprise");
    expect(preview.headline).toContain("budget $14,200");
    expect(preview.detail).toContain("Came in from the pricing form. Added to CRM Pipeline, Q1.");

    expect(getTokenFlightDelayMs(0)).toBe(0);
    expect(getTokenFlightDelayMs(6)).toBeGreaterThan(getTokenFlightDelayMs(5));
  });
});

describe("IntentRuleCard 交互状态机与全标签联动", () => {
  test("完成从解析、澄清、重开修改、开启倒计时到关闭与重置的全链路", async () => {
    vi.useFakeTimers();
    const phases: string[] = [];
    const cardRef = createRef<IntentRuleCardHandle>();
    const { container, cleanup } = await renderElement(
      <IntentRuleCard ref={cardRef} onPhaseChange={(phase) => phases.push(phase)} />
    );
    installRafStubs();

    try {
      // 1. 初始态
      expect(container.textContent).toContain("New automation");
      expect(container.textContent).toContain("Nothing runs until you turn it on");
      const setUpBtn = findButton(container, "Set it up");
      expect(setUpBtn.getAttribute("aria-disabled")).toBe("false");

      // 2. 点击 Set it up -> reading -> extracting -> needs-input
      await clickElement(setUpBtn);
      expect(phases).toContain("reading");
      expect(container.textContent).toContain("Reading what you wrote");

      await advanceTimers(2400);
      expect(phases).toContain("extracting");
      expect(phases).toContain("needs-input");
      expect(container.textContent).toContain("One question");
      expect(container.textContent).toContain("Answer the question to turn it on");

      // 3. 未回答澄清前点击 Turn on 保持禁用拦截
      const disabledTurnOn = findButton(container, "Turn on");
      expect(disabledTurnOn.getAttribute("aria-disabled")).toBe("true");
      await clickElement(disabledTurnOn);
      expect(phases.at(-1)).toBe("needs-input");

      // 4. 选择 Deal size -> 进入 ready
      await clickElement(findButton(container, "Deal size"));
      expect(phases.at(-1)).toBe("ready");
      expect(container.textContent).toContain("Deal size over $10k");
      expect(container.textContent).toContain("Checks for new leads every 5 min");

      // 5. 点击胶囊重新展开澄清并切换为 Budget
      const filterPill = findExactPillButton(container, "Deal size over $10k");
      expect(filterPill.getAttribute("aria-expanded")).toBe("false");
      await clickElement(filterPill);
      expect(filterPill.getAttribute("aria-expanded")).toBe("true");
      expect(findButton(container, "what we'd charge").getAttribute("aria-pressed")).toBe("true");

      await clickElement(findButton(container, "Budget"));
      expect(container.textContent).toContain("Budget over $10k");

      // 6. 点击 Turn on -> activating -> active 并启动局部自治倒计时与动态样本预览
      const turnOnBtn = findButton(container, "Turn on");
      expect(turnOnBtn.getAttribute("aria-disabled")).toBe("false");
      await clickElement(turnOnBtn);
      expect(phases.at(-1)).toBe("activating");

      await advanceTimers(1000);
      expect(phases.at(-1)).toBe("active");
      expect(container.textContent).toContain("On, watching 2 sources");
      expect(container.textContent).toContain("Ana Souza at Fieldnote, budget $14,200");
      expect(container.textContent).toContain("Next check in 5:00");

      await advanceTimers(1000);
      expect(container.textContent).toContain("Next check in 4:59");

      // 7. 点击 Turn off -> paused
      await clickElement(findButton(container, "Turn off"));
      expect(phases.at(-1)).toBe("paused");
      expect(container.textContent).toContain("Off");
      expect(container.textContent).toContain("Checks for new leads every 5 min");

      // 8. 调用 ref.reset() 回到初始态
      await act(async () => {
        cardRef.current?.reset();
      });
      expect(phases.at(-1)).toBe("idle");
      expect(container.textContent).toContain("New automation");
      expect(findButton(container, "Set it up")).toBeDefined();
    } finally {
      await cleanup();
    }
  });

  test("全部 6 个步骤胶囊及原文短语均可点击展开配置面板，支持同行切换、Esc 收起与运行态预览同步", async () => {
    const { container, cleanup } = await renderElement(
      <IntentRuleCard initialPhase="active" initialAnswers={{ "money-column": "deal-size" }} />
    );

    try {
      // 全部 6 个胶囊均渲染为可交互按钮
      const websitePill = findExactPillButton(container, "Website form");
      const inboxPill = findExactPillButton(container, "sales@inbox");
      const leadsPill = findExactPillButton(container, "Leads");
      const q4Pill = findExactPillButton(container, "Q4");
      const dealSizePill = findExactPillButton(container, "Deal size over $10k");
      const channelPill = findExactPillButton(container, "#deals");

      for (const btn of [websitePill, inboxPill, leadsPill, q4Pill, dealSizePill, channelPill]) {
        expect(btn.disabled).toBe(false);
        expect(btn.getAttribute("aria-expanded")).toBe("false");
      }

      // 1. 同行多胶囊切换：先点 Website form，再直接点同行的 sales@inbox
      await clickElement(websitePill);
      expect(websitePill.getAttribute("aria-expanded")).toBe("true");
      expect(container.textContent).toContain("Which web form should this rule watch?");

      await clickElement(inboxPill);
      expect(websitePill.getAttribute("aria-expanded")).toBe("false");
      expect(inboxPill.getAttribute("aria-expanded")).toBe("true");
      expect(container.textContent).toContain("Which shared inbox should we pull lead emails from?");

      // 按 Escape 键可随时收起当前展开面板
      await act(async () => {
        inboxPill.dispatchEvent(Object.assign(new Event("keydown", { bubbles: true }), { key: "Escape" }));
      });
      expect(inboxPill.getAttribute("aria-expanded")).toBe("false");

      // 2. 切换来源表单、目标表格、Tab 与通知频道，验证胶囊、原文短语及实时样本预览三方同步
      await clickElement(websitePill);
      await clickElement(findButton(container, "Pricing form"));
      expect(findExactPillButton(container, "Pricing form")).toBeDefined();
      expect(container.querySelector("p:not([role='status'])")?.textContent).toContain("the pricing form");

      await clickElement(leadsPill);
      await clickElement(findButton(container, "CRM Pipeline"));
      expect(findExactPillButton(container, "CRM Pipeline")).toBeDefined();

      await clickElement(q4Pill);
      await clickElement(findButton(container, "Q1"));
      expect(findExactPillButton(container, "Q1")).toBeDefined();

      // 直接点击顶部自然语言段落中的实体短语也可联动展开对应胶囊面板
      const promptParagraph = container.querySelector("div > p");
      const channelPromptSpan = Array.from(promptParagraph?.querySelectorAll("span") ?? []).find(
        (node) => node.textContent === "ping me in #deals" && node.children.length === 2
      ) as HTMLElement | undefined;
      expect(channelPromptSpan).toBeDefined();
      if (channelPromptSpan) {
        await clickElement(channelPromptSpan);
      }
      expect(channelPill.getAttribute("aria-expanded")).toBe("true");
      await clickElement(findButton(container, "#enterprise"));

      expect(container.textContent).toContain("You'll get messages like this in #enterprise");
      expect(container.textContent).toContain("Came in from the pricing form. Added to CRM Pipeline, Q1.");
    } finally {
      await cleanup();
    }
  });

  test("在必答态临时点击其他标签修改参数后，自动回到待必答问题而不丢失引导", async () => {
    const { container, cleanup } = await renderElement(<IntentRuleCard initialPhase="needs-input" />);

    try {
      expect(container.textContent).toContain("Leads has two money columns");

      // 在必答态先修改目标表格为 CRM Pipeline
      await clickElement(findExactPillButton(container, "Leads"));
      expect(container.textContent).toContain("Which spreadsheet should incoming leads be added to?");
      await clickElement(findButton(container, "CRM Pipeline"));

      // 修改完成后自动切回未决必答面板，且提问文案动态反映最新表格名称
      expect(container.textContent).toContain("CRM Pipeline has two money columns. Which one should be over $10k?");
    } finally {
      await cleanup();
    }
  });

  test("动画中途调用 reset 会彻底取消待执行定时器，不会产生过期状态回写", async () => {
    vi.useFakeTimers();
    const phases: string[] = [];
    const cardRef = createRef<IntentRuleCardHandle>();
    const { container, cleanup } = await renderElement(
      <IntentRuleCard ref={cardRef} onPhaseChange={(phase) => phases.push(phase)} />
    );
    installRafStubs();

    try {
      await clickElement(findButton(container, "Set it up"));
      await advanceTimers(250);
      expect(phases.at(-1)).toBe("reading");

      await act(async () => {
        cardRef.current?.reset();
      });
      expect(phases.at(-1)).toBe("idle");

      await advanceTimers(4000);
      expect(phases.at(-1)).toBe("idle");
      expect(container.textContent).toContain("New automation");
    } finally {
      await cleanup();
    }
  });

  test("传入无澄清项的自定义规则配置时，不仅直接进入 Ready，点击胶囊也具备双向溯源高亮反馈", async () => {
    vi.useFakeTimers();
    motionState.reducedMotion = true;
    const customSpec: IntentRuleSpec = {
      id: "pr-alerts",
      sourceCount: 1,
      scheduleLabel: "Checks every 2 min",
      pollIntervalSeconds: 120,
      segments: [
        { type: "text", text: "Watch " },
        { type: "token", id: "repo", text: "frontend repo", tone: "blue", stepId: "watch" },
        { type: "text", text: " and notify " },
        { type: "token", id: "team", text: "#eng-alerts", tone: "neutral", stepId: "notify" },
        { type: "text", text: "." }
      ],
      steps: [
        {
          id: "watch",
          label: "Watches",
          icon: "inbox-down",
          pills: [{ tokenId: "repo", label: "Frontend repo", tone: "blue", badgeIcon: "globe-stand" }]
        },
        {
          id: "notify",
          label: "Notifies",
          icon: "bell",
          pills: [{ tokenId: "team", label: "#eng-alerts", tone: "neutral" }]
        }
      ],
      clarifications: [],
      buildSamplePreview: () => ({
        caption: "Preview in #eng-alerts",
        headline: "PR #42 needs review",
        detail: "From frontend repo."
      })
    };

    const phases: string[] = [];
    const { container, cleanup } = await renderElement(
      <IntentRuleCard spec={customSpec} onPhaseChange={(phase) => phases.push(phase)} />
    );
    installRafStubs();

    try {
      await clickElement(findButton(container, "Set it up"));
      await advanceTimers(500);
      expect(phases.at(-1)).toBe("ready");
      expect(container.textContent).toContain("Ready");
      expect(container.textContent).toContain("Checks every 2 min");

      const repoPill = findExactPillButton(container, "Frontend repo");
      expect(repoPill.getAttribute("aria-pressed")).toBe("false");
      await clickElement(repoPill);
      expect(repoPill.getAttribute("aria-pressed")).toBe("true");
    } finally {
      await cleanup();
    }
  });
});
