/**
 * Pure quotation pricing math — the single source of truth for line and
 * document totals. Server-only: totals are always derived from qty × unitPrice,
 * never from any client-supplied `total`.
 */
export const round2 = (n: number): number => Math.round(n * 100) / 100;

export function lineTotal(qty: number, unitPrice: number): number {
  return round2(qty * unitPrice);
}

export interface PricingLine {
  qty: number;
  unitPrice: number;
}

export interface QuotationTotals {
  subtotal: number;
  vatAmount: number;
  total: number;
}

/** subtotal → (− discount) → + VAT% → total. */
export function computeTotals(
  lines: PricingLine[],
  discount: number,
  vatPercent: number,
): QuotationTotals {
  const subtotal = round2(lines.reduce((sum, l) => sum + l.qty * l.unitPrice, 0));
  const net = Math.max(0, subtotal - discount);
  const vatAmount = round2((net * vatPercent) / 100);
  const total = round2(net + vatAmount);
  return { subtotal, vatAmount, total };
}
