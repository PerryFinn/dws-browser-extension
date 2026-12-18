import { TextGenerateEffect } from "@/components/complex-ui/text-generate-effect";

// 原组件按空格拆词并以词本身作为 key，这里确保每个词元唯一。
const SAMPLE_WORDS = "Breeze Component Museum — Curated Motion, Craft & Micro-interactions";

export default function TextGenerateEffectDemo() {
  return (
    <div className="flex flex-col items-center gap-4 px-4 text-center">
      <TextGenerateEffect words={SAMPLE_WORDS} duration={0.6} className="max-w-2xl text-2xl sm:text-3xl" />
      <p className="text-xs text-muted-foreground">该动效在挂载时播放一次，点击右上角「重置」可重新播放逐词浮现。</p>
    </div>
  );
}
