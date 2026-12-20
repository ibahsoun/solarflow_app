import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Button,
  Card,
  Column,
  DataTable,
  Input,
  PageHeader,
  Select,
  Sidebar,
  StatChip,
  StatTone,
  Topbar,
  type NavGroup,
} from "../../components/ui";
import {
  IconAiPlan,
  IconClients,
  IconDashboard,
  IconEdit,
  IconExport,
  IconEye,
  IconInventory,
  IconMaintenance,
  IconPlus,
  IconProjects,
  IconQuotation,
  IconSettings,
  IconSurvey,
  IconTrash,
} from "../../components/icons";

/* ── Demo data (showcase content, not chrome) ───────────────────────────── */
interface DemoClient {
  id: string;
  name: string;
  ref: string;
  location: string;
  kwp: number;
  statusKey: string;
  tone: StatTone;
}

const DEMO_CLIENTS: DemoClient[] = [
  { id: "1", name: "Rami Haddad", ref: "SF-1042", location: "Beirut", kwp: 8.4, statusKey: "installed", tone: "success" },
  { id: "2", name: "Layla Khoury", ref: "SF-1043", location: "Jounieh", kwp: 12.0, statusKey: "survey", tone: "info" },
  { id: "3", name: "Karim Nassar", ref: "SF-1044", location: "Tripoli", kwp: 5.6, statusKey: "lead", tone: "warning" },
  { id: "4", name: "Nour Saliba", ref: "SF-1045", location: "Zahlé", kwp: 16.2, statusKey: "critical", tone: "danger" },
  { id: "5", name: "Tarek Aoun", ref: "SF-1046", location: "Byblos", kwp: 9.8, statusKey: "quoted", tone: "neutral" },
];

function initials(name: string): string {
  return name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

/* ── Small layout helpers ───────────────────────────────────────────────── */
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-stack-md">
      <h2 className="text-title-lg text-on-surface">{title}</h2>
      {children}
    </section>
  );
}

function StateLabel({ children }: { children: React.ReactNode }) {
  return <p className="mb-stack-xs text-label-sm text-on-surface-variant">{children}</p>;
}

export default function ComponentsShowcase() {
  const { t } = useTranslation();
  const [activeId, setActiveId] = useState("dashboard");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [page, setPage] = useState(1);

  const navGroups: NavGroup[] = useMemo(
    () => [
      {
        title: t("nav.sectionMain"),
        items: [
          { id: "dashboard", label: t("nav.dashboard"), icon: IconDashboard },
          { id: "clients", label: t("nav.clients"), icon: IconClients },
          { id: "siteSurveys", label: t("nav.siteSurveys"), icon: IconSurvey },
          { id: "aiPlans", label: t("nav.aiPlans"), icon: IconAiPlan },
          { id: "quotations", label: t("nav.quotations"), icon: IconQuotation },
          { id: "projects", label: t("nav.projects"), icon: IconProjects },
          { id: "maintenance", label: t("nav.maintenance"), icon: IconMaintenance },
          { id: "inventory", label: t("nav.inventory"), icon: IconInventory },
        ],
      },
      {
        title: t("nav.sectionSystem"),
        items: [{ id: "settings", label: t("nav.settings"), icon: IconSettings }],
      },
    ],
    [t],
  );

  const columns: Column<DemoClient>[] = useMemo(
    () => [
      {
        id: "name",
        header: t("demo.colClient"),
        cell: (row) => (
          <div className="flex items-center gap-stack-sm">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-label-sm font-semibold text-primary">
              {initials(row.name)}
            </span>
            <span className="font-medium">{row.name}</span>
          </div>
        ),
      },
      { id: "ref", header: t("demo.colRef"), cell: (row) => row.ref },
      { id: "location", header: t("demo.colLocation"), cell: (row) => row.location },
      {
        id: "kwp",
        header: t("demo.colCapacity"),
        align: "end",
        cell: (row) => `${row.kwp.toFixed(1)} kWp`,
      },
      {
        id: "status",
        header: t("demo.colStatus"),
        cell: (row) => <StatChip tone={row.tone}>{t(`status.${row.statusKey}`)}</StatChip>,
      },
    ],
    [t],
  );

  const rowActions = (row: DemoClient) => (
    <>
      <Button variant="ghost" size="sm" iconOnly aria-label={`${t("actions.view")} ${row.name}`} startIcon={<IconEye className="h-5 w-5" />} />
      <Button variant="ghost" size="sm" iconOnly aria-label={`${t("actions.edit")} ${row.name}`} startIcon={<IconEdit className="h-5 w-5" />} />
      <Button variant="ghost" size="sm" iconOnly aria-label={`${t("actions.delete")} ${row.name}`} className="text-error" startIcon={<IconTrash className="h-5 w-5" />} />
    </>
  );

  const chipTones: { tone: StatTone; key: string }[] = [
    { tone: "success", key: "installed" },
    { tone: "info", key: "survey" },
    { tone: "warning", key: "lead" },
    { tone: "danger", key: "critical" },
    { tone: "neutral", key: "quoted" },
  ];

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar
        appName={t("app.name")}
        tagline={t("app.tagline")}
        groups={navGroups}
        activeId={activeId}
        onSelect={(id) => {
          setActiveId(id);
          setMobileOpen(false);
        }}
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onMenuClick={() => setMobileOpen(true)} />

        <main className="mx-auto w-full max-w-content flex-1 space-y-stack-xl p-gutter">
          <PageHeader
            title={t("showcase.title")}
            subtitle={t("showcase.subtitle")}
            actions={
              <>
                <Button variant="secondary" startIcon={<IconExport className="h-5 w-5" />}>
                  {t("actions.export")}
                </Button>
                <Button variant="primary" startIcon={<IconPlus className="h-5 w-5" />}>
                  {t("actions.addClient")}
                </Button>
              </>
            }
          />

          {/* Buttons */}
          <Section title={t("showcase.buttons")}>
            <div className="grid gap-stack-lg sm:grid-cols-3">
              {(["primary", "secondary", "ghost"] as const).map((variant) => (
                <Card key={variant}>
                  <StateLabel>{t(`showcase.${variant}`)}</StateLabel>
                  <div className="flex flex-wrap items-center gap-stack-sm">
                    <Button variant={variant}>{t("showcase.default")}</Button>
                    <Button
                      variant={variant}
                      className={
                        variant === "primary"
                          ? "shadow-card-hover brightness-[1.04]"
                          : variant === "secondary"
                            ? "bg-tertiary/5"
                            : "bg-surface-container"
                      }
                    >
                      {t("showcase.hover")}
                    </Button>
                    <Button variant={variant} disabled>
                      {t("showcase.disabled")}
                    </Button>
                    <Button variant={variant} loading>
                      {t("showcase.loading")}
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
            <Card>
              <StateLabel>{t("showcase.iconButtons")}</StateLabel>
              <div className="flex flex-wrap items-center gap-stack-sm">
                <Button variant="primary" iconOnly aria-label={t("actions.add")} startIcon={<IconPlus className="h-5 w-5" />} />
                <Button variant="secondary" iconOnly aria-label={t("actions.export")} startIcon={<IconExport className="h-5 w-5" />} />
                <Button variant="ghost" iconOnly aria-label={t("actions.edit")} startIcon={<IconEdit className="h-5 w-5" />} />
                <Button variant="ghost" iconOnly disabled aria-label={t("actions.delete")} startIcon={<IconTrash className="h-5 w-5" />} />
                <Button variant="primary" iconOnly loading aria-label={t("showcase.loading")} />
              </div>
            </Card>
          </Section>

          {/* Inputs & Select */}
          <Section title={t("showcase.inputs")}>
            <div className="grid gap-stack-lg sm:grid-cols-2 lg:grid-cols-3">
              <Card className="space-y-stack-md">
                <Input label={t("showcase.inputDefault")} placeholder={t("topbar.searchPlaceholder")} />
                <Input label={t("showcase.inputFocusHint")} placeholder={t("showcase.inputFocusHint")} />
              </Card>
              <Card className="space-y-stack-md">
                <Input label={t("showcase.inputDisabled")} placeholder={t("showcase.inputDisabled")} disabled />
                <Input
                  label={t("showcase.inputError")}
                  defaultValue=""
                  error={t("showcase.errorMessage")}
                />
              </Card>
              <Card className="space-y-stack-md">
                <Select
                  label={t("common.language")}
                  placeholder={t("select.placeholder")}
                  defaultValue=""
                  options={[
                    { value: "en", label: t("common.english") },
                    { value: "ar", label: t("common.arabic") },
                  ]}
                />
                <Select
                  label={t("showcase.disabled")}
                  disabled
                  defaultValue="en"
                  options={[{ value: "en", label: t("common.english") }]}
                />
              </Card>
            </div>
          </Section>

          {/* Cards */}
          <Section title={t("showcase.cards")}>
            <div className="grid gap-stack-lg sm:grid-cols-2">
              <Card>
                <StateLabel>{t("showcase.card")}</StateLabel>
                <p className="text-headline-md text-on-surface">248.6 kWp</p>
                <p className="mt-stack-xs text-body-md text-on-surface-variant">
                  {t("demo.clientsSubtitle")}
                </p>
              </Card>
              <Card interactive>
                <StateLabel>{t("showcase.interactiveCard")}</StateLabel>
                <p className="text-headline-md text-on-surface">32</p>
                <p className="mt-stack-xs text-body-md text-on-surface-variant">
                  {t("nav.projects")}
                </p>
              </Card>
            </div>
          </Section>

          {/* Status chips */}
          <Section title={t("showcase.statChips")}>
            <Card>
              <div className="flex flex-wrap gap-stack-sm">
                {chipTones.map(({ tone, key }) => (
                  <StatChip key={tone} tone={tone}>
                    {t(`status.${key}`)}
                  </StatChip>
                ))}
              </div>
            </Card>
          </Section>

          {/* Data table */}
          <Section title={t("showcase.dataTable")}>
            <DataTable
              columns={columns}
              data={DEMO_CLIENTS}
              getRowId={(r) => r.id}
              rowActions={rowActions}
              pagination={{ page, pageSize: 10, total: 1284, onPageChange: setPage }}
            />
            <div className="grid gap-stack-lg lg:grid-cols-2">
              <DataTable columns={columns} data={[]} getRowId={(r) => r.id} isLoading />
              <DataTable columns={columns} data={[]} getRowId={(r) => r.id} />
            </div>
          </Section>
        </main>
      </div>
    </div>
  );
}
