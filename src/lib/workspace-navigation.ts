import { SECTIONS } from "@/lib/stock/catalog";
import { PRODUCTION_SECTIONS } from "@/lib/production/catalog";

export type NavigationGroup = {
  title?: string;
  items: { title: string; href: string }[];
};

export const NAVIGATION_PERMISSIONS = [
  "inventory.view",
  "inventory.valuation",
  "inventory.manage",
  "inventory.export",
  "inventory.configure",
  "audit.view_all",
  "manufacturing.view",
  "manufacturing.cost",
  "manufacturing.company_all",
  "manufacturing.assigned_all",
  "users.manage",
] as const;

export function canAccessMaterialRegister(grants: readonly string[]) {
  return [
    "inventory.view",
    "inventory.valuation",
    "inventory.manage",
    "inventory.export",
  ].every((code) => grants.includes(code));
}

export function inventoryNavigation(
  grants: readonly string[],
): NavigationGroup[] {
  if (!grants.includes("inventory.view")) return [];
  return SECTIONS.map((group) => ({
    title: group.group,
    items: group.items
      .filter(
        ([key]) =>
          (grants.includes("inventory.valuation") ||
            !["valuation", "landed-costs"].includes(key)) &&
          (grants.includes("inventory.configure") ||
            ![
              "settings",
              "routes",
              "route-rules",
              "operation-types",
              "integrations",
              "taxes",
            ].includes(key)) &&
          (key !== "audit" || grants.includes("audit.view_all")),
      )
      .flatMap(([key, title]) => [
        { title, href: `/inventory/manage/${key}` },
        ...(key === "overview" && canAccessMaterialRegister(grants)
          ? [{ title: "Material register", href: "/inventory" }]
          : []),
      ]),
  })).filter((group) => group.items.length);
}

export function manufacturingNavigation(
  grants: readonly string[],
): NavigationGroup[] {
  if (!grants.includes("manufacturing.view")) return [];
  return [
    {
      items: PRODUCTION_SECTIONS.filter(
        ([key]) =>
          (key !== "costs" || grants.includes("manufacturing.cost")) &&
          (key !== "memberships" || grants.includes("users.manage")) &&
          (key !== "companies" ||
            grants.includes("manufacturing.company_all")) &&
          (key !== "audit" || grants.includes("manufacturing.assigned_all")),
      ).map(([key, title]) => ({
        title,
        href: `/manufacturing/manage/${key}`,
      })),
    },
  ];
}
