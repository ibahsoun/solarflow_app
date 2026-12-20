import { useTranslation } from "react-i18next";
import { Card, PageHeader } from "../components/ui";

/**
 * Stand-in for feature screens not yet built (clients, quotations, …). Keeps the
 * role-aware nav fully navigable during Milestone 3 review; each screen gets its
 * real implementation in its own milestone.
 */
export default function SectionPlaceholder({ titleKey }: { titleKey: string }) {
  const { t } = useTranslation();
  return (
    <div className="space-y-stack-lg">
      <PageHeader title={t(titleKey)} />
      <Card>
        <p className="text-body-md text-on-surface-variant">{t("placeholder.comingSoon")}</p>
      </Card>
    </div>
  );
}
