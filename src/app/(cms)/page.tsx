import Link from "next/link";
import {
  ClipboardListIcon,
  PackageIcon,
  ShieldIcon,
  UsersIcon,
} from "lucide-react";

import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireUser, userHasPermission } from "@/lib/auth/dal";

export const instant = false;

export default async function DashboardPage() {
  const user = await requireUser();
  const [canManageUsers, canManageRoles] = await Promise.all([
    userHasPermission(user, "users.manage"),
    userHasPermission(user, "roles.manage"),
  ]);

  const modules = [
    {
      title: "Inventory",
      description: "Stock levels, shortages, and warehouse locations.",
      href: "/inventory/manage/overview",
      icon: PackageIcon,
    },
    {
      title: "Manufacturing orders",
      description: "Plan and track production orders.",
      href: "/manufacturing-orders",
      icon: ClipboardListIcon,
    },
    ...(canManageUsers
      ? [
          {
            title: "Users",
            description: "Create accounts and share first-time passwords.",
            href: "/users",
            icon: UsersIcon,
          },
        ]
      : []),
    ...(canManageRoles
      ? [
          {
            title: "Roles & permissions",
            description: "Define roles and control module access.",
            href: "/roles",
            icon: ShieldIcon,
          },
        ]
      : []),
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1>Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Welcome back{user.name ? `, ${user.name}` : ""}. Choose a module to
          continue.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {modules.map((module) => (
          <Link key={module.href} href={module.href} className="group">
            <Card className="h-full border-border shadow-sm transition-colors group-hover:border-secondary group-hover:bg-card">
              <CardHeader>
                <div className="mb-2 flex size-9 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
                  <module.icon />
                </div>
                <CardTitle>{module.title}</CardTitle>
                <CardDescription>{module.description}</CardDescription>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
