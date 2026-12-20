import { type KeyboardEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "../../lib/cn";
import { Button } from "./Button";
import { IconChevronLeft, IconChevronRight } from "../icons";

export type ColumnAlign = "start" | "center" | "end";

export interface Column<T> {
  id: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  align?: ColumnAlign;
  /** Extra classes for both header + body cells of this column. */
  className?: string;
}

export interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  getRowId: (row: T) => string;
  isLoading?: boolean;
  emptyLabel?: string;
  /** Inline-end actions cell rendered per row (e.g. view/edit/delete). */
  rowActions?: (row: T) => ReactNode;
  /** Makes each row clickable + keyboard-activatable (e.g. open a detail screen). */
  onRowClick?: (row: T) => void;
  /** Pagination (1-based page). Omit to hide the footer. */
  pagination?: {
    page: number;
    pageSize: number;
    total: number;
    onPageChange: (page: number) => void;
  };
}

const alignClass: Record<ColumnAlign, string> = {
  start: "text-start",
  center: "text-center",
  end: "text-end",
};

export function DataTable<T>({
  columns,
  data,
  getRowId,
  isLoading = false,
  emptyLabel,
  rowActions,
  onRowClick,
  pagination,
}: DataTableProps<T>) {
  const { t, i18n } = useTranslation();
  const nf = new Intl.NumberFormat(i18n.language);
  const colCount = columns.length + (rowActions ? 1 : 0);

  let from = 0;
  let to = 0;
  let canPrev = false;
  let canNext = false;
  if (pagination) {
    const { page, pageSize, total } = pagination;
    from = total === 0 ? 0 : (page - 1) * pageSize + 1;
    to = Math.min(page * pageSize, total);
    canPrev = page > 1;
    canNext = to < total;
  }

  return (
    <div className="overflow-hidden rounded-lg border border-outline-variant bg-surface-container-lowest shadow-card">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-body-md">
          <thead className="sticky top-0 z-10 bg-inverse-surface text-inverse-on-surface">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.id}
                  scope="col"
                  className={cn(
                    "px-stack-md py-stack-sm text-label-md font-medium whitespace-nowrap",
                    alignClass[col.align ?? "start"],
                    col.className,
                  )}
                >
                  {col.header}
                </th>
              ))}
              {rowActions && (
                <th
                  scope="col"
                  className="px-stack-md py-stack-sm text-end text-label-md font-medium whitespace-nowrap"
                >
                  {t("table.actions")}
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td
                  colSpan={colCount}
                  className="px-stack-md py-stack-xl text-center text-on-surface-variant"
                >
                  {t("table.loading")}
                </td>
              </tr>
            ) : data.length === 0 ? (
              <tr>
                <td
                  colSpan={colCount}
                  className="px-stack-md py-stack-xl text-center text-on-surface-variant"
                >
                  {emptyLabel ?? t("table.empty")}
                </td>
              </tr>
            ) : (
              data.map((row) => (
                <tr
                  key={getRowId(row)}
                  className={cn(
                    "border-t border-outline-variant transition odd:bg-surface-container-low/50 hover:bg-surface-container/70",
                    onRowClick &&
                      "cursor-pointer focus-within:bg-surface-container/70 focus:outline-none",
                  )}
                  {...(onRowClick
                    ? {
                        role: "button",
                        tabIndex: 0,
                        onClick: () => onRowClick(row),
                        onKeyDown: (e: KeyboardEvent) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onRowClick(row);
                          }
                        },
                      }
                    : {})}
                >
                  {columns.map((col) => (
                    <td
                      key={col.id}
                      className={cn(
                        "px-stack-md py-stack-sm text-on-surface align-middle",
                        alignClass[col.align ?? "start"],
                        col.className,
                      )}
                    >
                      {col.cell(row)}
                    </td>
                  ))}
                  {rowActions && (
                    <td
                      className="px-stack-md py-stack-sm text-end align-middle"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center justify-end gap-stack-xs">
                        {rowActions(row)}
                      </div>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pagination && (
        <div className="flex flex-wrap items-center justify-between gap-stack-sm border-t border-outline-variant px-stack-md py-stack-sm">
          <p className="text-label-sm text-on-surface-variant">
            {t("table.showing", {
              from: nf.format(from),
              to: nf.format(to),
              total: nf.format(pagination.total),
            })}
          </p>
          <div className="flex items-center gap-stack-xs">
            <Button
              variant="ghost"
              size="sm"
              iconOnly
              aria-label={t("table.previous")}
              disabled={!canPrev}
              onClick={() => pagination.onPageChange(pagination.page - 1)}
              startIcon={<IconChevronLeft className="h-5 w-5 rtl:rotate-180" />}
            />
            <Button
              variant="ghost"
              size="sm"
              iconOnly
              aria-label={t("table.next")}
              disabled={!canNext}
              onClick={() => pagination.onPageChange(pagination.page + 1)}
              startIcon={<IconChevronRight className="h-5 w-5 rtl:rotate-180" />}
            />
          </div>
        </div>
      )}
    </div>
  );
}
