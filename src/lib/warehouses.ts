import type {
  OperatingHoursOption,
  WarehouseListItem,
  WarehouseOption,
} from "@/lib/warehouse";
import { formatOperatingHoursLabel } from "@/lib/warehouse";
import { db } from "@/prisma/db";

export async function loadOperatingHours(): Promise<OperatingHoursOption[]> {
  const rows = await db.orm.public.OperatingHours.select(
    "id",
    "name",
    "dayFrom",
    "dayTo",
    "fromHour",
    "fromPeriod",
    "toHour",
    "toPeriod",
    "schedule",
    "description",
  )
    .orderBy((h) => h.name.asc())
    .all();

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    dayFrom: row.dayFrom,
    dayTo: row.dayTo,
    fromHour: row.fromHour,
    fromPeriod: row.fromPeriod,
    toHour: row.toHour,
    toPeriod: row.toPeriod,
    schedule: row.schedule,
    description: row.description ?? "",
  }));
}

export async function loadWarehouses(): Promise<{
  warehouses: WarehouseListItem[];
  options: WarehouseOption[];
  operatingHours: OperatingHoursOption[];
}> {
  const [rows, operatingHours] = await Promise.all([
    db.orm.public.Warehouse.select(
      "id",
      "warehouseName",
      "warehouseCode",
      "companyName",
      "description",
      "address",
      "city",
      "province",
      "district",
      "postalCode",
      "contactPerson",
      "contactNumber",
      "contactEmail",
      "status",
      "storageCapacity",
      "operatingHoursId",
      "remarks",
    )
      .orderBy((w) => w.warehouseName.asc())
      .all(),
    loadOperatingHours(),
  ]);

  const hoursById = new Map(operatingHours.map((hours) => [hours.id, hours]));

  const warehouses: WarehouseListItem[] = rows.map((row) => {
    const hours = row.operatingHoursId
      ? hoursById.get(row.operatingHoursId)
      : undefined;
    return {
      id: row.id,
      name: row.warehouseName,
      code: row.warehouseCode,
      company: row.companyName,
      description: row.description ?? "",
      address: row.address,
      city: row.city,
      province: row.province,
      district: row.district,
      postalCode: row.postalCode,
      contactPerson: row.contactPerson,
      contactNumber: row.contactNumber,
      contactEmail: row.contactEmail,
      status: row.status,
      storageCapacity: row.storageCapacity ?? "",
      operatingHours: hours ? formatOperatingHoursLabel(hours) : "",
      remarks: row.remarks ?? "",
    };
  });

  const options: WarehouseOption[] = warehouses.map((row) => ({
    id: row.id,
    name: row.name,
    code: row.code,
    status: row.status,
  }));

  return { warehouses, options, operatingHours };
}
