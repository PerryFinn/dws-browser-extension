import type { MuseumExhibitId } from "../-types";

interface ExhibitCoverProps {
  id: MuseumExhibitId;
}

const COVER_FRAME_CLASS =
  "relative flex h-40 w-full items-center justify-center overflow-hidden border-b border-input/80 select-none";

export function ExhibitCover({ id }: ExhibitCoverProps) {
  switch (id) {
    case "intent-rule-card":
      return (
        <div className={`${COVER_FRAME_CLASS} bg-[#f4f4f6]`} aria-hidden="true">
          <div className="w-58 rounded-2xl border border-neutral-200/90 bg-white p-3 shadow-sm motion-safe:transition-transform motion-safe:duration-300 group-hover:-translate-y-0.5">
            <div className="mb-1.5 flex items-center justify-between text-[9px] font-medium text-neutral-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-[#1a9944]" />
                <span>On, watching 2 sources</span>
              </span>
              <span className="font-mono text-[8.5px] tabular-nums text-neutral-400">4:59</span>
            </div>

            <p className="m-0 text-[9.5px] leading-[14px] text-neutral-700">
              From <span className="rounded bg-[#e5eeff] px-1 py-0.5 font-medium text-[#253f94]">website form</span> add
              to <span className="rounded bg-[#e2f2e6] px-1 py-0.5 font-medium text-[#24693c]">Leads</span> if over
              $10k.
            </p>

            <div className="mt-2 space-y-1.5 border-t border-neutral-100 pt-2 text-[9px]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-neutral-400">Pulls from</span>
                <div className="flex items-center gap-1">
                  <span className="inline-flex items-center gap-1 rounded bg-[#e5eeff] px-1.5 py-0.5 font-medium text-[#253f94]">
                    <span className="size-1.5 rounded-[2px] bg-[#2257e6]" />
                    Website
                  </span>
                  <span className="rounded bg-[#e5eeff] px-1.5 py-0.5 font-medium text-[#253f94]">sales@</span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-neutral-400">Only when</span>
                <span className="rounded bg-[#efeef1] px-1.5 py-0.5 font-medium text-neutral-800">
                  Deal size &gt; $10k ▾
                </span>
              </div>
            </div>
          </div>
        </div>
      );

    case "flight-check-in":
      return (
        <div className={`${COVER_FRAME_CLASS} bg-[#f2f3f5]`} aria-hidden="true">
          <div className="w-56 rounded-2xl border border-neutral-200/90 bg-white p-3.5 shadow-sm motion-safe:transition-transform motion-safe:duration-300 group-hover:-translate-y-0.5">
            <div className="mb-2 flex items-center justify-between text-[9px] font-medium text-neutral-400">
              <span>Check-in</span>
              <span className="font-mono text-neutral-800">FLIGHT 208</span>
            </div>
            <div className="relative rounded-xl bg-neutral-100 px-3 py-2.5">
              <div className="flex items-center justify-between font-mono text-sm font-bold text-neutral-900">
                <span>JFK</span>
                <span className="mx-2 h-px flex-1 border-t border-dashed border-neutral-300" />
                <span>LIS</span>
              </div>
              <div className="mt-2 flex items-center justify-between text-[9px] text-neutral-500">
                <span>14A · GATE B12</span>
                <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-emerald-700">Ready</span>
              </div>
            </div>
            <div className="mt-2.5 flex items-center gap-1.5">
              <span className="h-1.5 flex-1 rounded-full bg-neutral-900" />
              <span className="h-1.5 flex-1 rounded-full bg-neutral-900" />
              <span className="h-1.5 flex-1 rounded-full bg-neutral-200" />
            </div>
          </div>
        </div>
      );

    case "expandable":
      return (
        <div
          className={`${COVER_FRAME_CLASS} bg-[#fafafa] bg-[radial-gradient(#d4d4d8_1px,transparent_1px)] bg-size-[14px_14px]`}
          aria-hidden="true"
        >
          <div className="w-52 rounded-xl border border-neutral-200 bg-white p-3 shadow-xs motion-safe:transition-transform motion-safe:duration-300 group-hover:-translate-y-0.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="size-2.5 rounded-full bg-sky-500" />
                <span className="h-2.5 w-20 rounded bg-neutral-800" />
              </div>
              <span className="rounded-md bg-neutral-100 px-1.5 py-0.5 text-[9px] font-medium text-neutral-500">
                Expand
              </span>
            </div>
            <div className="mt-2.5 space-y-1.5 border-t border-neutral-100 pt-2.5">
              <div className="h-2 w-full rounded bg-neutral-200" />
              <div className="h-2 w-4/5 rounded bg-neutral-200" />
              <div className="h-2 w-3/5 rounded bg-neutral-100" />
            </div>
          </div>
        </div>
      );

    case "family-button":
      return (
        <div
          className={`${COVER_FRAME_CLASS} bg-[#fafafa] bg-[radial-gradient(#d4d4d8_1px,transparent_1px)] bg-size-[14px_14px]`}
          aria-hidden="true"
        >
          <div className="flex items-end gap-4">
            <div className="flex size-14 items-center justify-center rounded-[18px] bg-linear-to-b from-neutral-800 to-neutral-950 shadow-md motion-safe:transition-transform motion-safe:duration-300 group-hover:scale-105">
              <div className="flex size-9 items-center justify-center rounded-full bg-neutral-200 text-lg font-semibold text-neutral-900">
                +
              </div>
            </div>
            <div className="flex h-24 w-28 flex-col justify-between rounded-[18px] border border-neutral-200 bg-white p-2.5 shadow-sm">
              <div className="space-y-1.5">
                <div className="h-2 w-16 rounded bg-neutral-200" />
                <div className="h-2 w-20 rounded bg-neutral-100" />
                <div className="h-2 w-12 rounded bg-neutral-100" />
              </div>
              <div className="mx-auto flex size-6 items-center justify-center rounded-full bg-neutral-200 text-[10px] font-semibold text-neutral-700">
                ×
              </div>
            </div>
          </div>
        </div>
      );

    case "link-preview":
      return (
        <div
          className={`${COVER_FRAME_CLASS} bg-[#fafafa] bg-[radial-gradient(#d4d4d8_1px,transparent_1px)] bg-size-[14px_14px]`}
          aria-hidden="true"
        >
          <div className="flex flex-col items-center gap-2.5">
            <div className="w-40 -rotate-2 rounded-lg border border-neutral-200 bg-white p-2 shadow-md motion-safe:transition-transform motion-safe:duration-300 group-hover:rotate-0">
              <div className="h-12 rounded-md bg-linear-to-br from-indigo-500 via-sky-500 to-cyan-400" />
              <div className="mt-1.5 h-1.5 w-20 rounded bg-neutral-200" />
            </div>
            <div className="flex items-center gap-1.5 text-xs text-neutral-500">
              <span>Hover</span>
              <span className="font-semibold text-neutral-900 underline decoration-dotted underline-offset-4">
                Breeze Docs
              </span>
            </div>
          </div>
        </div>
      );

    case "animated-tooltip":
      return (
        <div
          className={`${COVER_FRAME_CLASS} bg-[#fafafa] bg-[radial-gradient(#d4d4d8_1px,transparent_1px)] bg-size-[14px_14px]`}
          aria-hidden="true"
        >
          <div className="flex flex-col items-center gap-2">
            <div className="rounded-md bg-neutral-950 px-2.5 py-1 text-center shadow-md motion-safe:transition-transform motion-safe:duration-300 group-hover:-translate-y-0.5">
              <div className="text-[10px] font-semibold text-white">Lin Chen</div>
              <div className="text-[8px] text-neutral-300">Design Engineer</div>
            </div>
            <div className="flex items-center pr-3">
              {[
                { label: "LC", bg: "bg-indigo-500" },
                { label: "MY", bg: "bg-emerald-500" },
                { label: "ZW", bg: "bg-amber-500" },
                { label: "SL", bg: "bg-rose-500" }
              ].map((item) => (
                <span
                  key={item.label}
                  className={`-mr-3 flex size-10 items-center justify-center rounded-full border-2 border-white text-[10px] font-semibold text-white shadow-xs ${item.bg}`}
                >
                  {item.label}
                </span>
              ))}
            </div>
          </div>
        </div>
      );

    case "background-beams-with-collision":
      return (
        <div
          className={`${COVER_FRAME_CLASS} bg-linear-to-b from-neutral-950 via-neutral-900 to-neutral-800`}
          aria-hidden="true"
        >
          <svg viewBox="0 0 280 160" aria-hidden="true" className="absolute inset-0 size-full">
            <defs>
              <linearGradient id="cover-beam" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#6366f1" stopOpacity="0" />
                <stop offset="60%" stopColor="#a855f7" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#818cf8" stopOpacity="1" />
              </linearGradient>
            </defs>
            <rect x="44" y="16" width="2" height="58" rx="1" fill="url(#cover-beam)" />
            <rect x="112" y="42" width="2" height="74" rx="1" fill="url(#cover-beam)" />
            <rect x="186" y="10" width="2" height="48" rx="1" fill="url(#cover-beam)" />
            <rect x="234" y="54" width="2" height="82" rx="1" fill="url(#cover-beam)" />
            <ellipse cx="113" cy="148" rx="28" ry="4" fill="#818cf8" fillOpacity="0.45" />
            <ellipse cx="235" cy="148" rx="22" ry="3.5" fill="#a855f7" fillOpacity="0.4" />
          </svg>
          <span className="relative rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium tracking-wide text-neutral-100 backdrop-blur-xs">
            Collision Beams
          </span>
        </div>
      );

    case "sparkles-text":
      return (
        <div
          className={`${COVER_FRAME_CLASS} bg-neutral-950 bg-[radial-gradient(#27272a_1px,transparent_1px)] bg-size-[14px_14px]`}
          aria-hidden="true"
        >
          <div className="relative px-4 py-2">
            <svg viewBox="0 0 21 21" aria-hidden="true" className="absolute -top-1 left-1 size-4 text-[#9E7AFF]">
              <path fill="currentColor" d="M10.5 0l2.2 7.8L20.5 10l-7.8 2.2-2.2 7.8-2.2-7.8L.5 10l7.8-2.2z" />
            </svg>
            <svg
              viewBox="0 0 21 21"
              aria-hidden="true"
              className="absolute -right-0.5 bottom-0 size-3.5 text-[#FE8BBB]"
            >
              <path fill="currentColor" d="M10.5 0l2.2 7.8L20.5 10l-7.8 2.2-2.2 7.8-2.2-7.8L.5 10l7.8-2.2z" />
            </svg>
            <svg viewBox="0 0 21 21" aria-hidden="true" className="absolute top-0 right-5 size-2.5 text-[#FE8BBB]/80">
              <path fill="currentColor" d="M10.5 0l2.2 7.8L20.5 10l-7.8 2.2-2.2 7.8-2.2-7.8L.5 10l7.8-2.2z" />
            </svg>
            <span className="text-2xl font-bold tracking-tight text-white">Breeze UI</span>
          </div>
        </div>
      );

    case "text-generate-effect":
      return (
        <div
          className={`${COVER_FRAME_CLASS} bg-[#fafafa] bg-[radial-gradient(#d4d4d8_1px,transparent_1px)] bg-size-[14px_14px]`}
          aria-hidden="true"
        >
          <div className="flex flex-wrap justify-center gap-x-1.5 gap-y-1 px-8 text-base font-bold tracking-tight">
            <span className="text-neutral-950">Craft</span>
            <span className="text-neutral-800">motion</span>
            <span className="text-neutral-600">with</span>
            <span className="text-neutral-400 blur-[0.5px]">stagger</span>
            <span className="text-neutral-300 blur-[1px]">clarity</span>
          </div>
        </div>
      );
  }
}
