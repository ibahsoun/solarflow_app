import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  INVENTORY_CATEGORIES,
  type InventoryCategory,
  type InventoryItemDto,
} from "@solarflow/shared";
import {
  Button,
  Card,
  Column,
  DataTable,
  ImageUploadZone,
  Input,
  Modal,
  PageHeader,
  Select,
  StatChip,
  Tabs,
} from "../../components/ui";
import {
  IconBolt,
  IconEdit,
  IconExport,
  IconInventory,
  IconMaintenance,
  IconProjects,
  IconPlus,
  IconSearch,
  IconSun,
  IconTrash,
} from "../../components/icons";
import { useAuth } from "../../context/AuthContext";
import { useDebouncedValue } from "../../lib/useDebouncedValue";
import { formatMoney, formatNumber } from "../../lib/format";
import { downloadCsv } from "../../lib/csv";
import { ApiError } from "../../lib/apiClient";
import {
  createItem,
  deleteItem,
  getInventoryStats,
  listInventory,
  updateItem,
  uploadItemImage,
  type InventoryItemInput,
} from "../../api/inventory";
import { createSupplier, deleteSupplier, listSuppliers } from "../../api/suppliers";

type Tab = "all" | "panels" | "inverters" | "batteries" | "accessories";
const TAB_TO_CATEGORY: Record<Tab, InventoryCategory | undefined> = {
  all: undefined,
  panels: "PANEL",
  inverters: "INVERTER",
  batteries: "BATTERY",
  accessories: "ACCESSORY",
};
const PAGE_SIZE = 10;

function StockBar({ qty, min }: { qty: number; min: number }) {
  const { t } = useTranslation();
  const scale = Math.max(min * 2, qty, 1);
  const fill = Math.min(100, (qty / scale) * 100);
  const minPos = Math.min(100, (min / scale) * 100);
  const tone = qty < min ? "bg-error" : qty < min * 1.5 ? "bg-secondary-container" : "bg-primary";
  return (
    <div className="w-36">
      <div className="relative h-2 rounded-full bg-surface-container-highest">
        <div className={`h-2 rounded-full ${tone}`} style={{ width: `${fill}%` }} />
        <div
          className="absolute top-[-3px] h-3.5 w-0.5 bg-on-surface-variant"
          style={{ insetInlineStart: `${minPos}%` }}
        />
      </div>
      <span className="text-label-sm text-on-surface-variant">{t("inventory.stockOf", { qty, min })}</span>
    </div>
  );
}

/** Per-category visual identity for the fallback thumbnail tile. */
const CATEGORY_THUMB: Record<
  InventoryCategory,
  { Icon: (p: { className?: string }) => JSX.Element; tile: string; icon: string }
> = {
  PANEL: { Icon: IconSun, tile: "from-primary/15 to-primary/5", icon: "text-primary" },
  INVERTER: { Icon: IconBolt, tile: "from-tertiary/15 to-tertiary/5", icon: "text-tertiary" },
  BATTERY: { Icon: IconInventory, tile: "from-secondary/20 to-secondary/5", icon: "text-secondary" },
  CABLE: { Icon: IconBolt, tile: "from-secondary/15 to-secondary/5", icon: "text-secondary" },
  STRUCTURE: { Icon: IconProjects, tile: "from-tertiary/15 to-tertiary/5", icon: "text-tertiary" },
  ACCESSORY: {
    Icon: IconMaintenance,
    tile: "from-on-surface-variant/15 to-on-surface-variant/5",
    icon: "text-on-surface-variant",
  },
};

/** Real category stock photo used when an item has no uploaded image of its own. */
const CATEGORY_PHOTO: Record<InventoryCategory, string> = {
  PANEL:
    "https://lh3.googleusercontent.com/aida-public/AB6AXuBfC8DsxcBSLUS0sD_4ocPYmlN2mf_1I5VBIdHUx9KlroL3SkCZefWlHEhCdu32nL86OnpSAIhb77o-8ewbTSZL5z32ttrXUZnMF9Xwpl-4ZD9oDCayfwajpUxNcnaDBcK2EBuiUmvMpJ9G0-7YcNPPXD2hS3wAU7_mrEuWPIrpF4O1UzIkynsJ04wttgvg5913wbI6TNWTbRs3RGWzSuTXV8MUghdB2y8zywKoPzl8zKr9ZDP-Ompj1N92Y5ULvQUtSFIHNQ72pqP9",
  INVERTER:
    "https://lh3.googleusercontent.com/aida-public/AB6AXuCanISA3jCHU34cWsGz6eB2cPbII1Bekh8dhyOwZkSXbDbxqmjuNvV-jKNWmgCLKlbFltP1Ll8iktAYPoMWVePTR6Wf6booSjy5oKwX1TMlft96hmPMiYgEMZo9und_pI9reKg35EKCz7-4xvhvSpJ3sPUM5ix05K5nQDR1kCMejw5Je3R0LUop3gdMATmoC9_JGMH-_MbjXcFZhevTFLA4sxrJZ1DNDFPOYCEzs_n5eghPKe9MhJi2qQNnzV5nOB0zY2V5M5kCFHHH",
  BATTERY: "https://metastech.com/cdn/shop/files/FLA24300.png?v=1734546982&width=200",
  CABLE: "https://commons.wikimedia.org/wiki/Special:FilePath/Cable-multicore-25x014mm-0a.jpg?width=96",
  STRUCTURE:
    "https://lh3.googleusercontent.com/aida-public/AB6AXuCjQsOIDLIP6N_P8xAgHJX9qTZSjsvv5yPDAVI-AtfGJVr7nm4eVGXibBmopby8GD9dGUTgfcaEwASZpiYIfdDwh0O7kzFxnRENG_wD0aMMWE7VR_WtJA7FqgMNX5dJE1b63RjlALfAKWbtAZRwoBky08i-CHYK61YmbJ4OTaWsJzuxrmAsfu7_QMo4OX24G9PnuRDoZY28j4889jwEV0mGnMuYhV86fBHe_KzK_ygsNcd_7QXYIhcGVAQsmsN9B0WqAV9XPJRGsZoi",
  ACCESSORY:
    "https://lh3.googleusercontent.com/aida-public/AB6AXuCjQsOIDLIP6N_P8xAgHJX9qTZSjsvv5yPDAVI-AtfGJVr7nm4eVGXibBmopby8GD9dGUTgfcaEwASZpiYIfdDwh0O7kzFxnRENG_wD0aMMWE7VR_WtJA7FqgMNX5dJE1b63RjlALfAKWbtAZRwoBky08i-CHYK61YmbJ4OTaWsJzuxrmAsfu7_QMo4OX24G9PnuRDoZY28j4889jwEV0mGnMuYhV86fBHe_KzK_ygsNcd_7QXYIhcGVAQsmsN9B0WqAV9XPJRGsZoi",
};

function ItemThumb({ item }: { item: InventoryItemDto }) {
  const [errored, setErrored] = useState(false);
  const { Icon, tile, icon } = CATEGORY_THUMB[item.category];
  const src = item.imageUrl ?? CATEGORY_PHOTO[item.category];
  return (
    <div className="h-11 w-11 flex-shrink-0 overflow-hidden rounded-lg ring-1 ring-outline-variant/60 shadow-sm">
      {src && !errored ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover"
          onError={() => setErrored(true)}
        />
      ) : (
        <div className={`flex h-full w-full items-center justify-center bg-gradient-to-br ${tile}`}>
          <Icon className={`h-5 w-5 ${icon}`} />
        </div>
      )}
    </div>
  );
}

const EMPTY_FORM: InventoryItemInput = {
  name: "",
  sku: "",
  category: "PANEL",
  brand: "",
  stockQty: 0,
  minStock: 0,
  costPrice: 0,
  sellingPrice: undefined,
  capacity: undefined,
  warehouseZone: "",
  supplierId: undefined,
};

export default function InventoryPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const canManage = user?.role === "ADMIN";

  const [tab, setTab] = useState<Tab>("all");
  const [searchInput, setSearchInput] = useState("");
  const [page, setPage] = useState(1);
  const search = useDebouncedValue(searchInput);

  const params = useMemo(
    () => ({ page, pageSize: PAGE_SIZE, search: search || undefined, category: TAB_TO_CATEGORY[tab] }),
    [page, search, tab],
  );

  const itemsQuery = useQuery({
    queryKey: ["inventory", params],
    queryFn: () => listInventory(params),
    placeholderData: keepPreviousData,
  });
  const statsQuery = useQuery({ queryKey: ["inventory-stats"], queryFn: getInventoryStats });
  const suppliersQuery = useQuery({ queryKey: ["suppliers"], queryFn: listSuppliers });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["inventory"] });
    void queryClient.invalidateQueries({ queryKey: ["inventory-stats"] });
  };

  /* ── Item add/edit modal ──────────────────────────────────────────────── */
  const [itemOpen, setItemOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [editImageKey, setEditImageKey] = useState<string | null>(null);
  const [editImageUrl, setEditImageUrl] = useState<string | null>(null);
  const [form, setForm] = useState<InventoryItemInput>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);

  const openAdd = () => {
    setEditId(null);
    setEditImageKey(null);
    setEditImageUrl(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setItemOpen(true);
  };
  const openEdit = (i: InventoryItemDto) => {
    setEditId(i.id);
    setEditImageKey(i.imageKey);
    setEditImageUrl(i.imageUrl);
    setForm({
      name: i.name,
      sku: i.sku,
      category: i.category,
      brand: i.brand ?? "",
      stockQty: i.stockQty,
      minStock: i.minStock,
      costPrice: Number(i.costPrice),
      sellingPrice: i.sellingPrice ? Number(i.sellingPrice) : undefined,
      capacity: i.capacity ? Number(i.capacity) : undefined,
      warehouseZone: i.warehouseZone ?? "",
      supplierId: i.supplierId ?? undefined,
    });
    setFormError(null);
    setItemOpen(true);
  };

  const saveItemMut = useMutation({
    mutationFn: () => {
      const payload: InventoryItemInput = {
        ...form,
        brand: form.brand || undefined,
        warehouseZone: form.warehouseZone || undefined,
        supplierId: form.supplierId || undefined,
      };
      return editId ? updateItem(editId, payload) : createItem(payload);
    },
    onSuccess: () => {
      refresh();
      setItemOpen(false);
    },
    onError: (e) => {
      setFormError(e instanceof ApiError && e.status === 409 ? t("inventory.skuExists") : t("auth.errorGeneric"));
    },
  });

  const deleteMut = useMutation({ mutationFn: (id: string) => deleteItem(id), onSuccess: refresh });

  const imageMut = useMutation({
    mutationFn: (file: File) => uploadItemImage(editId as string, file),
    onSuccess: (item) => {
      setEditImageKey(item.imageKey);
      setEditImageUrl(item.imageUrl);
      refresh();
    },
  });

  const handleDelete = (i: InventoryItemDto) => {
    if (window.confirm(t("inventory.deleteConfirm", { name: i.name }))) deleteMut.mutate(i.id);
  };

  /* ── Supplier modal ───────────────────────────────────────────────────── */
  const [supOpen, setSupOpen] = useState(false);
  const [sup, setSup] = useState({ name: "", email: "", phone: "" });
  const createSupMut = useMutation({
    mutationFn: () => createSupplier({ name: sup.name, email: sup.email || undefined, phone: sup.phone || undefined }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["suppliers"] });
      setSupOpen(false);
      setSup({ name: "", email: "", phone: "" });
    },
  });
  const deleteSupMut = useMutation({
    mutationFn: (id: string) => deleteSupplier(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["suppliers"] });
      refresh();
    },
  });

  const handleExport = () => {
    const rows = (itemsQuery.data?.data ?? []).map((i) => [
      i.name,
      i.sku,
      t(`inventoryCategory.${i.category}`),
      i.brand ?? "",
      String(i.stockQty),
      String(i.minStock),
      i.costPrice,
      i.supplier?.name ?? "",
      i.warehouseZone ?? "",
    ]);
    downloadCsv(
      "inventory.csv",
      ["Name", "SKU", "Category", "Brand", "Stock", "Min", "Cost", "Supplier", "Zone"],
      rows,
    );
  };

  const columns: Column<InventoryItemDto>[] = [
    {
      id: "item",
      header: t("inventory.col.item"),
      cell: (i) => (
        <div className="flex items-center gap-stack-md">
          <ItemThumb item={i} />
          <div className="min-w-0">
            <p className="truncate font-medium text-on-surface">{i.name}</p>
            <p className="text-label-sm text-on-surface-variant">{i.sku}</p>
          </div>
        </div>
      ),
    },
    { id: "category", header: t("inventory.col.category"), cell: (i) => <StatChip tone="neutral">{t(`inventoryCategory.${i.category}`)}</StatChip> },
    { id: "brand", header: t("inventory.col.brand"), cell: (i) => i.brand ?? "—" },
    { id: "stock", header: t("inventory.col.stock"), cell: (i) => <StockBar qty={i.stockQty} min={i.minStock} /> },
    { id: "cost", header: t("inventory.col.cost"), align: "end", cell: (i) => formatMoney(i.costPrice) },
    { id: "supplier", header: t("inventory.col.supplier"), cell: (i) => i.supplier?.name ?? t("inventory.noSupplier") },
    { id: "zone", header: t("inventory.col.zone"), cell: (i) => i.warehouseZone ?? "—" },
  ];

  const supplierOptions = [
    { value: "", label: t("inventory.noSupplier") },
    ...(suppliersQuery.data ?? []).map((s) => ({ value: s.id, label: s.name })),
  ];

  return (
    <div className="space-y-stack-lg">
      <PageHeader
        title={t("inventory.title")}
        subtitle={t("inventory.subtitle")}
        actions={
          <>
            <Button variant="secondary" startIcon={<IconExport className="h-5 w-5" />} onClick={handleExport}>
              {t("inventory.export")}
            </Button>
            {canManage && (
              <Button variant="primary" startIcon={<IconPlus className="h-5 w-5" />} onClick={openAdd}>
                {t("inventory.addNew")}
              </Button>
            )}
          </>
        }
      />

      {/* Stat cards */}
      <div className="grid gap-stack-lg sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t("inventory.stats.value")} value={formatMoney(statsQuery.data?.totalValue)} />
        <StatCard label={t("inventory.stats.lowStock")} value={formatNumber(statsQuery.data?.lowStockAlerts ?? 0)} />
        <StatCard label={t("inventory.stats.pending")} value={formatNumber(statsQuery.data?.pendingShipments ?? 0)} />
        <StatCard label={t("inventory.stats.storage")} value={`${statsQuery.data?.storageUtilizationPct ?? 0}%`} />
      </div>

      {/* Tabs + search */}
      <Card className="flex flex-wrap items-center justify-between gap-stack-md">
        <Tabs
          value={tab}
          onChange={(v) => {
            setTab(v as Tab);
            setPage(1);
          }}
          tabs={[
            { id: "all", label: t("inventory.tabs.all") },
            { id: "panels", label: t("inventory.tabs.panels") },
            { id: "inverters", label: t("inventory.tabs.inverters") },
            { id: "batteries", label: t("inventory.tabs.batteries") },
            { id: "accessories", label: t("inventory.tabs.accessories") },
          ]}
        />
        <div className="min-w-60 flex-1">
          <Input
            type="search"
            aria-label={t("common.search")}
            placeholder={t("inventory.searchPlaceholder")}
            startIcon={<IconSearch />}
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </Card>

      <DataTable
        columns={columns}
        data={itemsQuery.data?.data ?? []}
        getRowId={(i) => i.id}
        isLoading={itemsQuery.isLoading}
        emptyLabel={t("inventory.empty")}
        rowActions={
          canManage
            ? (i) => (
                <>
                  <Button variant="ghost" size="sm" iconOnly aria-label={`${t("actions.edit")} ${i.name}`} onClick={() => openEdit(i)} startIcon={<IconEdit className="h-5 w-5" />} />
                  <Button variant="ghost" size="sm" iconOnly className="text-error" aria-label={`${t("actions.delete")} ${i.name}`} onClick={() => handleDelete(i)} startIcon={<IconTrash className="h-5 w-5" />} />
                </>
              )
            : undefined
        }
        pagination={{ page, pageSize: PAGE_SIZE, total: itemsQuery.data?.total ?? 0, onPageChange: setPage }}
      />

      {/* Preferred suppliers */}
      <section className="space-y-stack-md">
        <div className="flex items-center justify-between">
          <h2 className="text-title-lg text-on-surface">{t("inventory.suppliers.title")}</h2>
          {canManage && (
            <Button variant="secondary" size="sm" startIcon={<IconPlus className="h-5 w-5" />} onClick={() => setSupOpen(true)}>
              {t("inventory.suppliers.add")}
            </Button>
          )}
        </div>
        {(suppliersQuery.data ?? []).length === 0 ? (
          <Card><p className="text-body-md text-on-surface-variant">{t("inventory.suppliers.empty")}</p></Card>
        ) : (
          <div className="grid gap-stack-lg sm:grid-cols-2 lg:grid-cols-3">
            {(suppliersQuery.data ?? []).map((s) => (
              <Card key={s.id} className="flex items-start justify-between gap-stack-sm">
                <div className="min-w-0">
                  <p className="font-medium text-on-surface">{s.name}</p>
                  {s.email && <p className="text-label-sm text-on-surface-variant">{s.email}</p>}
                  {s.phone && <p className="text-label-sm text-on-surface-variant">{s.phone}</p>}
                  <p className="mt-stack-xs text-label-sm text-primary">{t("inventory.suppliers.items", { n: s.itemCount })}</p>
                </div>
                {canManage && (
                  <Button
                    variant="ghost"
                    size="sm"
                    iconOnly
                    className="text-error"
                    aria-label={`${t("actions.delete")} ${s.name}`}
                    onClick={() => window.confirm(t("inventory.suppliers.deleteConfirm", { name: s.name })) && deleteSupMut.mutate(s.id)}
                    startIcon={<IconTrash className="h-5 w-5" />}
                  />
                )}
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Item modal */}
      <Modal
        open={itemOpen}
        onClose={() => setItemOpen(false)}
        title={editId ? t("inventory.editTitle") : t("inventory.addTitle")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setItemOpen(false)}>{t("actions.cancel")}</Button>
            <Button variant="primary" disabled={!form.name || !form.sku} loading={saveItemMut.isPending} onClick={() => saveItemMut.mutate()}>
              {t("inventory.save")}
            </Button>
          </>
        }
      >
        <div className="grid gap-stack-md sm:grid-cols-2">
          {formError && <p className="sm:col-span-2 text-label-sm text-error">{formError}</p>}
          <Input label={t("inventory.field.name")} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Input label={t("inventory.field.sku")} value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} />
          <Select label={t("inventory.field.category")} options={INVENTORY_CATEGORIES.map((c) => ({ value: c, label: t(`inventoryCategory.${c}`) }))} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as InventoryCategory })} />
          <Input label={t("inventory.field.brand")} value={form.brand ?? ""} onChange={(e) => setForm({ ...form, brand: e.target.value })} />
          <Input type="number" label={t("inventory.field.stockQty")} value={String(form.stockQty ?? 0)} onChange={(e) => setForm({ ...form, stockQty: Number(e.target.value) })} />
          <Input type="number" label={t("inventory.field.minStock")} value={String(form.minStock ?? 0)} onChange={(e) => setForm({ ...form, minStock: Number(e.target.value) })} />
          <Input type="number" step="0.01" label={t("inventory.field.costPrice")} value={String(form.costPrice ?? 0)} onChange={(e) => setForm({ ...form, costPrice: Number(e.target.value) })} />
          <Input type="number" step="0.01" label={t("inventory.field.sellingPrice")} value={form.sellingPrice != null ? String(form.sellingPrice) : ""} onChange={(e) => setForm({ ...form, sellingPrice: e.target.value === "" ? undefined : Number(e.target.value) })} />
          <Input type="number" step="0.01" label={t("inventory.field.capacity")} hint={t("inventory.field.capacityHint")} value={form.capacity != null ? String(form.capacity) : ""} onChange={(e) => setForm({ ...form, capacity: e.target.value === "" ? undefined : Number(e.target.value) })} />
          <Input label={t("inventory.field.zone")} value={form.warehouseZone ?? ""} onChange={(e) => setForm({ ...form, warehouseZone: e.target.value })} />
          <Select label={t("inventory.field.supplier")} options={supplierOptions} value={form.supplierId ?? ""} onChange={(e) => setForm({ ...form, supplierId: e.target.value || undefined })} />
          <div className="sm:col-span-2 flex items-start gap-stack-md">
            {editImageUrl && (
              <img
                src={editImageUrl}
                alt={form.name}
                className="h-20 w-20 flex-shrink-0 rounded-lg object-cover ring-1 ring-outline-variant shadow-sm"
              />
            )}
            <div className="flex-1">
              <ImageUploadZone
                label={t("inventory.field.image")}
                helperText={editImageKey ? t("inventory.imageSet") : t("inventory.imageHint")}
                uploadedCount={editImageKey ? 1 : 0}
                uploading={imageMut.isPending}
                disabled={!editId}
                disabledHint={t("inventory.imageSaveFirst")}
                onSelect={(files) => files[0] && imageMut.mutate(files[0])}
              />
            </div>
          </div>
        </div>
      </Modal>

      {/* Supplier modal */}
      <Modal
        open={supOpen}
        onClose={() => setSupOpen(false)}
        title={t("inventory.suppliers.addTitle")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setSupOpen(false)}>{t("actions.cancel")}</Button>
            <Button variant="primary" disabled={!sup.name} loading={createSupMut.isPending} onClick={() => createSupMut.mutate()}>
              {t("inventory.save")}
            </Button>
          </>
        }
      >
        <div className="space-y-stack-md">
          <Input label={t("inventory.suppliers.name")} value={sup.name} onChange={(e) => setSup({ ...sup, name: e.target.value })} />
          <Input label={t("inventory.suppliers.email")} value={sup.email} onChange={(e) => setSup({ ...sup, email: e.target.value })} />
          <Input label={t("inventory.suppliers.phone")} value={sup.phone} onChange={(e) => setSup({ ...sup, phone: e.target.value })} />
        </div>
      </Modal>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <p className="text-label-sm text-on-surface-variant">{label}</p>
      <p className="mt-stack-xs text-on-surface" style={{ fontSize: "30px", lineHeight: "36px", fontWeight: 600 }}>
        {value}
      </p>
    </Card>
  );
}
