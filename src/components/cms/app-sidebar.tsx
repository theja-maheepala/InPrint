"use client";

import Link from "next/link";
import { useState } from "react";
import { cn } from "cn";
import { Collapsible } from "@base-ui/react/collapsible";
import {
  inventoryNavigation,
  manufacturingNavigation,
  type NavigationGroup,
} from "@/lib/workspace-navigation";
import { usePathname } from "next/navigation";
import {
  ChevronRightIcon,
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
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import type { AuthUser } from "@/lib/auth/dal";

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

function ModuleNavigation({
  title,
  icon: Icon,
  groups,
  active,
  pathname,
}: {
  title: string;
  icon: typeof PackageIcon;
  groups: NavigationGroup[];
  active: boolean;
  pathname: string;
}) {
  const { state, isMobile, setOpen, setOpenMobile } = useSidebar();
  const [expanded, setExpanded] = useState(active);
  const activeHref = groups
    .flatMap((group) => group.items)
    .filter((item) => isActivePath(pathname, item.href))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  return (
    <Collapsible.Root
      open={expanded}
      onOpenChange={(next) =>
        setExpanded(!isMobile && state === "collapsed" ? true : next)
      }
      render={<SidebarMenuItem />}
    >
      <Collapsible.Trigger
        render={<SidebarMenuButton tooltip={title} isActive={active} />}
        onClick={() => {
          if (!isMobile && state === "collapsed") setOpen(true);
        }}
      >
        <Icon />
        <span>{title}</span>
        <ChevronRightIcon
          className={cn(
            "ml-auto transition-transform",
            expanded && "rotate-90",
          )}
        />
      </Collapsible.Trigger>
      <Collapsible.Panel>
        <SidebarMenuSub aria-label={`${title} sections`}>
          {groups.map((group, index) => (
            <SidebarMenuSubItem key={group.title || index}>
              {group.title && (
                <p className="px-2 pt-3 pb-1 text-xs font-medium text-sidebar-foreground/60">
                  {group.title}
                </p>
              )}
              <SidebarMenu className="gap-0.5">
                {group.items.map((item) => (
                  <SidebarMenuSubItem key={item.href}>
                    <SidebarMenuSubButton
                      render={<Link href={item.href} />}
                      isActive={item.href === activeHref}
                      aria-current={
                        item.href === activeHref ? "page" : undefined
                      }
                      onClick={() => {
                        if (isMobile) setOpenMobile(false);
                      }}
                    >
                      <span>{item.title}</span>
                    </SidebarMenuSubButton>
                  </SidebarMenuSubItem>
                ))}
              </SidebarMenu>
            </SidebarMenuSubItem>
          ))}
        </SidebarMenuSub>
      </Collapsible.Panel>
    </Collapsible.Root>
  );
}

export function AppSidebar({
  user,
  canManageUsers = false,
  canManageRoles = false,
  canViewAudit = false,
  navigationGrants = [],
}: {
  user: AuthUser;
  canManageUsers?: boolean;
  canManageRoles?: boolean;
  canViewAudit?: boolean;
  navigationGrants?: string[];
}) {
  const pathname = usePathname();
  const showAdmin = canManageUsers || canManageRoles;
  const inventoryGroups = inventoryNavigation(navigationGrants);
  const manufacturingGroups = manufacturingNavigation(navigationGrants);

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
              <SidebarMenuItem>
                <SidebarMenuButton
                  render={<Link href="/" />}
                  isActive={pathname === "/"}
                  tooltip="Dashboard"
                >
                  <LayoutDashboardIcon />
                  <span>Dashboard</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
              {inventoryGroups.length > 0 && (
                <ModuleNavigation
                  key={`${pathname}:inventory`}
                  title="Inventory"
                  icon={PackageIcon}
                  groups={inventoryGroups}
                  pathname={pathname}
                  active={isActivePath(pathname, "/inventory")}
                />
              )}
              {manufacturingGroups.length > 0 && (
                <ModuleNavigation
                  key={`${pathname}:manufacturing`}
                  title="Manufacturing"
                  icon={ClipboardListIcon}
                  groups={manufacturingGroups}
                  pathname={pathname}
                  active={
                    isActivePath(pathname, "/manufacturing") ||
                    isActivePath(pathname, "/manufacturing-orders")
                  }
                />
              )}
              {canViewAudit && (
                <SidebarMenuItem>
                  <SidebarMenuButton
                    render={<Link href="/audit-logs" />}
                    isActive={isActivePath(pathname, "/audit-logs")}
                    tooltip="Audit log"
                  >
                    <HistoryIcon />
                    <span>Audit log</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}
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
