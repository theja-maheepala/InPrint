import { redirect } from "next/navigation";

import { ChangePasswordForm } from "@/components/auth/change-password-form";
import { AuthShell } from "@/components/cms/auth-shell";
import { getCurrentUser } from "@/lib/auth/dal";

export const instant = false;

export default async function ChangePasswordPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (!user.mustChangePassword) {
    redirect("/");
  }

  return (
    <AuthShell
      title="Set your password"
      description={`First-time sign-in for ${user.email}. Choose a new password, or keep the temporary one.`}
    >
      <ChangePasswordForm />
    </AuthShell>
  );
}
