import { BackgroundBeamsWithCollision } from "@/components/complex-ui/background-beams-with-collision";

export default function BackgroundBeamsWithCollisionDemo() {
  return (
    <BackgroundBeamsWithCollision className="h-full min-h-[460px] w-full flex-col gap-3 px-6 text-center">
      <span className="relative z-10 rounded-full border border-neutral-300/80 bg-white/70 px-3 py-1 text-xs font-medium text-neutral-700 backdrop-blur-xs dark:border-white/15 dark:bg-white/5 dark:text-neutral-200">
        Breeze Visual Stage
      </span>
      <h2 className="relative z-10 max-w-xl text-3xl font-bold tracking-tight text-neutral-900 sm:text-4xl dark:text-white">
        Background Beams with Collision
      </h2>
      <p className="relative z-10 max-w-md text-sm text-neutral-600 dark:text-neutral-400">
        切换「居中 / 全宽」时会自动重新采样光束水平坐标；也可切换浅色与深色底观察渐变光效。
      </p>
    </BackgroundBeamsWithCollision>
  );
}
