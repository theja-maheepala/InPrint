"use client";

import Link from "next/link";
import { Fragment } from "react";
import { usePathname } from "next/navigation";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

const LABEL_MAP: Record<string, string> = {
  inventory: "Inventory",
  manufacturing: "Manufacturing",
  boms: "Bills of materials",
  manage: "Workspace",
  register: "Register material",
  "manufacturing-orders": "Manufacturing orders",
  new: "New order",
  users: "Users",
  roles: "Roles & permissions",
  "audit-logs": "Audit log",
  "change-password": "Change password",
  setup: "Setup",
  login: "Sign in",
};

function labelForSegment(segment: string, index: number, parts: string[]) {
  if (LABEL_MAP[segment]) return LABEL_MAP[segment];

  const parent = parts[index - 1];
  if (parent === "inventory" || parent === "manufacturing-orders") {
    return "Details";
  }

  return segment
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function CmsBreadcrumb() {
  const pathname = usePathname();
  const parts = pathname.split("/").filter(Boolean);

  const trail = [
    { href: "/", label: "Dashboard" },
    ...parts.map((segment, index) => ({
      href:
        segment === "manufacturing"
          ? "/manufacturing/manage/overview"
          : `/${parts.slice(0, index + 1).join("/")}`,
      label: labelForSegment(segment, index, parts),
    })),
  ];

  return (
    <Breadcrumb>
      <BreadcrumbList>
        {trail.map((item, index) => {
          const isLast = index === trail.length - 1;

          return (
            <Fragment key={`${item.href}-${index}`}>
              {index > 0 ? <BreadcrumbSeparator /> : null}
              <BreadcrumbItem>
                {isLast ? (
                  <BreadcrumbPage>{item.label}</BreadcrumbPage>
                ) : (
                  <BreadcrumbLink render={<Link href={item.href} />}>
                    {item.label}
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
