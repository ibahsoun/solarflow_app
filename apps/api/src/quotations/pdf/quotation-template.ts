import type { Company, Quotation, QuotationLineItem, Client, AiPlan } from "@prisma/client";

interface TemplateContext {
  company: Company;
  client: Client;
  quotation: Quotation;
  lineItems: QuotationLineItem[];
  plan: AiPlan | null;
}

const usd = (v: { toString(): string }) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(
    Number(v.toString()),
  );

const lbp = (usdAmount: { toString(): string }, rate: { toString(): string }) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "LBP", maximumFractionDigits: 0 }).format(
    Number(usdAmount.toString()) * Number(rate.toString()),
  );

const escape = (s: string | null | undefined) =>
  (s ?? "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c] ?? c);

const fmtDate = (d: Date | null) =>
  d ? new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(d) : "—";

/** Renders the "Solar System Proposal" document. Self-contained inline CSS. */
export function buildQuotationHtml(ctx: TemplateContext): string {
  const { company, client, quotation, lineItems, plan } = ctx;

  const rows = lineItems
    .map(
      (li) => `
      <tr>
        <td>${escape(li.description)}${li.category ? `<span class="cat">${escape(li.category)}</span>` : ""}</td>
        <td class="num">${li.qty}</td>
        <td class="num">${usd(li.unitPrice)}</td>
        <td class="num">${usd(li.total)}</td>
      </tr>`,
    )
    .join("");

  const projectDetails = plan
    ? `<div class="grid">
        <div><span>System size</span><strong>${plan.systemSizeKw} kWp</strong></div>
        <div><span>Panels</span><strong>${plan.panelCount}</strong></div>
        <div><span>Inverter</span><strong>${plan.inverterSizeKw} kW</strong></div>
        <div><span>Battery</span><strong>${plan.batteryKwh} kWh</strong></div>
      </div>`
    : "";

  const timeline = ["Site survey", "Plan & quotation", "Installation", "Commissioning"]
    .map((step, i) => `<li><span class="dot">${i + 1}</span>${step}</li>`)
    .join("");

  return `<!doctype html>
<html><head><meta charset="utf-8" />
<style>
  * { box-sizing: border-box; }
  body { font-family: "Helvetica Neue", Arial, sans-serif; color: #191c1e; font-size: 12px; margin: 0; }
  .bar { height: 6px; background: #0d631b; }
  header { display: flex; justify-content: space-between; align-items: flex-start; margin-top: 18px; }
  .brand { font-size: 20px; font-weight: 700; color: #0d631b; }
  .tagline { color: #40493d; font-size: 11px; }
  .muted { color: #40493d; }
  h1 { font-size: 22px; margin: 24px 0 4px; }
  .pill { display:inline-block; background:#eceef0; color:#40493d; border-radius:999px; padding:2px 10px; font-size:10px; font-weight:600; }
  .meta { display:flex; gap:32px; margin: 16px 0; }
  .meta div span { display:block; color:#707a6c; font-size:10px; text-transform:uppercase; letter-spacing:.04em; }
  .card { border:1px solid #e0e3e5; border-radius:8px; padding:16px; margin:12px 0; }
  .grid { display:flex; gap:24px; }
  .grid div span { display:block; color:#707a6c; font-size:10px; }
  .grid div strong { font-size:14px; }
  table { width:100%; border-collapse: collapse; margin-top: 8px; }
  th { background:#2d3133; color:#fff; text-align:left; padding:8px; font-size:11px; }
  th.num, td.num { text-align: right; }
  td { padding:8px; border-bottom:1px solid #eceef0; }
  td .cat { display:block; color:#707a6c; font-size:9px; }
  .summary { width:280px; margin-left:auto; }
  .summary tr td { border:none; padding:4px 0; }
  .summary .total td { border-top:2px solid #0d631b; font-weight:700; font-size:14px; padding-top:8px; }
  .summary .lbp td { color:#40493d; font-size:10px; }
  ul.timeline { list-style:none; padding:0; display:flex; gap:8px; }
  ul.timeline li { flex:1; background:#f2f4f6; border-radius:6px; padding:8px; font-size:10px; }
  .dot { display:inline-flex; width:18px;height:18px;border-radius:999px;background:#0d631b;color:#fff;align-items:center;justify-content:center;margin-right:6px;font-weight:700; }
  footer { margin-top:24px; color:#707a6c; font-size:10px; border-top:1px solid #e0e3e5; padding-top:8px; }
</style></head>
<body>
  <div class="bar"></div>
  <header>
    <div>
      <div class="brand">${escape(company.name)}</div>
      <div class="tagline">Precision Utility</div>
    </div>
    <div class="muted" style="text-align:right">
      ${company.email ? `<div>${escape(company.email)}</div>` : ""}
      ${company.phone ? `<div>${escape(company.phone)}</div>` : ""}
      ${company.hqAddress ? `<div>${escape(company.hqAddress)}</div>` : ""}
      ${company.vatNumber ? `<div>VAT: ${escape(company.vatNumber)}</div>` : ""}
    </div>
  </header>

  <h1>Solar System Proposal</h1>
  <span class="pill">${quotation.status}</span>

  <div class="meta">
    <div><span>Quotation No.</span>${escape(quotation.number)}</div>
    <div><span>Valid until</span>${fmtDate(quotation.validUntil)}</div>
    <div><span>Prepared for</span>${escape(client.name)}${client.location ? ` — ${escape(client.location)}` : ""}</div>
  </div>

  ${projectDetails ? `<div class="card"><strong>Project details</strong>${projectDetails}</div>` : ""}

  <table>
    <thead><tr><th>Equipment &amp; Services</th><th class="num">Qty</th><th class="num">Unit price</th><th class="num">Total</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>

  <table class="summary">
    <tr><td>Subtotal</td><td class="num">${usd(quotation.subtotal)}</td></tr>
    <tr><td>Eco-incentive discount</td><td class="num">- ${usd(quotation.discount)}</td></tr>
    <tr><td>VAT (${quotation.vatPercent.toString()}%)</td><td class="num">${usd(quotation.vatAmount)}</td></tr>
    <tr class="total"><td>Final price</td><td class="num">${usd(quotation.total)}</td></tr>
    <tr class="lbp"><td></td><td class="num">${lbp(quotation.total, company.usdToLbpRate)}</td></tr>
  </table>

  <div class="card">
    <strong>Proposed timeline</strong>
    <ul class="timeline">${timeline}</ul>
  </div>

  ${quotation.crmNotes ? `<div class="card"><strong>Notes</strong><p class="muted">${escape(quotation.crmNotes)}</p></div>` : ""}

  <footer>Generated by ${escape(company.name)} · SolarFlow. All amounts in USD; LBP shown at the rate set in company settings.</footer>
</body></html>`;
}
