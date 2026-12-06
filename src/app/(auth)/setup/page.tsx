import { redirect } from "next/navigation";

import { SetupAdminForm } from "@/components/auth/setup-admin-form";
import { AuthShell } from "@/components/cms/auth-shell";
import { countUsers } from "@/lib/auth/dal";

export const instant = false;

export default async function SetupPage() {
  const userCount = await countUsers();
  if (userCount > 0) {
    redirect("/login");
  }

  return (
    <AuthShell
      title="Create first admin"
      description="A temporary password is generated automatically. Share it only with the admin account owner."
    >
      <SetupAdminForm />
    </AuthShell>
  );
}
