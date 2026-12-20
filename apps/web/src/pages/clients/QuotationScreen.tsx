import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  INVENTORY_CATEGORIES,
  type QuotationDto,
  type QuotationLineItemDto,
  type QuotationStatus,
  type SendChannel,
} from "@solarflow/shared";
import { Button, Card, Input, PageHeader, Select, StatChip, type StatTone } from "../../components/ui";
import { IconChevronLeft, IconExport, IconPlus, IconTrash } from "../../components/icons";
import { formatMoney } from "../../lib/format";
import { getCompany } from "../../api/company";
import {
  addLineItem,
  generateQuotationPdf,
  getQuotation,
  removeLineItem,
  sendQuotation,
  updateLineItem,
  updateQuotation,
} from "../../api/quotations";

const STATUS_TONE: Record<QuotationStatus, StatTone> = {
  DRAFT: "neutral",
  SENT: "info",
  APPROVED: "success",
  REJECTED: "danger",
};

function LineItemRow({
  item,
  onSave,
  onRemove,
}: {
  item: QuotationLineItemDto;
  onSave: (patch: { description?: string; category?: string; qty?: number; unitPrice?: number }) => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  const [description, setDescription] = useState(item.description);
  const [category, setCategory] = useState(item.category ?? "");
  const [qty, setQty] = useState(String(item.qty));
  const [unitPrice, setUnitPrice] = useState(item.unitPrice);

  useEffect(() => {
    setDescription(item.description);
    setCategory(item.category ?? "");
    setQty(String(item.qty));
    setUnitPrice(item.unitPrice);
  }, [item.id, item.description, item.category, item.qty, item.unitPrice]);

  const liveTotal = (Number(qty) || 0) * (Number(unitPrice) || 0);

  return (
    <tr className="border-t border-outline-variant">
      <td className="p-stack-xs">
        <Input
          aria-label={t("quotation.items.description")}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          onBlur={() => description !== item.description && onSave({ description })}
        />
      </td>
      <td className="p-stack-xs">
        <Select
          aria-label={t("quotation.items.category")}
          options={INVENTORY_CATEGORIES.map((c) => ({ value: c, label: t(`inventoryCategory.${c}`) }))}
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            onSave({ category: e.target.value });
          }}
        />
      </td>
      <td className="p-stack-xs">
        <Input
          type="number"
          className="w-20"
          aria-label={t("quotation.items.qty")}
          value={qty}
          onChange={(e) => setQty(e.target.value)}
          onBlur={() => Number(qty) !== item.qty && onSave({ qty: Number(qty) })}
        />
      </td>
      <td className="p-stack-xs">
        <Input
          type="number"
          step="0.01"
          className="w-28"
          aria-label={t("quotation.items.unit")}
          value={unitPrice}
          onChange={(e) => setUnitPrice(e.target.value)}
          onBlur={() => Number(unitPrice) !== Number(item.unitPrice) && onSave({ unitPrice: Number(unitPrice) })}
        />
      </td>
      <td className="p-stack-xs text-end font-medium text-on-surface">{formatMoney(liveTotal)}</td>
      <td className="p-stack-xs text-end">
        <Button
          variant="ghost"
          size="sm"
          iconOnly
          className="text-error"
          aria-label={t("quotation.items.add")}
          onClick={onRemove}
          startIcon={<IconTrash className="h-5 w-5" />}
        />
      </td>
    </tr>
  );
}

export default function QuotationScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { id } = useParams<{ id: string }>();
  const quotationId = id!;
  const [toast, setToast] = useState<string | null>(null);

  const qQuery = useQuery({ queryKey: ["quotation", quotationId], queryFn: () => getQuotation(quotationId) });
  const companyQuery = useQuery({ queryKey: ["company"], queryFn: getCompany });
  const q = qQuery.data;
  const rate = companyQuery.data ? Number(companyQuery.data.usdToLbpRate) : undefined;

  // Header/financial fields edited locally, saved on blur.
  const [discount, setDiscount] = useState("0");
  const [vatPercent, setVatPercent] = useState("11");
  const [validUntil, setValidUntil] = useState("");
  const [crmNotes, setCrmNotes] = useState("");

  useEffect(() => {
    if (!q) return;
    setDiscount(q.discount);
    setVatPercent(q.vatPercent);
    setValidUntil(q.validUntil ? q.validUntil.slice(0, 10) : "");
    setCrmNotes(q.crmNotes ?? "");
  }, [q?.id, q?.discount, q?.vatPercent, q?.validUntil, q?.crmNotes]);

  const setCache = (updated: QuotationDto) => queryClient.setQueryData(["quotation", quotationId], updated);

  const headerMut = useMutation({ mutationFn: (input: Parameters<typeof updateQuotation>[1]) => updateQuotation(quotationId, input), onSuccess: setCache });
  const addMut = useMutation({ mutationFn: () => addLineItem(quotationId, { description: t("quotation.items.newItem"), qty: 1, unitPrice: 0 }), onSuccess: setCache });
  const updateItemMut = useMutation({ mutationFn: (v: { itemId: string; patch: Record<string, unknown> }) => updateLineItem(quotationId, v.itemId, v.patch), onSuccess: setCache });
  const removeItemMut = useMutation({ mutationFn: (itemId: string) => removeLineItem(quotationId, itemId), onSuccess: setCache });
  const pdfMut = useMutation({
    mutationFn: () => generateQuotationPdf(quotationId),
    onSuccess: (res) => {
      window.open(res.url, "_blank");
      void queryClient.invalidateQueries({ queryKey: ["quotation", quotationId] });
    },
    onError: () => setToast(t("quotation.pdfError")),
  });
  const sendMut = useMutation({
    mutationFn: (channel: SendChannel) => sendQuotation(quotationId, channel),
    onSuccess: (res) => {
      if (res.channel === "whatsapp" && res.waLink) window.open(res.waLink, "_blank");
      else if (res.channel === "email") setToast(t("quotation.emailSent"));
      void queryClient.invalidateQueries({ queryKey: ["quotation", quotationId] });
    },
  });

  if (!q) {
    return <p className="p-gutter text-body-md text-on-surface-variant">{t("common.loading")}</p>;
  }

  const net = Math.max(0, Number(q.subtotal) - (Number(discount) || 0));

  return (
    <div className="space-y-stack-lg">
      <PageHeader
        title={t("quotation.title")}
        subtitle={`${q.number} · ${q.client.name}`}
        actions={
          <>
            <Button
              variant="ghost"
              startIcon={<IconChevronLeft className="h-5 w-5 rtl:rotate-180" />}
              onClick={() => navigate("/clients")}
            >
              {t("quotation.back")}
            </Button>
            <Button
              variant="secondary"
              startIcon={<IconExport className="h-5 w-5" />}
              loading={pdfMut.isPending}
              onClick={() => pdfMut.mutate()}
            >
              {pdfMut.isPending ? t("quotation.actions.generating") : t("quotation.actions.exportPdf")}
            </Button>
            <Button variant="secondary" loading={sendMut.isPending} onClick={() => sendMut.mutate("whatsapp")}>
              {t("quotation.actions.sendWhatsapp")}
            </Button>
            <Button variant="secondary" onClick={() => sendMut.mutate("email")}>
              {t("quotation.actions.sendEmail")}
            </Button>
          </>
        }
      />

      {toast && (
        <div className="rounded border border-tertiary/40 bg-tertiary/10 px-stack-md py-stack-sm text-label-md text-tertiary">
          {toast}
        </div>
      )}

      {/* Header card */}
      <Card className="grid gap-stack-md sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="text-label-sm text-on-surface-variant">{t("quotation.number")}</p>
          <div className="mt-stack-xs flex items-center gap-stack-sm">
            <span className="text-body-lg text-on-surface">{q.number}</span>
            <StatChip tone={STATUS_TONE[q.status]}>{t(`quotationStatus.${q.status}`)}</StatChip>
          </div>
        </div>
        <Input
          type="date"
          label={t("quotation.validUntil")}
          value={validUntil}
          onChange={(e) => setValidUntil(e.target.value)}
          onBlur={() => validUntil && headerMut.mutate({ validUntil: new Date(validUntil).toISOString() })}
        />
        <div>
          <p className="text-label-sm text-on-surface-variant">{t("quotation.preparedFor")}</p>
          <p className="mt-stack-xs text-body-lg text-on-surface">{q.client.name}</p>
          <p className="text-label-sm text-on-surface-variant">{q.client.location ?? ""}</p>
        </div>
        {q.plan && (
          <div>
            <p className="text-label-sm text-on-surface-variant">{t("quotation.projectDetails")}</p>
            <p className="mt-stack-xs text-body-md text-on-surface">
              {q.plan.systemSizeKw} kWp · {q.plan.panelCount} {t("quotation.detail.panels")} · {q.plan.batteryKwh} kWh
            </p>
          </div>
        )}
      </Card>

      {/* Equipment & Services */}
      <Card noPadding>
        <div className="flex items-center justify-between p-stack-lg pb-stack-sm">
          <h2 className="text-title-lg text-on-surface">{t("quotation.items.title")}</h2>
          <Button variant="secondary" size="sm" startIcon={<IconPlus className="h-5 w-5" />} onClick={() => addMut.mutate()}>
            {t("quotation.items.add")}
          </Button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-body-md">
            <thead className="bg-inverse-surface text-inverse-on-surface">
              <tr>
                <th className="p-stack-sm text-start text-label-md font-medium">{t("quotation.items.description")}</th>
                <th className="p-stack-sm text-start text-label-md font-medium">{t("quotation.items.category")}</th>
                <th className="p-stack-sm text-start text-label-md font-medium">{t("quotation.items.qty")}</th>
                <th className="p-stack-sm text-start text-label-md font-medium">{t("quotation.items.unit")}</th>
                <th className="p-stack-sm text-end text-label-md font-medium">{t("quotation.items.total")}</th>
                <th className="p-stack-sm" />
              </tr>
            </thead>
            <tbody>
              {q.lineItems.map((item) => (
                <LineItemRow
                  key={item.id}
                  item={item}
                  onSave={(patch) => updateItemMut.mutate({ itemId: item.id, patch })}
                  onRemove={() => removeItemMut.mutate(item.id)}
                />
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid gap-stack-lg lg:grid-cols-2">
        {/* Financial Summary */}
        <Card className="space-y-stack-md">
          <h2 className="text-title-lg text-on-surface">{t("quotation.summary.title")}</h2>
          <div className="flex items-center justify-between">
            <span className="text-body-md text-on-surface-variant">{t("quotation.summary.subtotal")}</span>
            <span className="text-body-md text-on-surface">{formatMoney(q.subtotal)}</span>
          </div>
          <div className="flex items-center justify-between gap-stack-md">
            <span className="text-body-md text-on-surface-variant">{t("quotation.summary.discount")}</span>
            <Input
              type="number"
              step="0.01"
              className="w-32 text-end"
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
              onBlur={() => Number(discount) !== Number(q.discount) && headerMut.mutate({ discount: Number(discount) })}
            />
          </div>
          <div className="flex items-center justify-between border-t border-outline-variant pt-stack-sm">
            <span className="text-body-md text-on-surface-variant">{t("quotation.summary.net")}</span>
            <span className="text-body-md text-on-surface">{formatMoney(net)}</span>
          </div>
          <div className="flex items-center justify-between gap-stack-md">
            <span className="text-body-md text-on-surface-variant">{t("quotation.summary.vatPercent")}</span>
            <Input
              type="number"
              step="0.1"
              className="w-32 text-end"
              value={vatPercent}
              onChange={(e) => setVatPercent(e.target.value)}
              onBlur={() => Number(vatPercent) !== Number(q.vatPercent) && headerMut.mutate({ vatPercent: Number(vatPercent) })}
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-body-md text-on-surface-variant">{t("quotation.summary.vatAmount")}</span>
            <span className="text-body-md text-on-surface">{formatMoney(q.vatAmount)}</span>
          </div>
          <div className="flex items-center justify-between border-t-2 border-primary pt-stack-sm">
            <span className="text-title-lg text-on-surface">{t("quotation.summary.final")}</span>
            <span className="text-title-lg font-semibold text-primary">
              {formatMoney(q.total, { showLbp: true, usdToLbpRate: rate })}
            </span>
          </div>
        </Card>

        <div className="space-y-stack-lg">
          {/* Proposed Timeline */}
          <Card className="space-y-stack-md">
            <h2 className="text-title-lg text-on-surface">{t("quotation.timeline.title")}</h2>
            <ol className="space-y-stack-sm">
              {["survey", "plan", "installation", "commissioning"].map((step, i) => (
                <li key={step} className="flex items-center gap-stack-sm">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-label-sm font-semibold text-primary-on">
                    {i + 1}
                  </span>
                  <span className="text-body-md text-on-surface">{t(`quotation.timeline.${step}`)}</span>
                </li>
              ))}
            </ol>
          </Card>

          {/* CRM Notes */}
          <Card className="space-y-stack-sm">
            <h2 className="text-title-lg text-on-surface">{t("quotation.notes.title")}</h2>
            <textarea
              className="min-h-24 w-full rounded border border-outline-variant bg-surface-container-low p-stack-md text-body-md text-on-surface focus:border-primary focus:shadow-focus-primary focus:outline-none"
              placeholder={t("quotation.notes.placeholder")}
              value={crmNotes}
              onChange={(e) => setCrmNotes(e.target.value)}
              onBlur={() => crmNotes !== (q.crmNotes ?? "") && headerMut.mutate({ crmNotes })}
            />
          </Card>
        </div>
      </div>
    </div>
  );
}
