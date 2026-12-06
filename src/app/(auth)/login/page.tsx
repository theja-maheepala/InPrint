import { redirect } from "next/navigation";

import { LoginForm } from "@/components/auth/login-form";
import { AuthShell } from "@/components/cms/auth-shell";
import { countUsers, getCurrentUser } from "@/lib/auth/dal";

export const instant = false;

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect(user.mustChangePassword ? "/change-password" : "/");
  }

  const userCount = await countUsers();

  return (
    <AuthShell
      title="Sign in"
      description="Enter your email and password to access InPrint Solutions."
    >
      <LoginForm showSetupLink={userCount === 0} />
    </AuthShell>
  );
}
