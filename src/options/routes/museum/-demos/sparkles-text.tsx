import { SparklesText } from "@/components/complex-ui/sparkles-text";

export default function SparklesTextDemo() {
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <SparklesText text="Breeze UI" sparklesCount={12} className="text-5xl tracking-tight sm:text-6xl" />
      <p className="text-xs text-muted-foreground">四芒星以随机位置、延迟与生命周期在文字周围持续闪烁。</p>
    </div>
  );
}
