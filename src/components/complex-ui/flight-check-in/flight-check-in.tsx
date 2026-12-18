import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "framer-motion";
import { Armchair, Check, IdCard, Luggage, Wallet } from "lucide-react";
import { forwardRef, useCallback, useEffect, useId, useImperativeHandle, useMemo, useRef, useState } from "react";
import { cn } from "@/utils";
import { BaggagePicker } from "./baggage-picker";
import { BoardingPass, type BoardingPassSlotRefs } from "./boarding-pass";
import {
  computeRemainingCount,
  computeWindowSeatsLeft,
  DEFAULT_BAGGAGE_CONFIG,
  DEFAULT_FLIGHT,
  DEFAULT_PASSENGER,
  DEFAULT_SEAT_CONFIG,
  EASE_OUT_EXPO,
  formatBagSummary,
  getNextOpenStep,
  TIMINGS
} from "./constants";
import { FlyingOverlay } from "./flying-overlay";
import { PassportScanner } from "./passport-scanner";
import { SeatPicker } from "./seat-picker";
import { SlotText } from "./slot-text";
import { StepCard } from "./step-card";
import type {
  BoardingPassSlotKey,
  CheckInResult,
  CheckInStepId,
  FlightCheckInHandle,
  FlightCheckInProps,
  FlyingPassPayload,
  FlyingPillPayload,
  PassportStatus,
  RectBox,
  SeatDefinition
} from "./types";
import "./flight-check-in.css";

type WalletState = "idle" | "flying" | "added";

function toRelativeRect(rect: DOMRect | null | undefined, root: HTMLElement | null): RectBox | null {
  if (!rect || !root) return null;
  const base = root.getBoundingClientRect();
  if (base.width <= 0 || base.height <= 0 || rect.width <= 0 || rect.height <= 0) return null;
  const scaleX = root.offsetWidth > 0 ? base.width / root.offsetWidth : 1;
  const scaleY = root.offsetHeight > 0 ? base.height / root.offsetHeight : 1;
  return {
    left: (rect.left - base.left) / scaleX,
    top: (rect.top - base.top) / scaleY,
    width: rect.width / scaleX,
    height: rect.height / scaleY
  };
}

/**
 * 航班值机交互卡片：完整复刻护照 MRZ 扫描解码、选座、托运行李称重、
 * 胶囊抛物线飞入登机牌槽位、条形码逐条生长、登机牌幽灵缩放入 Wallet 及模糊重置动效。
 */
export const FlightCheckIn = forwardRef<FlightCheckInHandle, FlightCheckInProps>(function FlightCheckIn(
  {
    flight = DEFAULT_FLIGHT,
    passenger = DEFAULT_PASSENGER,
    seatConfig = DEFAULT_SEAT_CONFIG,
    baggageConfig = DEFAULT_BAGGAGE_CONFIG,
    lang = "en",
    autoResetDelayMs = null,
    onCheckInComplete,
    onAddToWallet,
    onProgressChange,
    className
  },
  ref
) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const baseId = useId();
  const headingId = `${baseId}-heading`;
  const passportPanelId = `${baseId}-passport-panel`;
  const seatPanelId = `${baseId}-seat-panel`;
  const bagPanelId = `${baseId}-bag-panel`;

  const [expandedStep, setExpandedStep] = useState<CheckInStepId | null>(null);
  const [passportStatus, setPassportStatus] = useState<PassportStatus>("idle");
  const [passportHighlighted, setPassportHighlighted] = useState(false);

  const [selectedSeatId, setSelectedSeatId] = useState<string | null>(null);
  const [seatConfirmed, setSeatConfirmed] = useState(false);

  const [bagCount, setBagCount] = useState(0);
  const [bagDirection, setBagDirection] = useState<"up" | "down">("up");
  const [bagCommitted, setBagCommitted] = useState(false);
  const [bagConfirmed, setBagConfirmed] = useState(false);
  const [bagSkipped, setBagSkipped] = useState(false);
  const [pendingBagLabel, setPendingBagLabel] = useState(() => formatBagSummary(1, baggageConfig.unitWeightKg));

  const [completedSteps, setCompletedSteps] = useState<Set<CheckInStepId>>(() => new Set());
  const [dismissedSteps, setDismissedSteps] = useState<Set<CheckInStepId>>(() => new Set());

  const [landedPassenger, setLandedPassenger] = useState<string | null>(null);
  const [landedSeat, setLandedSeat] = useState<string | null>(null);
  const [landedBag, setLandedBag] = useState<string | null>(null);

  const [showBarcode, setShowBarcode] = useState(false);
  const [showWalletAction, setShowWalletAction] = useState(false);
  const [walletState, setWalletState] = useState<WalletState>("idle");
  const [isResetting, setIsResetting] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  const [flyingPills, setFlyingPills] = useState<FlyingPillPayload[]>([]);
  const [flyingPass, setFlyingPass] = useState<FlyingPassPayload | null>(null);

  const cardRef = useRef<HTMLElement | null>(null);
  const boardingPassRef = useRef<HTMLDivElement | null>(null);
  const walletButtonRef = useRef<HTMLButtonElement | null>(null);
  const nameHighlightRef = useRef<HTMLSpanElement | null>(null);
  const bagPillAnchorRef = useRef<HTMLSpanElement | null>(null);
  const bagRowRef = useRef<HTMLDivElement | null>(null);
  const stepCardRefs = useRef<Record<CheckInStepId, HTMLDivElement | null>>({
    passport: null,
    seat: null,
    bag: null
  });

  const passengerSlotRef = useRef<HTMLSpanElement | null>(null);
  const seatSlotRef = useRef<HTMLSpanElement | null>(null);
  const bagSlotRef = useRef<HTMLSpanElement | null>(null);
  const slotRefs = useMemo<BoardingPassSlotRefs>(
    () => ({
      passenger: passengerSlotRef,
      seat: seatSlotRef,
      bag: bagSlotRef
    }),
    []
  );

  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const bagCommitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlightStepsRef = useRef<Set<CheckInStepId>>(new Set());
  const completedStepsRef = useRef<Set<CheckInStepId>>(new Set());
  const bagCountRef = useRef(0);
  const bagHasIncrementedRef = useRef(false);
  const walletStateRef = useRef<WalletState>("idle");
  const isResettingRef = useRef(false);
  const lastInputWasKeyboardRef = useRef(false);
  const pillSeqRef = useRef(0);
  const resultRef = useRef<CheckInResult>({
    passengerName: passenger.fullName,
    seatId: "",
    bagCount: 0,
    bagWeightKg: 0,
    bagSummary: "None"
  });

  const onCheckInCompleteRef = useRef(onCheckInComplete);
  onCheckInCompleteRef.current = onCheckInComplete;
  const onAddToWalletRef = useRef(onAddToWallet);
  onAddToWalletRef.current = onAddToWallet;

  const schedule = useCallback((fn: () => void, delayMs: number) => {
    const id = setTimeout(() => {
      timersRef.current.delete(id);
      fn();
    }, delayMs);
    timersRef.current.add(id);
    return id;
  }, []);

  const cancelBagCommitTimer = useCallback(() => {
    if (bagCommitTimerRef.current !== null) {
      clearTimeout(bagCommitTimerRef.current);
      timersRef.current.delete(bagCommitTimerRef.current);
      bagCommitTimerRef.current = null;
    }
  }, []);

  const clearAllTimers = useCallback(() => {
    for (const id of timersRef.current) {
      clearTimeout(id);
    }
    timersRef.current.clear();
    bagCommitTimerRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      clearAllTimers();
    };
  }, [clearAllTimers]);

  const remainingCount = computeRemainingCount(completedSteps);
  const hasProgress =
    expandedStep !== null ||
    passportStatus !== "idle" ||
    selectedSeatId !== null ||
    bagCount > 0 ||
    completedSteps.size > 0 ||
    walletState !== "idle";

  useEffect(() => {
    onProgressChange?.({
      hasProgress,
      isComplete: remainingCount === 0,
      addedToWallet: walletState === "added"
    });
  }, [hasProgress, onProgressChange, remainingCount, walletState]);

  const seatSubtitle = useMemo(() => {
    if (seatConfig.subtitle) return seatConfig.subtitle;
    return `Window seats left: ${computeWindowSeatsLeft(seatConfig.seats)}`;
  }, [seatConfig.seats, seatConfig.subtitle]);

  const focusNextInteractive = useCallback((step: CheckInStepId | "wallet") => {
    if (!lastInputWasKeyboardRef.current) return;
    if (step === "wallet") {
      walletButtonRef.current?.focus();
      return;
    }
    const container = stepCardRefs.current[step];
    if (!container) return;
    const selector =
      step === "seat"
        ? "button[aria-pressed]:not(:disabled)"
        : step === "bag"
          ? 'button[aria-label="Add checked bag"]:not(:disabled)'
          : "button:not(:disabled)";
    const target = container.querySelector<HTMLElement>(selector);
    target?.focus();
  }, []);

  const applyImmediateReset = useCallback(() => {
    clearAllTimers();
    inFlightStepsRef.current.clear();
    completedStepsRef.current = new Set();
    bagCountRef.current = 0;
    bagHasIncrementedRef.current = false;
    walletStateRef.current = "idle";
    resultRef.current = {
      passengerName: passenger.fullName,
      seatId: "",
      bagCount: 0,
      bagWeightKg: 0,
      bagSummary: "None"
    };

    setExpandedStep(null);
    setPassportStatus("idle");
    setPassportHighlighted(false);
    setSelectedSeatId(null);
    setSeatConfirmed(false);
    setBagCount(0);
    setBagDirection("up");
    setBagCommitted(false);
    setBagConfirmed(false);
    setBagSkipped(false);
    setPendingBagLabel(formatBagSummary(1, baggageConfig.unitWeightKg));
    setCompletedSteps(new Set());
    setDismissedSteps(new Set());
    setLandedPassenger(null);
    setLandedSeat(null);
    setLandedBag(null);
    setShowBarcode(false);
    setShowWalletAction(false);
    setWalletState("idle");
    setFlyingPills([]);
    setFlyingPass(null);
    setAnnouncement("Check-in reset.");
  }, [baggageConfig.unitWeightKg, clearAllTimers, passenger.fullName]);

  const reset = useCallback(() => {
    if (isResettingRef.current) return;
    if (prefersReducedMotion) {
      applyImmediateReset();
      return;
    }
    clearAllTimers();
    isResettingRef.current = true;
    setIsResetting(true);
    schedule(() => {
      applyImmediateReset();
      schedule(() => {
        isResettingRef.current = false;
        setIsResetting(false);
      }, 30);
    }, TIMINGS.resetHalfMs);
  }, [applyImmediateReset, clearAllTimers, prefersReducedMotion, schedule]);

  useImperativeHandle(ref, () => ({ reset }), [reset]);

  const finalizeStepOnPass = useCallback(
    (step: CheckInStepId, label: string, restoreFocus: boolean) => {
      if (completedStepsRef.current.has(step)) return;
      const nextCompleted = new Set(completedStepsRef.current);
      nextCompleted.add(step);
      completedStepsRef.current = nextCompleted;
      setCompletedSteps(nextCompleted);

      if (step === "passport") {
        setLandedPassenger(label);
        setAnnouncement(`Passport verified for ${label}. ${computeRemainingCount(nextCompleted)} steps remaining.`);
      } else if (step === "seat") {
        setLandedSeat(label);
        setAnnouncement(`Seat ${label} selected. ${computeRemainingCount(nextCompleted)} steps remaining.`);
      } else {
        setLandedBag(label);
        const bagMsg = label === "None" ? "No checked bag." : `Checked bag ${label} added.`;
        setAnnouncement(`${bagMsg} ${computeRemainingCount(nextCompleted)} steps remaining.`);
      }

      if (nextCompleted.size === 3) {
        setShowBarcode(true);
        const finalResult = { ...resultRef.current };
        schedule(
          () => {
            setShowWalletAction(true);
            setAnnouncement(`You're checked in. Boarding at ${flight.boardingTime}. Add to Wallet is ready.`);
            onCheckInCompleteRef.current?.(finalResult);
            if (restoreFocus) {
              schedule(() => focusNextInteractive("wallet"), 60);
            }
          },
          prefersReducedMotion ? 0 : TIMINGS.completeToWalletRevealMs
        );
        return;
      }

      const nextOpen = getNextOpenStep(nextCompleted);
      if (nextOpen && nextOpen !== "passport" && !inFlightStepsRef.current.has(nextOpen)) {
        setExpandedStep(nextOpen);
        if (restoreFocus) {
          schedule(() => focusNextInteractive(nextOpen), prefersReducedMotion ? 20 : 120);
        }
      } else if (nextOpen === "passport" && restoreFocus) {
        schedule(() => focusNextInteractive("passport"), 40);
      }
    },
    [flight.boardingTime, focusNextInteractive, prefersReducedMotion, schedule]
  );

  const launchPillFlight = useCallback(
    ({
      step,
      slot,
      label,
      fromRect,
      onStatusFlip
    }: {
      step: CheckInStepId;
      slot: BoardingPassSlotKey;
      label: string;
      fromRect: DOMRect | null;
      onStatusFlip: () => void;
    }) => {
      const root = cardRef.current;
      const targetEl = slotRefs[slot].current;
      const from = toRelativeRect(fromRect, root);
      const to = toRelativeRect(targetEl?.getBoundingClientRect(), root);
      const stepHadFocus =
        typeof document !== "undefined" && Boolean(stepCardRefs.current[step]?.contains(document.activeElement));

      if (prefersReducedMotion || !from || !to) {
        onStatusFlip();
        setDismissedSteps((prev) => new Set(prev).add(step));
        finalizeStepOnPass(step, label, stepHadFocus);
        return;
      }

      pillSeqRef.current += 1;
      const payload: FlyingPillPayload = {
        id: pillSeqRef.current,
        slot,
        label,
        from,
        to,
        holdBeforeMs: TIMINGS.pillHoldBeforeMs,
        flightMs: TIMINGS.pillFlightMs,
        holdAfterMs: TIMINGS.pillHoldAfterMs,
        fadeMs: TIMINGS.pillFadeMs
      };
      setFlyingPills((prev) => [...prev, payload]);

      schedule(onStatusFlip, TIMINGS.pillToStatusMs);

      schedule(() => {
        setDismissedSteps((prev) => new Set(prev).add(step));
      }, TIMINGS.pillHoldBeforeMs + TIMINGS.pillToDismissOffsetMs);

      schedule(
        () => {
          finalizeStepOnPass(step, label, stepHadFocus);
        },
        TIMINGS.pillHoldBeforeMs + TIMINGS.pillFlightMs + TIMINGS.pillToLandOffsetMs
      );
    },
    [finalizeStepOnPass, prefersReducedMotion, schedule, slotRefs]
  );

  const handlePillComplete = useCallback((id: number) => {
    setFlyingPills((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleStartPassportScan = useCallback(() => {
    if (passportStatus !== "idle" || inFlightStepsRef.current.has("passport")) return;
    setExpandedStep("passport");
    setPassportStatus("reading");
    setPassportHighlighted(false);
    setAnnouncement("Reading passport photo page.");
  }, [passportStatus]);

  const handlePassportSweepEnd = useCallback(() => {
    if (inFlightStepsRef.current.has("passport")) return;
    inFlightStepsRef.current.add("passport");
    setPassportHighlighted(true);
    resultRef.current.passengerName = passenger.fullName;

    const triggerFlight = () => {
      const highlightRect = nameHighlightRef.current?.getBoundingClientRect() ?? null;
      launchPillFlight({
        step: "passport",
        slot: "passenger",
        label: passenger.fullName,
        fromRect: highlightRect,
        onStatusFlip: () => setPassportStatus("verified")
      });
    };

    if (prefersReducedMotion) {
      schedule(triggerFlight, 120);
    } else {
      schedule(triggerFlight, TIMINGS.passportHighlightToPillMs);
    }
  }, [launchPillFlight, passenger.fullName, prefersReducedMotion, schedule]);

  const handleSelectSeat = useCallback(
    (seat: SeatDefinition, buttonRect: DOMRect) => {
      if (seat.occupied || inFlightStepsRef.current.has("seat") || completedStepsRef.current.has("seat")) return;
      inFlightStepsRef.current.add("seat");
      setSelectedSeatId(seat.id);
      resultRef.current.seatId = seat.id;

      // 略等一帧让深色座位态绘制完成再弹出飞行胶囊
      schedule(
        () => {
          launchPillFlight({
            step: "seat",
            slot: "seat",
            label: seat.id,
            fromRect: buttonRect,
            onStatusFlip: () => setSeatConfirmed(true)
          });
        },
        prefersReducedMotion ? 0 : 20
      );
    },
    [launchPillFlight, prefersReducedMotion, schedule]
  );

  const commitBaggage = useCallback(
    (finalCount: number, skipped = false) => {
      if (inFlightStepsRef.current.has("bag") || completedStepsRef.current.has("bag")) return;
      cancelBagCommitTimer();
      inFlightStepsRef.current.add("bag");
      setBagCommitted(true);
      setBagSkipped(skipped);

      const totalWeight = finalCount * baggageConfig.unitWeightKg;
      const summary = formatBagSummary(finalCount, baggageConfig.unitWeightKg);
      setPendingBagLabel(summary);
      resultRef.current.bagCount = finalCount;
      resultRef.current.bagWeightKg = Number(totalWeight.toFixed(1));
      resultRef.current.bagSummary = summary;

      const anchorRect =
        bagPillAnchorRef.current?.getBoundingClientRect() ?? bagRowRef.current?.getBoundingClientRect() ?? null;

      schedule(() => {
        launchPillFlight({
          step: "bag",
          slot: "bag",
          label: summary,
          fromRect: anchorRect,
          onStatusFlip: () => setBagConfirmed(true)
        });
      }, 0);
    },
    [baggageConfig.unitWeightKg, cancelBagCommitTimer, launchPillFlight, schedule]
  );

  const handleBagCountChange = useCallback(
    (nextCount: number) => {
      if (bagCommitted || inFlightStepsRef.current.has("bag")) return;
      const clamped = Math.max(0, Math.min(baggageConfig.maxBags, nextCount));
      const prev = bagCountRef.current;
      if (clamped === prev) return;

      bagCountRef.current = clamped;
      setBagDirection(clamped > prev ? "up" : "down");
      setBagCount(clamped);
      setPendingBagLabel(formatBagSummary(Math.max(1, clamped), baggageConfig.unitWeightKg));
      cancelBagCommitTimer();

      if (clamped === 0) return;

      const delay = bagHasIncrementedRef.current ? TIMINGS.bagAdjustCommitMs : TIMINGS.bagAutoCommitMs;
      bagHasIncrementedRef.current = true;
      bagCommitTimerRef.current = schedule(
        () => {
          bagCommitTimerRef.current = null;
          commitBaggage(bagCountRef.current, false);
        },
        prefersReducedMotion ? 160 : delay
      );
    },
    [
      bagCommitted,
      baggageConfig.maxBags,
      baggageConfig.unitWeightKg,
      cancelBagCommitTimer,
      commitBaggage,
      prefersReducedMotion,
      schedule
    ]
  );

  const handleBagOptionalClick = useCallback(() => {
    if (bagCommitted || inFlightStepsRef.current.has("bag")) return;
    if (expandedStep !== "bag") {
      setExpandedStep("bag");
      return;
    }
    if (bagCountRef.current === 0) {
      commitBaggage(0, true);
    }
  }, [bagCommitted, commitBaggage, expandedStep]);

  const handleAddToWallet = useCallback(() => {
    if (walletStateRef.current !== "idle") return;
    walletStateRef.current = "flying";
    setWalletState("flying");

    const finalResult = { ...resultRef.current };
    const from = toRelativeRect(boardingPassRef.current?.getBoundingClientRect(), cardRef.current);
    const to = toRelativeRect(walletButtonRef.current?.getBoundingClientRect(), cardRef.current);

    if (prefersReducedMotion || !from || !to) {
      walletStateRef.current = "added";
      setWalletState("added");
      setAnnouncement("Boarding pass added to Wallet.");
      onAddToWalletRef.current?.(finalResult);
      if (typeof autoResetDelayMs === "number" && autoResetDelayMs >= 0) {
        schedule(reset, autoResetDelayMs);
      }
      return;
    }

    pillSeqRef.current += 1;
    setFlyingPass({ id: pillSeqRef.current, from, to });

    schedule(() => {
      walletStateRef.current = "added";
      setWalletState("added");
      setAnnouncement("Boarding pass added to Wallet.");
      onAddToWalletRef.current?.(finalResult);
      if (typeof autoResetDelayMs === "number" && autoResetDelayMs >= 0) {
        schedule(reset, autoResetDelayMs);
      }
    }, TIMINGS.walletFlightToGreenMs);
  }, [autoResetDelayMs, prefersReducedMotion, reset, schedule]);

  const handlePassComplete = useCallback((id: number) => {
    setFlyingPass((prev) => (prev?.id === id ? null : prev));
  }, []);

  const toggleStep = useCallback(
    (step: CheckInStepId) => {
      if (step === "passport") {
        handleStartPassportScan();
        return;
      }
      if (inFlightStepsRef.current.has(step) || completedStepsRef.current.has(step)) return;
      setExpandedStep((prev) => (prev === step ? null : step));
    },
    [handleStartPassportScan]
  );

  const passportTrailing = (
    <SlotText
      contentKey={passportStatus}
      duration={0.22}
      className="h-[38px] p-[4px] -m-[4px] min-w-[88px] justify-end"
      itemClassName="justify-end"
    >
      {passportStatus === "idle" && (
        <button
          type="button"
          onClick={handleStartPassportScan}
          className="fci-focus-ring inline-flex h-[30px] min-w-[84px] items-center justify-center rounded-full bg-[#0e1217] px-[22px] text-[12.5px] font-medium leading-none text-white transition-[transform,background-color] duration-150 hover:bg-[#1d232b] active:scale-[0.97]"
        >
          Scan
        </button>
      )}
      {passportStatus === "reading" && (
        <span className="inline-flex items-center gap-[6px] pr-[10px] text-[12px] font-normal leading-none text-[#2b6eff]">
          <span aria-hidden="true" className="fci-reading-dot size-[5.5px] rounded-full bg-[#2b6eff]" />
          Reading
        </span>
      )}
      {passportStatus === "verified" && (
        <span className="inline-flex items-center gap-[5px] pr-[10px] text-[12px] font-medium leading-none text-[#15986a]">
          <Check aria-hidden="true" className="size-[13px]" strokeWidth={2.25} />
          Verified
        </span>
      )}
    </SlotText>
  );

  const seatTrailing = (
    <SlotText
      contentKey={seatConfirmed ? `seat-${selectedSeatId}` : "pick"}
      duration={0.2}
      className="h-[32px] p-[4px] -m-[4px] min-w-[60px] justify-end"
      itemClassName="justify-end"
    >
      {seatConfirmed && selectedSeatId ? (
        <span className="inline-flex items-center gap-[5px] pr-[10px] text-[12px] font-medium leading-none text-[#15986a]">
          <Check aria-hidden="true" className="size-[13px]" strokeWidth={2.25} />
          {selectedSeatId}
        </span>
      ) : (
        <button
          type="button"
          disabled={Boolean(selectedSeatId)}
          onClick={() => toggleStep("seat")}
          aria-expanded={expandedStep === "seat"}
          aria-controls={seatPanelId}
          className="fci-focus-ring rounded-[6px] py-[4px] pr-[10px] pl-[4px] text-[12px] font-normal leading-none text-[#70757c] transition-colors duration-150 hover:text-[#0e1217] disabled:pointer-events-none"
        >
          Pick one
        </button>
      )}
    </SlotText>
  );

  const bagTrailing = (
    <SlotText
      contentKey={bagConfirmed ? (bagSkipped ? "skipped" : "added") : "optional"}
      duration={0.2}
      className="h-[32px] p-[4px] -m-[4px] min-w-[64px] justify-end"
      itemClassName="justify-end"
    >
      {bagConfirmed ? (
        <span className="inline-flex items-center gap-[5px] pr-[10px] text-[12px] font-medium leading-none text-[#15986a]">
          <Check aria-hidden="true" className="size-[13px]" strokeWidth={2.25} />
          {bagSkipped ? "Skipped" : "Added"}
        </span>
      ) : (
        <button
          type="button"
          disabled={bagCommitted}
          onClick={handleBagOptionalClick}
          className="fci-focus-ring rounded-[6px] py-[4px] pr-[10px] pl-[4px] text-[12px] font-normal leading-none text-[#70757c] transition-colors duration-150 hover:text-[#0e1217] disabled:pointer-events-none"
        >
          Optional
        </button>
      )}
    </SlotText>
  );

  const hasVisibleSteps = dismissedSteps.size < 3;

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        initial={false}
        animate={isResetting ? { opacity: 0, filter: "blur(18px)" } : { opacity: 1, filter: "blur(0px)" }}
        transition={{ duration: prefersReducedMotion ? 0 : TIMINGS.resetHalfMs / 1000, ease: EASE_OUT_EXPO }}
        className={cn("w-full max-w-[440px]", className)}
      >
        <article
          ref={cardRef}
          lang={lang}
          aria-labelledby={headingId}
          onKeyDownCapture={() => {
            lastInputWasKeyboardRef.current = true;
          }}
          onPointerDownCapture={() => {
            lastInputWasKeyboardRef.current = false;
          }}
          className="relative w-full rounded-[28px] border border-[#0e1217]/[0.045] bg-[#fefefe] px-[22px] pt-[21px] pb-[20px] shadow-[0_10px_28px_-14px_rgba(14,18,23,0.12),0_2px_6px_-2px_rgba(14,18,23,0.04)]"
        >
          {/* 顶部元信息行 */}
          <header className="mb-[18px] flex items-center justify-between">
            <span className="text-[13px] font-normal leading-none tracking-[-0.005em] text-[#73767b]">Check-in</span>
            <span className="font-mono text-[11.5px] font-medium leading-none tracking-[0.03em] text-[#0a0c10]">
              FLIGHT {flight.flightNumber}
              <span aria-hidden="true" className="mx-[5px]">
                ·
              </span>
              {flight.dateLabel}
            </span>
          </header>

          {/* 登机牌卡片 */}
          <BoardingPass
            flight={flight}
            passengerName={landedPassenger}
            pendingPassengerLabel={passenger.fullName}
            seatId={landedSeat}
            pendingSeatLabel={selectedSeatId ?? "14A"}
            bagSummary={landedBag}
            pendingBagLabel={pendingBagLabel}
            showBarcode={showBarcode}
            containerRef={boardingPassRef}
            slotRefs={slotRefs}
          />

          {/* 居中状态标题与剩余步数 */}
          <div
            className={cn(
              "mt-[24px] text-center transition-[margin] duration-200",
              showWalletAction || hasVisibleSteps ? "mb-[18px]" : "mb-[2px]"
            )}
          >
            <h2 id={headingId} className="text-[22px] font-semibold leading-[1.2] tracking-[-0.025em] text-[#0e1217]">
              <SlotText contentKey={showWalletAction ? "checked-in" : "check-in"} duration={0.24} className="h-[27px]">
                {showWalletAction ? "You're checked in" : "Check in for your flight"}
              </SlotText>
            </h2>
            <p className="mt-[4px] flex items-center justify-center text-[12.5px] font-normal leading-[1.35] text-[#747675]">
              <SlotText
                contentKey={remainingCount}
                direction="up"
                duration={0.2}
                inline
                className="h-[17px] min-w-[0.72em] tabular-nums"
              >
                {remainingCount}
              </SlotText>
              <span>&nbsp;to go · boarding {flight.boardingTime}</span>
            </p>
          </div>

          {/* 三步可折叠流程列表 */}
          <div className={cn(hasVisibleSteps && "-mb-[9px]")}>
            <AnimatePresence initial={false}>
              {!dismissedSteps.has("passport") && (
                <StepCard
                  key="passport"
                  panelId={passportPanelId}
                  cardRef={(node) => {
                    stepCardRefs.current.passport = node;
                  }}
                  icon={<IdCard className="size-[16px]" strokeWidth={1.75} />}
                  title="Passport"
                  subtitle="Scan the photo page"
                  isExpanded={expandedStep === "passport"}
                  onHeaderClick={handleStartPassportScan}
                  headerDisabled={passportStatus !== "idle"}
                  trailing={passportTrailing}
                >
                  <PassportScanner
                    passenger={passenger}
                    status={passportStatus}
                    highlighted={passportHighlighted}
                    nameHighlightRef={nameHighlightRef}
                    onScanSweepEnd={handlePassportSweepEnd}
                  />
                </StepCard>
              )}

              {!dismissedSteps.has("seat") && (
                <StepCard
                  key="seat"
                  panelId={seatPanelId}
                  cardRef={(node) => {
                    stepCardRefs.current.seat = node;
                  }}
                  icon={<Armchair className="size-[16px]" strokeWidth={1.75} />}
                  title="Seat"
                  subtitle={seatSubtitle}
                  isExpanded={expandedStep === "seat"}
                  onHeaderClick={() => toggleStep("seat")}
                  headerDisabled={Boolean(selectedSeatId)}
                  trailing={seatTrailing}
                >
                  <SeatPicker
                    seats={seatConfig.seats}
                    selectedSeatId={selectedSeatId}
                    disabled={Boolean(selectedSeatId)}
                    onSelectSeat={handleSelectSeat}
                  />
                </StepCard>
              )}

              {!dismissedSteps.has("bag") && (
                <StepCard
                  key="bag"
                  panelId={bagPanelId}
                  cardRef={(node) => {
                    stepCardRefs.current.bag = node;
                    bagRowRef.current = node;
                  }}
                  icon={<Luggage className="size-[16px]" strokeWidth={1.75} />}
                  title="Checked bag"
                  subtitle={`Up to ${baggageConfig.includedWeightKg} kg included`}
                  isExpanded={expandedStep === "bag"}
                  onHeaderClick={() => toggleStep("bag")}
                  headerDisabled={bagCommitted}
                  trailing={bagTrailing}
                >
                  <BaggagePicker
                    config={baggageConfig}
                    count={bagCount}
                    direction={bagDirection}
                    locked={bagCommitted}
                    pillAnchorRef={bagPillAnchorRef}
                    onChangeCount={handleBagCountChange}
                  />
                </StepCard>
              )}
            </AnimatePresence>
          </div>

          {/* 完成后底部 Add to Wallet 主按钮 */}
          <AnimatePresence initial={false}>
            {showWalletAction && (
              <motion.div
                key="wallet-cta"
                initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0, y: 10 }}
                animate={{ opacity: 1, height: "auto", y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0.08 }
                    : {
                        height: { duration: 0.24, ease: EASE_OUT_EXPO },
                        opacity: { duration: 0.2, ease: "easeOut" },
                        y: { duration: 0.24, ease: EASE_OUT_EXPO }
                      }
                }
                className="overflow-hidden p-[4px] -m-[4px]"
              >
                <motion.button
                  ref={walletButtonRef}
                  type="button"
                  disabled={walletState !== "idle"}
                  onClick={handleAddToWallet}
                  whileTap={walletState === "idle" && !prefersReducedMotion ? { scale: 0.985 } : undefined}
                  animate={walletState === "added" && !prefersReducedMotion ? { scale: [1, 1.012, 1] } : { scale: 1 }}
                  transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
                  className={cn(
                    "fci-focus-ring-light flex h-[52px] w-full items-center justify-center rounded-full text-[14.5px] font-semibold leading-none tracking-[-0.01em] text-white transition-colors duration-250",
                    walletState === "added"
                      ? "cursor-default bg-[#15986a]"
                      : walletState === "flying"
                        ? "cursor-wait bg-[#0e1217]"
                        : "bg-[#0e1217] hover:bg-[#191f27]"
                  )}
                >
                  <SlotText
                    contentKey={walletState === "added" ? "added" : "add"}
                    duration={0.2}
                    className="h-[24px] w-full"
                    itemClassName="gap-[8px]"
                  >
                    {walletState === "added" ? (
                      <>
                        <Check aria-hidden="true" className="size-[16px]" strokeWidth={2.2} />
                        <span>Added to Wallet</span>
                      </>
                    ) : (
                      <>
                        <Wallet aria-hidden="true" className="size-[16px]" strokeWidth={1.8} />
                        <span>Add to Wallet</span>
                      </>
                    )}
                  </SlotText>
                </motion.button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* 飞行覆盖层（胶囊抛物线 + 幽灵登机牌入袋） */}
          <FlyingOverlay
            pills={flyingPills}
            onPillComplete={handlePillComplete}
            flyingPass={flyingPass}
            onPassComplete={handlePassComplete}
            flight={flight}
            passengerName={landedPassenger ?? passenger.fullName}
            seatId={landedSeat ?? selectedSeatId}
            bagSummary={landedBag ?? pendingBagLabel}
          />

          {/* 单一 polite 状态播报区 */}
          <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
            {announcement}
          </div>
        </article>
      </motion.div>
    </MotionConfig>
  );
});
