import { Fragment, type KeyboardEvent, useMemo, useRef, useState } from "react";
import { cn } from "@/utils";
import { groupSeatsByRow } from "./constants";
import type { SeatDefinition } from "./types";

interface SeatPickerProps {
  seats: readonly SeatDefinition[];
  /** 已选中的座位号 */
  selectedSeatId: string | null;
  /** 选中飞出过程中锁定交互 */
  disabled?: boolean;
  /** 选中可用座位时触发，附带该座位按钮的 DOMRect 用于胶囊起飞 */
  onSelectSeat: (seat: SeatDefinition, buttonRect: DOMRect) => void;
}

/**
 * 3 排 × 6 列客舱选座网格（A–C | aisle | D–F），
 * 使用语义化 fieldset + 原生 button（aria-pressed）与 roving tabindex，方向键仅移动焦点而不误提交，单个座位满足 ≥24×24 CSS px 点击热区。
 */
export function SeatPicker({ seats, selectedSeatId, disabled = false, onSelectSeat }: SeatPickerProps) {
  const rows = useMemo(() => groupSeatsByRow(seats), [seats]);
  const availableSeats = useMemo(() => seats.filter((seat) => !seat.occupied), [seats]);
  const [focusedSeatId, setFocusedSeatId] = useState<string | null>(() => availableSeats[0]?.id ?? null);
  const buttonRefs = useRef(new Map<string, HTMLButtonElement | null>());

  const activeTabSeatId = selectedSeatId ?? focusedSeatId ?? availableSeats[0]?.id ?? null;

  const focusSeatByIndex = (index: number) => {
    if (availableSeats.length === 0) return;
    const wrapped = (index + availableSeats.length) % availableSeats.length;
    const nextSeat = availableSeats[wrapped];
    if (!nextSeat) return;
    setFocusedSeatId(nextSeat.id);
    buttonRefs.current.get(nextSeat.id)?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, seatId: string) => {
    const currentIndex = availableSeats.findIndex((item) => item.id === seatId);
    if (currentIndex === -1) return;

    switch (event.key) {
      case "ArrowRight":
      case "ArrowDown":
        event.preventDefault();
        focusSeatByIndex(currentIndex + 1);
        break;
      case "ArrowLeft":
      case "ArrowUp":
        event.preventDefault();
        focusSeatByIndex(currentIndex - 1);
        break;
      case "Home":
        event.preventDefault();
        focusSeatByIndex(0);
        break;
      case "End":
        event.preventDefault();
        focusSeatByIndex(availableSeats.length - 1);
        break;
      default:
        break;
    }
  };

  return (
    <div className="pt-[12px]">
      <fieldset className="m-0 flex flex-col gap-[6px] border-0 p-0">
        <legend className="sr-only">Select a seat</legend>
        {rows.map(({ row, seats: rowSeats }, rowIndex) => {
          const isMiddleRow = rowIndex === Math.floor(rows.length / 2);
          return (
            <div key={row} className="flex items-center">
              <span
                aria-hidden="true"
                className="mr-[10px] w-[26px] shrink-0 text-center font-mono text-[11px] leading-none text-[#8d9299] tabular-nums"
              >
                {row}
              </span>
              <div className="flex items-center gap-[6px]">
                {rowSeats.map((seat) => {
                  const isSelected = selectedSeatId === seat.id;
                  const isAfterC = seat.column === "C";
                  const isFocusable = !seat.occupied && !disabled && activeTabSeatId === seat.id;

                  return (
                    <Fragment key={seat.id}>
                      <button
                        ref={(node) => {
                          buttonRefs.current.set(seat.id, node);
                        }}
                        type="button"
                        aria-pressed={isSelected}
                        aria-label={
                          seat.occupied
                            ? `Seat ${seat.id}, ${seat.position}, occupied`
                            : `Seat ${seat.id}, ${seat.position}`
                        }
                        disabled={seat.occupied || disabled}
                        tabIndex={isFocusable ? 0 : -1}
                        onFocus={() => {
                          if (!seat.occupied) setFocusedSeatId(seat.id);
                        }}
                        onKeyDown={(event) => handleKeyDown(event, seat.id)}
                        onClick={(event) => {
                          if (seat.occupied || disabled) return;
                          onSelectSeat(seat, event.currentTarget.getBoundingClientRect());
                        }}
                        className={cn(
                          "fci-focus-ring flex h-[24px] w-[30px] items-center justify-center rounded-[7px] text-[10px] font-semibold leading-none tracking-[-0.02em] transition-colors duration-150",
                          seat.occupied && "cursor-not-allowed bg-[#e8ebee]",
                          !seat.occupied &&
                            !isSelected &&
                            "border border-[#dfe3e7] bg-white hover:border-[#9aa0a8] active:scale-[0.96]",
                          isSelected && "border border-[#0e1217] bg-[#0e1217] text-white"
                        )}
                      >
                        {isSelected ? seat.id : null}
                      </button>
                      {isAfterC && (
                        <span
                          aria-hidden="true"
                          className="w-[42px] shrink-0 text-center font-mono text-[10.5px] leading-none text-[#8d9299]"
                        >
                          {isMiddleRow ? "aisle" : ""}
                        </span>
                      )}
                    </Fragment>
                  );
                })}
              </div>
            </div>
          );
        })}
      </fieldset>
    </div>
  );
}
