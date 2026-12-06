export type OperatingHoursOption = {
  id: number;
  name: string;
  dayFrom: string;
  dayTo: string;
  fromHour: number;
  fromPeriod: string;
  toHour: number;
  toPeriod: string;
  schedule: string;
  description: string;
};

export type WarehouseListItem = {
  id: number;
  name: string;
  code: string;
  company: string;
  description: string;
  address: string;
  city: string;
  province: string;
  district: string;
  postalCode: string;
  contactPerson: string;
  contactNumber: string;
  contactEmail: string;
  status: string;
  storageCapacity: string;
  operatingHours: string;
  remarks: string;
};

export type WarehouseOption = {
  id: number;
  name: string;
  code: string;
  status: string;
};

export type WarehouseFormState = {
  error?: string;
  success?: boolean;
  warehouse?: WarehouseOption;
};

export type OperatingHoursFormState = {
  error?: string;
  success?: boolean;
  operatingHours?: OperatingHoursOption;
};

export const CREATE_WAREHOUSE_VALUE = "__create_warehouse__";
export const CREATE_OPERATING_HOURS_VALUE = "__create_operating_hours__";
export const NONE_OPERATING_HOURS_VALUE = "__none_operating_hours__";

export const WAREHOUSE_STATUS_ITEMS = [
  { value: "Active", label: "Active" },
  { value: "Inactive", label: "Inactive" },
] as const;

export const WEEKDAY_ITEMS = [
  { value: "Sunday", label: "Sunday" },
  { value: "Monday", label: "Monday" },
  { value: "Tuesday", label: "Tuesday" },
  { value: "Wednesday", label: "Wednesday" },
  { value: "Thursday", label: "Thursday" },
  { value: "Friday", label: "Friday" },
  { value: "Saturday", label: "Saturday" },
] as const;

export const PERIOD_ITEMS = [
  { value: "AM", label: "AM" },
  { value: "PM", label: "PM" },
] as const;

export function formatOperatingHoursSchedule(input: {
  dayFrom: string;
  dayTo: string;
  fromHour: number;
  fromPeriod: string;
  toHour: number;
  toPeriod: string;
}) {
  const days =
    input.dayFrom === input.dayTo
      ? input.dayFrom
      : `${input.dayFrom}–${input.dayTo}`;
  const time = `${input.fromHour}:00 ${input.fromPeriod} – ${input.toHour}:00 ${input.toPeriod}`;
  return `${days} · ${time}`;
}

export function formatOperatingHoursLabel(
  hours: Pick<OperatingHoursOption, "name" | "schedule">,
) {
  return `${hours.name} · ${hours.schedule}`;
}
