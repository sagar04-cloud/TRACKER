"use client";

import * as React from "react";
import { ChevronDown, ChevronRight, History, Search } from "lucide-react";
import type { AuditLog } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const IGNORED_DIFF_KEYS = new Set(["updated_at", "password_hash"]);

function formatFieldLabel(key: string): string {
  return key
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function formatDiffValue(val: unknown): string {
  if (val === null || val === undefined || val === "") return "empty";
  if (typeof val === "boolean") return val ? "Yes" : "No";
  if (typeof val === "object") return JSON.stringify(val);
  return String(val);
}

interface FieldDiffRow {
  field: string;
  label: string;
  before: string;
  after: string;
}

function computeFieldDiffs(
  action: AuditLog["action"],
  oldData: Record<string, unknown> | null,
  newData: Record<string, unknown> | null
): FieldDiffRow[] {
  const keys = Array.from(
    new Set([...Object.keys(oldData ?? {}), ...Object.keys(newData ?? {})])
  ).filter((k) => !IGNORED_DIFF_KEYS.has(k));

  const rows: FieldDiffRow[] = [];
  for (const key of keys) {
    const oldVal = oldData?.[key];
    const newVal = newData?.[key];

    if (action === "UPDATE") {
      if (JSON.stringify(oldVal) === JSON.stringify(newVal)) continue;
      rows.push({
        field: key,
        label: formatFieldLabel(key),
        before: formatDiffValue(oldVal),
        after: formatDiffValue(newVal),
      });
    } else if (action === "INSERT") {
      if (newVal === null || newVal === undefined || newVal === "") continue;
      rows.push({
        field: key,
        label: formatFieldLabel(key),
        before: "",
        after: formatDiffValue(newVal),
      });
    } else if (action === "DELETE") {
      if (oldVal === null || oldVal === undefined || oldVal === "") continue;
      rows.push({
        field: key,
        label: formatFieldLabel(key),
        before: formatDiffValue(oldVal),
        after: "",
      });
    }
  }
  return rows;
}

export function AuditHistoryView({ logs }: { logs: AuditLog[] }) {
  const [search, setSearch] = React.useState("");
  const [entityFilter, setEntityFilter] = React.useState("all");
  const [actionFilter, setActionFilter] = React.useState("all");
  const [expandedId, setExpandedId] = React.useState<string | null>(null);

  const entityTypes = React.useMemo(() => {
    const set = new Set(logs.map((l) => l.entity_type));
    return ["all", ...Array.from(set)];
  }, [logs]);

  const filteredLogs = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((log) => {
      if (entityFilter !== "all" && log.entity_type !== entityFilter) {
        return false;
      }
      if (actionFilter !== "all" && log.action !== actionFilter) {
        return false;
      }
      if (!q) return true;
      return (
        log.summary.toLowerCase().includes(q) ||
        (log.actor_name ?? "").toLowerCase().includes(q) ||
        log.entity_type.toLowerCase().includes(q)
      );
    });
  }, [logs, search, entityFilter, actionFilter]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl sm:text-3xl font-bold">
          Audit & Edit History
        </h1>
        <p className="text-sm text-muted-foreground">
          Tamper-proof database change log showing who changed what, and when.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            id="audit-search"
            name="audit_search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search summary, actor, or table..."
            aria-label="Search audit history"
            className="pl-9"
          />
        </div>
        <select
          id="audit-entity-filter"
          name="audit_entity"
          value={entityFilter}
          onChange={(e) => setEntityFilter(e.target.value)}
          aria-label="Filter by entity"
          className="h-10 rounded-xl border border-input bg-card px-3.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {entityTypes.map((et) => (
            <option key={et} value={et}>
              {et === "all" ? "All Entities" : et}
            </option>
          ))}
        </select>
        <select
          id="audit-action-filter"
          name="audit_action"
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          aria-label="Filter by action"
          className="h-10 rounded-xl border border-input bg-card px-3.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <option value="all">All Actions</option>
          <option value="INSERT">INSERT</option>
          <option value="UPDATE">UPDATE</option>
          <option value="DELETE">DELETE</option>
        </select>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <History className="h-4 w-4 text-primary" />
            Change Timeline ({filteredLogs.length})
          </CardTitle>
          <CardDescription>
            Tap any entry to inspect before/after record snapshots.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredLogs.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              No matching audit events found.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {filteredLogs.map((log) => {
                const isExpanded = expandedId === log.id;
                const actionVariant =
                  log.action === "INSERT"
                    ? "lime"
                    : log.action === "UPDATE"
                    ? "amber"
                    : "red";
                const diffs = isExpanded
                  ? computeFieldDiffs(log.action, log.old_data, log.new_data)
                  : [];

                return (
                  <div key={log.id} className="py-3.5">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedId(isExpanded ? null : log.id)
                      }
                      className="w-full text-left flex items-start justify-between gap-3 cursor-pointer"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        {isExpanded ? (
                          <ChevronDown className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                        ) : (
                          <ChevronRight className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                        )}
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <Badge variant={actionVariant}>{log.action}</Badge>
                            <Badge variant="secondary">{log.entity_type}</Badge>
                            <span className="text-sm font-medium">
                              {log.summary}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            Actor:{" "}
                            <span className="text-foreground font-medium">
                              {log.actor_name ?? "System"}
                            </span>{" "}
                            ({log.actor_role ?? "system"})
                          </p>
                        </div>
                      </div>
                      <span className="text-xs text-muted-foreground shrink-0 whitespace-nowrap tabular-nums">
                        {new Date(log.created_at).toLocaleString()}
                      </span>
                    </button>

                    {isExpanded && (
                      <div className="mt-3 ml-6 space-y-2.5">
                        {diffs.length === 0 ? (
                          <p className="text-xs text-muted-foreground">
                            No field-level attribute changes recorded.
                          </p>
                        ) : (
                          <div className="rounded-xl border border-border bg-background divide-y divide-border overflow-hidden">
                            {diffs.map((diff) => (
                              <div
                                key={diff.field}
                                className="px-3.5 py-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-xs"
                              >
                                <span className="font-medium text-muted-foreground">
                                  {diff.label}
                                </span>
                                <div className="flex items-center gap-2 flex-wrap font-mono text-[11px]">
                                  {log.action === "UPDATE" ? (
                                    <>
                                      <span className="text-[#be123c] line-through opacity-80">
                                        {diff.before}
                                      </span>
                                      <span className="text-muted-foreground">→</span>
                                      <span className="text-[#4D7C0F] font-medium">
                                        {diff.after}
                                      </span>
                                    </>
                                  ) : log.action === "INSERT" ? (
                                    <span className="text-foreground">
                                      {diff.after}
                                    </span>
                                  ) : (
                                    <span className="text-[#be123c]">
                                      {diff.before}
                                    </span>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        <details className="rounded-xl border border-border bg-background">
                          <summary className="px-3.5 py-2 text-[11px] font-medium text-muted-foreground cursor-pointer select-none hover:text-foreground">
                            Show raw JSON snapshot
                          </summary>
                          <div className="px-3.5 pb-3 pt-1 grid grid-cols-1 md:grid-cols-2 gap-3 border-t border-border">
                            <div>
                              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                                Before (old_data)
                              </p>
                              <pre className="text-[11px] font-mono overflow-x-auto text-muted-foreground">
                                {log.old_data
                                  ? JSON.stringify(log.old_data, null, 2)
                                  : "null"}
                              </pre>
                            </div>
                            <div>
                              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                                After (new_data)
                              </p>
                              <pre className="text-[11px] font-mono overflow-x-auto text-foreground">
                                {log.new_data
                                  ? JSON.stringify(log.new_data, null, 2)
                                  : "null"}
                              </pre>
                            </div>
                          </div>
                        </details>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
