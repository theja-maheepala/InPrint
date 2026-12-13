import { NAVIGATION_PERMISSIONS } from "@/lib/workspace-navigation";
import { Suspense } from "react";

import { AppSidebar } from "@/components/cms/app-sidebar";
import { CmsBreadcrumb } from "@/components/cms/cms-breadcrumb";
import { ThemeToggle } from "@/components/cms/theme-toggle";
import { Separator } from "@/components/ui/separator";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser, userHasPermission } from "@/lib/auth/dal";

export const instant = false;

async function CmsShell({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const [canManageUsers, canManageRoles, canViewOwnAudit, canViewAllAudit] =
    await Promise.all([
      userHasPermission(user, "users.manage"),
      userHasPermission(user, "roles.manage"),
      userHasPermission(user, "audit.view"),
      userHasPermission(user, "audit.view_all"),
    ]);
  const canViewAudit = canViewOwnAudit || canViewAllAudit;
  const navigationAllowed = await Promise.all(
    NAVIGATION_PERMISSIONS.map((code) => userHasPermission(user, code)),
  );
  const navigationGrants = NAVIGATION_PERMISSIONS.filter(
    (_, index) => navigationAllowed[index],
  );

  return (
    <SidebarProvider>
      <AppSidebar
        user={user}
        canManageUsers={canManageUsers}
        canManageRoles={canManageRoles}
        canViewAudit={canViewAudit}
        navigationGrants={navigationGrants}
      />
      <SidebarInset className="min-w-0">
        <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-4 border-b border-border bg-header px-4">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="h-4" />
          <CmsBreadcrumb />
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </header>
        <div className="flex min-w-0 flex-1 flex-col gap-6 p-4 md:p-6">
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}

export default function CmsLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-svh items-center justify-center bg-background p-6">
          <Skeleton className="h-10 w-48" />
        </div>
      }
    >
      <CmsShell>{children}</CmsShell>
    </Suspense>
  );
}
