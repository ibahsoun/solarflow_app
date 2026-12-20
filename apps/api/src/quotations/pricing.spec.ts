import { computeTotals, lineTotal } from "./pricing";

describe("quotation pricing", () => {
  it("lineTotal = qty × unitPrice, rounded to cents", () => {
    expect(lineTotal(3, 10.5)).toBe(31.5);
    expect(lineTotal(2, 99.99)).toBe(199.98);
  });

  it("computes subtotal → (− discount) → + VAT% → total", () => {
    const r = computeTotals([{ qty: 2, unitPrice: 100 }, { qty: 1, unitPrice: 50 }], 50, 11);
    expect(r.subtotal).toBe(250); // 2×100 + 1×50
    expect(r.vatAmount).toBe(22); // (250 − 50) × 11%
    expect(r.total).toBe(222); // 200 + 22
  });

  it("derives totals from qty × unitPrice and IGNORES any client-supplied total", () => {
    // A tampered line carrying an inflated `total` must not affect the result.
    const tampered = [{ qty: 1, unitPrice: 100, total: 999_999 }];
    const r = computeTotals(tampered, 0, 0);
    expect(r.subtotal).toBe(100);
    expect(r.total).toBe(100);
  });

  it("never lets discount drive the net below zero", () => {
    const r = computeTotals([{ qty: 1, unitPrice: 100 }], 500, 11);
    expect(r.total).toBe(0);
    expect(r.vatAmount).toBe(0);
  });
});
