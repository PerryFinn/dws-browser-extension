import { useEffect, useRef } from "react";
import { FlightCheckIn, type FlightCheckInHandle } from "@/components/complex-ui/flight-check-in";
import type { MuseumDemoProps } from "../-types";

export default function FlightCheckInDemo({ registerReset }: MuseumDemoProps) {
  const checkInRef = useRef<FlightCheckInHandle>(null);

  useEffect(() => {
    registerReset?.(() => checkInRef.current?.reset());
    return () => registerReset?.(null);
  }, [registerReset]);

  return (
    <div className="flex w-full flex-col items-center gap-4">
      <FlightCheckIn ref={checkInRef} />
      <p className="text-center text-xs text-muted-foreground">
        支持护照 MRZ 扫描、方向键选座、行李称重与 Wallet 入袋；点击右上角「重置」体验模糊过渡重置。
      </p>
    </div>
  );
}
