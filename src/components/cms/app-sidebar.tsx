"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardListIcon,
  HistoryIcon,
  LayoutDashboardIcon,
  LogOutIcon,
  PackageIcon,
  ShieldIcon,
  UsersIcon,
} from "lucide-react";

import { logout } from "@/app/actions/auth";
import { BrandLogo } from "@/components/cms/brand-logo";
import {
  Avatar,
  AvatarFallback,
} from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import type { AuthUser } from "@/lib/auth/dal";

const baseNav = [
  { title: "Dashboard", href: "/", icon: LayoutDashboardIcon },
  { title: "Inventory", href: "/inventory", icon: PackageIcon },
  {
    title: "Manufacturing",
    href: "/manufacturing-orders",
    icon: ClipboardListIcon,
  },
] as const;

function isActivePath(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function initials(user: AuthUser) {
  const source = user.name?.trim() || user.email;
  return source
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function SidebarBrand() {
  const { state, isMobile } = useSidebar();
  const compact = !isMobile && state === "collapsed";

  if (compact) {
    return (
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton
            size="lg"
            render={<Link href="/" />}
            tooltip="InPrint Solutions"
            className="hover:bg-transparent hover:text-sidebar-foreground data-active:bg-transparent"
          >
            <BrandLogo compact priority />
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    );
  }

  return (
    <Link
      href="/"
      className="flex items-center rounded-lg px-2 py-2 outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
    >
      <BrandLogo priority className="h-8" />
      <span className="sr-only">InPrint Solutions</span>
    </Link>
  );
}

export function AppSidebar({
  user,
  canManageUsers = false,
  canManageRoles = false,
  canViewAudit = false,
}: {
  user: AuthUser;
  canManageUsers?: boolean;
  canManageRoles?: boolean;
  canViewAudit?: boolean;
}) {
  const pathname = usePathname();
  const showAdmin = canManageUsers || canManageRoles;
  const mainNav = [
    ...baseNav,
    ...(canViewAudit
      ? ([{ title: "Audit log", href: "/audit-logs", icon: HistoryIcon }] as const)
      : []),
  ];

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarBrand />
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Workspace</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {mainNav.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    render={<Link href={item.href} />}
                    isActive={isActivePath(pathname, item.href)}
                    tooltip={item.title}
                  >
                    <item.icon />
                    <span>{item.title}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {showAdmin ? (
          <SidebarGroup>
            <SidebarGroupLabel>Administration</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {canManageUsers ? (
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      render={<Link href="/users" />}
                      isActive={isActivePath(pathname, "/users")}
                      tooltip="Users"
                    >
                      <UsersIcon />
                      <span>Users</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ) : null}
                {canManageRoles ? (
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      render={<Link href="/roles" />}
                      isActive={isActivePath(pathname, "/roles")}
                      tooltip="Roles & permissions"
                    >
                      <ShieldIcon />
                      <span>Roles & permissions</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ) : null}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ) : null}
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <SidebarMenuButton
                    size="lg"
                    className="data-open:bg-sidebar-accent data-open:text-sidebar-accent-foreground"
                  />
                }
              >
                <Avatar className="size-8 rounded-lg after:hidden">
                  <AvatarFallback className="rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                    {initials(user)}
                  </AvatarFallback>
                </Avatar>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-medium">
                    {user.name || "User"}
                  </span>
                  <span className="truncate text-xs text-sidebar-foreground/60">
                    {user.email}
                  </span>
                </div>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                className="w-56"
                side="top"
                align="start"
                sideOffset={8}
              >
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="font-normal">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-sm font-medium">
                        {user.name || "User"}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {user.email}
                      </span>
                    </div>
                  </DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <form action={logout}>
                    <DropdownMenuItem
                      nativeButton={false}
                      render={<button type="submit" className="w-full" />}
                    >
                      <LogOutIcon />
                      Sign out
                    </DropdownMenuItem>
                  </form>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
