import { connection } from "next/server";
import { redirect } from "next/navigation";

import { AuditLogsClient } from "@/components/cms/audit-logs-client";
import { requireUser, userHasPermission } from "@/lib/auth/dal";
import { listAuditLogs } from "@/lib/audit-logs";

export const instant = false;

export default async function AuditLogsPage() {
  const user = await requireUser();
  const [canViewOwn, canViewAll] = await Promise.all([
    userHasPermission(user, "audit.view"),
    userHasPermission(user, "audit.view_all"),
  ]);

  if (!canViewOwn && !canViewAll) {
    redirect("/");
  }

  await connection();

  const logs = await listAuditLogs(
    canViewAll ? { limit: 200 } : { userId: user.id, limit: 200 },
  );

  return (
    <AuditLogsClient logs={logs} scope={canViewAll ? "all" : "own"} />
  );
}
