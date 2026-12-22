import { useEffect, useRef } from "react";
import { IntentRuleCard, type IntentRuleCardHandle } from "@/components/complex-ui/intent-rule-card";
import type { MuseumDemoProps } from "../-types";

export default function IntentRuleCardDemo({ registerReset }: MuseumDemoProps) {
  const cardRef = useRef<IntentRuleCardHandle>(null);

  useEffect(() => {
    registerReset?.(() => cardRef.current?.reset());
    return () => registerReset?.(null);
  }, [registerReset]);

  return (
    <div className="flex min-h-[640px] w-full flex-col items-center justify-between gap-4 pt-3 pb-2">
      <IntentRuleCard ref={cardRef} />
      <p className="text-center text-xs text-muted-foreground">
        点击「Set it up」体验原文解析飞入与歧义澄清；编排完成后可悬停或点击全部步骤胶囊与原文短语双向溯源并切换参数。
      </p>
    </div>
  );
}
