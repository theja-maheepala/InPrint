"use client";

import { HistoryIcon, SearchIcon } from "lucide-react";
import { useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AUDIT_ACTION_LABELS,
  AUDIT_ACTIONS,
  type AuditAction,
} from "@/lib/audit-actions";
import type { AuditLogItem } from "@/lib/audit-types";

function formatTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatChangeValue(value: unknown) {
  if (value === null || value === undefined) return "—";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

export function AuditLogsClient({
  logs,
  scope = "own",
}: {
  logs: AuditLogItem[];
  scope?: "all" | "own";
}) {
  const [search, setSearch] = useState("");
  const [action, setAction] = useState<string>("all");

  const actionItems = useMemo(
    () => [
      { value: "all", label: "All actions" },
      ...AUDIT_ACTIONS.map((value) => ({
        value,
        label: AUDIT_ACTION_LABELS[value],
      })),
    ],
    [],
  );

  const rows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return logs.filter((log) => {
      if (action !== "all" && log.action !== action) return false;
      if (!query) return true;
      return (
        log.userEmail.toLowerCase().includes(query) ||
        log.userName.toLowerCase().includes(query) ||
        log.summary.toLowerCase().includes(query) ||
        log.actionLabel.toLowerCase().includes(query) ||
        log.entityType.toLowerCase().includes(query) ||
        log.entityId.toLowerCase().includes(query)
      );
    });
  }, [action, logs, search]);

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1>Audit log</h1>
        <p className="text-sm text-muted-foreground">
          {scope === "all"
            ? "Every user action is recorded with who did it, what changed, and when."
            : "Your own actions are listed here with what changed and when."}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Activity history</CardTitle>
          <CardDescription>
            {scope === "all"
              ? `Showing the latest ${logs.length} recorded actions across all users.`
              : `Showing the latest ${logs.length} actions from your account.`}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <InputGroup className="max-w-md">
              <InputGroupAddon>
                <SearchIcon />
              </InputGroupAddon>
              <InputGroupInput
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={
                  scope === "all"
                    ? "Search user, action, or entity"
                    : "Search action or entity"
                }
              />
            </InputGroup>
            <Select
              items={actionItems}
              value={action}
              onValueChange={(value) => setAction((value as string) || "all")}
            >
              <SelectTrigger className="w-64">
                <SelectValue />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                <SelectGroup>
                  {actionItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          {rows.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <HistoryIcon />
                </EmptyMedia>
                <EmptyTitle>No matching audit entries</EmptyTitle>
                <EmptyDescription>
                  Try a different search term or action filter.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Time</TableHead>
                  <TableHead>User</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Summary</TableHead>
                  <TableHead>Changes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((log) => {
                  const changed = log.changes?.changed ?? [];
                  return (
                    <TableRow key={log.id}>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {formatTime(log.createdAt)}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-0.5">
                          <span className="font-medium">
                            {log.userName || log.userEmail}
                          </span>
                          {log.userName ? (
                            <span className="text-xs text-muted-foreground">
                              {log.userEmail}
                            </span>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">{log.actionLabel}</Badge>
                        {log.entityType ? (
                          <p className="mt-1 text-xs text-muted-foreground">
                            {log.entityType}
                            {log.entityId ? ` #${log.entityId}` : ""}
                          </p>
                        ) : null}
                      </TableCell>
                      <TableCell className="max-w-xs">
                        <p className="text-sm">{log.summary}</p>
                        <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                          {log.action as AuditAction}
                        </p>
                      </TableCell>
                      <TableCell className="max-w-sm">
                        {changed.length === 0 && !log.changes?.meta ? (
                          <span className="text-muted-foreground">—</span>
                        ) : (
                          <div className="flex flex-col gap-1 text-xs">
                            {changed.map((field) => (
                              <p key={field}>
                                <span className="font-medium">{field}:</span>{" "}
                                <span className="text-muted-foreground">
                                  {formatChangeValue(
                                    log.changes?.before?.[field],
                                  )}
                                </span>{" "}
                                →{" "}
                                <span>
                                  {formatChangeValue(
                                    log.changes?.after?.[field],
                                  )}
                                </span>
                              </p>
                            ))}
                            {log.changes?.meta
                              ? Object.entries(log.changes.meta).map(
                                  ([key, value]) => (
                                    <p key={key} className="text-muted-foreground">
                                      {key}: {formatChangeValue(value)}
                                    </p>
                                  ),
                                )
                              : null}
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
