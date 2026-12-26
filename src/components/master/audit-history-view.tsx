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
          className="h-11 rounded-full border border-input bg-white/75 dark:bg-[#0B1C1E]/80 px-4 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
          className="h-11 rounded-full border border-input bg-white/75 dark:bg-[#0B1C1E]/80 px-4 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
                      <span className="text-xs text-muted-foreground shrink-0 whitespace-nowrap">
                        {new Date(log.created_at).toLocaleString()}
                      </span>
                    </button>

                    {isExpanded && (
                      <div className="mt-3 ml-6 grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="rounded-xl border border-border bg-background/60 p-3">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                            Before (old_data)
                          </p>
                          <pre className="text-[11px] font-mono overflow-x-auto text-muted-foreground">
                            {log.old_data
                              ? JSON.stringify(log.old_data, null, 2)
                              : "null"}
                          </pre>
                        </div>
                        <div className="rounded-xl border border-border bg-background/60 p-3">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                            After (new_data)
                          </p>
                          <pre className="text-[11px] font-mono overflow-x-auto text-foreground">
                            {log.new_data
                              ? JSON.stringify(log.new_data, null, 2)
                              : "null"}
                          </pre>
                        </div>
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
