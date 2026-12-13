"use server";

import { revalidatePath } from "next/cache";

import { requirePermission } from "@/lib/auth/dal";
import { buildAuditChanges, recordAudit } from "@/lib/audit";
import {
  formatOperatingHoursSchedule,
  PERIOD_ITEMS,
  WEEKDAY_ITEMS,
  type OperatingHoursFormState,
  type WarehouseFormState,
} from "@/lib/warehouse";
import { db } from "@/prisma/db";
import { transaction, rows } from "@/lib/stock/db";
import { defaults } from "@/lib/stock/ledger";

function text(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

const WEEKDAY_SET = new Set(WEEKDAY_ITEMS.map((d) => d.value));
const PERIOD_SET = new Set(PERIOD_ITEMS.map((p) => p.value));

function parseHour(raw: string) {
  const hour = Number(raw);
  if (!Number.isInteger(hour) || hour < 1 || hour > 12) return null;
  return hour;
}

export async function createOperatingHours(
  _prevState: OperatingHoursFormState | undefined,
  formData: FormData,
): Promise<OperatingHoursFormState> {
  const actor = await requirePermission("inventory.manage");

  const name = text(formData, "name");
  const dayFrom = text(formData, "dayFrom");
  const dayTo = text(formData, "dayTo");
  const fromHour = parseHour(text(formData, "fromHour"));
  const fromPeriod = text(formData, "fromPeriod");
  const toHour = parseHour(text(formData, "toHour"));
  const toPeriod = text(formData, "toPeriod");
  const description = text(formData, "description");

  if (!name) return { error: "Operating hours name is required." };
  if (!WEEKDAY_SET.has(dayFrom as (typeof WEEKDAY_ITEMS)[number]["value"])) {
    return { error: "Select a valid From day." };
  }
  if (!WEEKDAY_SET.has(dayTo as (typeof WEEKDAY_ITEMS)[number]["value"])) {
    return { error: "Select a valid To day." };
  }
  if (fromHour === null) {
    return { error: "From time must be a number from 1 to 12." };
  }
  if (!PERIOD_SET.has(fromPeriod as (typeof PERIOD_ITEMS)[number]["value"])) {
    return { error: "Select AM or PM for From time." };
  }
  if (toHour === null) {
    return { error: "To time must be a number from 1 to 12." };
  }
  if (!PERIOD_SET.has(toPeriod as (typeof PERIOD_ITEMS)[number]["value"])) {
    return { error: "Select AM or PM for To time." };
  }

  const schedule = formatOperatingHoursSchedule({
    dayFrom,
    dayTo,
    fromHour,
    fromPeriod,
    toHour,
    toPeriod,
  });

  const existing = await db.orm.public.OperatingHours.where({ name }).first();
  if (existing) {
    return { error: `Operating hours "${name}" already exists.` };
  }

  const hours = await db.orm.public.OperatingHours.create({
    name,
    dayFrom,
    dayTo,
    fromHour,
    fromPeriod,
    toHour,
    toPeriod,
    schedule,
    description: description || null,
  });

  await recordAudit({
    actor,
    action: "OPERATING_HOURS_CREATED",
    summary: `Created operating hours "${hours.name}"`,
    entityType: "OperatingHours",
    entityId: hours.id,
    changes: buildAuditChanges({
      after: {
        name: hours.name,
        schedule: hours.schedule,
        description: hours.description,
      },
    }),
  });

  revalidatePath("/inventory");
  return {
    success: true,
    operatingHours: {
      id: hours.id,
      name: hours.name,
      dayFrom: hours.dayFrom,
      dayTo: hours.dayTo,
      fromHour: hours.fromHour,
      fromPeriod: hours.fromPeriod,
      toHour: hours.toHour,
      toPeriod: hours.toPeriod,
      schedule: hours.schedule,
      description: hours.description ?? "",
    },
  };
}

export async function createWarehouse(
  _prevState: WarehouseFormState | undefined,
  formData: FormData,
): Promise<WarehouseFormState> {
  const actor = await requirePermission("inventory.manage");

  const warehouseName = text(formData, "warehouseName");
  const warehouseCode = text(formData, "warehouseCode").toUpperCase();
  const companyName = text(formData, "companyName");
  const description = text(formData, "description");
  const address = text(formData, "address");
  const city = text(formData, "city");
  const province = text(formData, "province");
  const district = text(formData, "district");
  const postalCode = text(formData, "postalCode");
  const contactPerson = text(formData, "contactPerson");
  const contactNumber = text(formData, "contactNumber");
  const contactEmail = text(formData, "contactEmail");
  const status = text(formData, "status") || "Active";
  const storageCapacity = text(formData, "storageCapacity");
  const operatingHoursIdRaw = text(formData, "operatingHoursId");
  const remarks = text(formData, "remarks");

  if (!warehouseName) return { error: "Warehouse name is required." };
  if (!warehouseCode) return { error: "Warehouse code is required." };
  if (!companyName) return { error: "Related company is required." };
  if (!address) return { error: "Address is required." };
  if (!city) return { error: "City is required." };
  if (!province) return { error: "Province is required." };
  if (!district) return { error: "District is required." };
  if (!postalCode) return { error: "Postal code is required." };
  if (!contactPerson) return { error: "Contact person is required." };
  if (!contactNumber) return { error: "Contact number is required." };
  if (!contactEmail) return { error: "Email address is required." };
  if (status !== "Active" && status !== "Inactive") {
    return { error: "Status must be Active or Inactive." };
  }

  let operatingHoursId: number | null = null;
  if (operatingHoursIdRaw) {
    const parsed = Number(operatingHoursIdRaw);
    if (!Number.isInteger(parsed) || parsed <= 0) {
      return { error: "Select a valid operating hours schedule." };
    }
    const hours = await db.orm.public.OperatingHours.where({
      id: parsed,
    }).first();
    if (!hours) {
      return { error: "Selected operating hours were not found." };
    }
    operatingHoursId = hours.id;
  }

  const existing = await db.orm.public.Warehouse.where({
    warehouseCode,
  }).first();
  if (existing) {
    return { error: `Warehouse code ${warehouseCode} already exists.` };
  }

  const warehouse = await transaction(async (tx) => {
    const fields = {
      warehouseName,
      warehouseCode,
      companyName,
      description: description || null,
      address,
      city,
      province,
      district,
      postalCode,
      contactPerson,
      contactNumber,
      contactEmail,
      status,
      storageCapacity: storageCapacity || null,
      operatingHoursId,
      remarks: remarks || null,
    };
    const columns = Object.keys(fields);
    const [saved] = await rows(
      `INSERT INTO "Warehouse" (${columns.map((c) => `"${c}"`).join(",")}) VALUES (${columns.map((_, i) => `$${i + 1}`).join(",")}) RETURNING *`,
      Object.values(fields),
      tx,
    );
    await defaults(tx, saved.id);
    return saved;
  });

  await recordAudit({
    actor,
    action: "WAREHOUSE_CREATED",
    summary: `Created warehouse ${warehouse.warehouseCode}`,
    entityType: "Warehouse",
    entityId: warehouse.id,
    changes: buildAuditChanges({
      after: {
        code: warehouse.warehouseCode,
        name: warehouse.warehouseName,
        company: warehouse.companyName,
        city: warehouse.city,
        status: warehouse.status,
      },
    }),
  });

  revalidatePath("/inventory");
  return {
    success: true,
    warehouse: {
      id: warehouse.id,
      name: warehouse.warehouseName,
      code: warehouse.warehouseCode,
      status: warehouse.status,
    },
  };
}
