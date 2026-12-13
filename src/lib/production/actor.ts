import "server-only";
import { requirePermission, userHasPermission } from "@/lib/auth/dal";
import { GRANTS, type ProductionActor } from "./domain";
export async function productionActor(): Promise<ProductionActor> {
  const user = await requirePermission("manufacturing.view");
  const codes = [...GRANTS, "users.manage"] as const;
  const allowed = await Promise.all(
    codes.map((code) => userHasPermission(user, code)),
  );
  return { ...user, grants: codes.filter((_, i) => allowed[i]) };
}
