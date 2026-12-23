import { describe, expect, test } from "vitest";
import {
  BARCODE_BARS,
  buildScrambledMrzLine,
  buildTicketPath,
  computeRemainingCount,
  computeWindowSeatsLeft,
  DEFAULT_PASSENGER,
  DEFAULT_SEATS,
  evaluateArcPoint,
  formatBagSummary,
  getNextOpenStep,
  groupSeatsByRow
} from "@/components/complex-ui/flight-check-in/constants";

describe("flight-check-in 纯函数与常量", () => {
  test("默认护照 MRZ 两行等长且姓名高亮范围合法", () => {
    expect(DEFAULT_PASSENGER.mrzLine1.length).toBe(33);
    expect(DEFAULT_PASSENGER.mrzLine2.length).toBe(33);
    const [start, end] = DEFAULT_PASSENGER.mrzNameRange;
    expect(DEFAULT_PASSENGER.mrzLine1.slice(start, end)).toBe("RUIZ<<MIKA<<<<");
  });

  test("默认座位图共 3 排 18 座且与视频占用分布一致", () => {
    expect(DEFAULT_SEATS).toHaveLength(18);
    const rows = groupSeatsByRow(DEFAULT_SEATS);
    expect(rows.map((r) => r.row)).toEqual([13, 14, 15]);
    expect(rows.map((r) => r.seats.map((s) => (s.occupied ? "X" : "O")).join(""))).toEqual([
      "OXXXXO",
      "OOOOXO",
      "XOXXXO"
    ]);
    expect(computeWindowSeatsLeft(DEFAULT_SEATS)).toBe(5);
  });

  test("条码数据与视频测得的 17 根竖条完全一致且单调递增", () => {
    expect(BARCODE_BARS).toHaveLength(17);
    for (let i = 1; i < BARCODE_BARS.length; i += 1) {
      const current = BARCODE_BARS[i];
      const previous = BARCODE_BARS[i - 1];
      expect(current).toBeDefined();
      expect(previous).toBeDefined();
      if (current && previous) {
        expect(current.x).toBeGreaterThan(previous.x);
      }
    }
    const last = BARCODE_BARS[BARCODE_BARS.length - 1];
    expect(last).toBeDefined();
    if (last) {
      expect(last.x + last.width).toBe(126);
    }
  });

  test("computeRemainingCount 正确统计剩余步骤", () => {
    expect(computeRemainingCount(new Set())).toBe(3);
    expect(computeRemainingCount(new Set(["passport"]))).toBe(2);
    expect(computeRemainingCount(new Set(["passport", "bag"]))).toBe(1);
    expect(computeRemainingCount(new Set(["passport", "seat", "bag"]))).toBe(0);
  });

  test("getNextOpenStep 与 formatBagSummary 按预期工作", () => {
    expect(getNextOpenStep(new Set())).toBe("passport");
    expect(getNextOpenStep(new Set(["passport"]))).toBe("seat");
    expect(getNextOpenStep(new Set(["passport", "seat"]))).toBe("bag");
    expect(getNextOpenStep(new Set(["passport", "seat", "bag"]))).toBeNull();
    expect(formatBagSummary(0, 18.4)).toBe("None");
    expect(formatBagSummary(1, 18.4)).toBe("1 × 18 kg");
    expect(formatBagSummary(2, 18.4)).toBe("2 × 18 kg");
  });

  test("buildScrambledMrzLine 锁定已扫过前缀并保持长度不变", () => {
    const target = DEFAULT_PASSENGER.mrzLine1;
    expect(buildScrambledMrzLine(target, target.length, 3, 1)).toBe(target);
    expect(buildScrambledMrzLine(target, target.length + 10, 3, 1)).toBe(target);

    const partialA = buildScrambledMrzLine(target, 8, 1, 1);
    const partialB = buildScrambledMrzLine(target, 8, 2, 1);
    expect(partialA).toHaveLength(target.length);
    expect(partialA.slice(0, 8)).toBe(target.slice(0, 8));
    expect(partialB.slice(0, 8)).toBe(target.slice(0, 8));
    expect(partialA.slice(8)).not.toBe(partialB.slice(8));
  });

  test("buildTicketPath 生成包含上下凹槽圆弧的闭合路径", () => {
    const path = buildTicketPath(396, 156, 18, 0.727, 9.5);
    expect(path.startsWith("M ")).toBe(true);
    expect(path.endsWith(" Z")).toBe(true);
    // 4 个外圆角 + 2 个上下半圆凹槽 = 6 段圆弧
    expect(path.match(/\bA\s/g)).toHaveLength(6);
  });

  test("evaluateArcPoint 起止精准对齐且中段存在柔和倾斜", () => {
    const start = evaluateArcPoint(120, -240, 0);
    const mid = evaluateArcPoint(120, -240, 0.5);
    const end = evaluateArcPoint(120, -240, 1);
    expect(start).toEqual({ x: 0, y: 0, rotate: 0, scale: 1 });
    expect(end.x).toBe(120);
    expect(end.y).toBe(-240);
    expect(end.rotate).toBeCloseTo(0, 5);
    expect(mid.rotate).toBeLessThan(-3);
    expect(mid.scale).toBeGreaterThan(1);
  });
});
