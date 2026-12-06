"use client";

import { WarehouseIcon } from "lucide-react";
import { useActionState, useEffect, useMemo, useState } from "react";

import { createWarehouse } from "@/app/actions/warehouse";
import { CreateOperatingHoursDialog } from "@/components/inventory/create-operating-hours-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { DialogClose, DialogFooter } from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import {
  CREATE_OPERATING_HOURS_VALUE,
  formatOperatingHoursLabel,
  NONE_OPERATING_HOURS_VALUE,
  type OperatingHoursOption,
  type WarehouseFormState,
  type WarehouseOption,
  WAREHOUSE_STATUS_ITEMS,
} from "@/lib/warehouse";

export function CreateWarehouseForm({
  operatingHours: initialOperatingHours,
  onSuccess,
}: {
  operatingHours: OperatingHoursOption[];
  onSuccess?: (warehouse: WarehouseOption) => void;
}) {
  const [state, formAction, pending] = useActionState(
    createWarehouse,
    undefined as WarehouseFormState | undefined,
  );
  const [status, setStatus] = useState("Active");
  const [hoursList, setHoursList] = useState(initialOperatingHours);
  const [operatingHoursId, setOperatingHoursId] = useState(
    NONE_OPERATING_HOURS_VALUE,
  );
  const [createHoursOpen, setCreateHoursOpen] = useState(false);

  useEffect(() => {
    setHoursList(initialOperatingHours);
  }, [initialOperatingHours]);

  useEffect(() => {
    if (state?.success && state.warehouse) {
      onSuccess?.(state.warehouse);
    }
  }, [state?.success, state?.warehouse, onSuccess]);

  const selectedHoursId =
    operatingHoursId === NONE_OPERATING_HOURS_VALUE ? "" : operatingHoursId;

  const hoursItems = useMemo(
    () => [
      { value: NONE_OPERATING_HOURS_VALUE, label: "None" },
      ...hoursList.map((hours) => ({
        value: String(hours.id),
        label: formatOperatingHoursLabel(hours),
      })),
      {
        value: CREATE_OPERATING_HOURS_VALUE,
        label: "+ Create new operating hours…",
      },
    ],
    [hoursList],
  );

  function onHoursChange(value: string | null) {
    if (value === null) return;
    if (value === CREATE_OPERATING_HOURS_VALUE) {
      setCreateHoursOpen(true);
      return;
    }
    setOperatingHoursId(value);
  }

  return (
    <>
      <form action={formAction} className="flex min-h-0 flex-1 flex-col">
        <input type="hidden" name="status" value={status} />
        <input type="hidden" name="operatingHoursId" value={selectedHoursId} />

        <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-4">
          <FieldSet>
            <FieldLegend>Warehouse info</FieldLegend>
            <FieldDescription>
              Identify the warehouse and related company.
            </FieldDescription>
            <FieldGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="wh-name">Warehouse name</FieldLabel>
                <Input
                  id="wh-name"
                  name="warehouseName"
                  required
                  placeholder="Main Warehouse"
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="wh-code">Code</FieldLabel>
                <Input
                  id="wh-code"
                  name="warehouseCode"
                  required
                  placeholder="WH-001"
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="wh-company">Related company</FieldLabel>
                <Input
                  id="wh-company"
                  name="companyName"
                  required
                  placeholder="Company name"
                />
              </Field>
              <Field className="sm:col-span-2">
                <FieldLabel htmlFor="wh-desc">Description</FieldLabel>
                <Textarea
                  id="wh-desc"
                  name="description"
                  placeholder="Optional description"
                />
              </Field>
            </FieldGroup>
          </FieldSet>

          <FieldSet>
            <FieldLegend>Location details</FieldLegend>
            <FieldGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field className="sm:col-span-2">
                <FieldLabel htmlFor="wh-address">Address</FieldLabel>
                <Input
                  id="wh-address"
                  name="address"
                  required
                  placeholder="Street address"
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="wh-city">City</FieldLabel>
                <Input id="wh-city" name="city" required placeholder="City" />
              </Field>
              <Field>
                <FieldLabel htmlFor="wh-province">Province</FieldLabel>
                <Input
                  id="wh-province"
                  name="province"
                  required
                  placeholder="Province"
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="wh-district">District</FieldLabel>
                <Input
                  id="wh-district"
                  name="district"
                  required
                  placeholder="District"
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="wh-postal">Postal code</FieldLabel>
                <Input
                  id="wh-postal"
                  name="postalCode"
                  required
                  placeholder="Postal code"
                />
              </Field>
            </FieldGroup>
          </FieldSet>

          <FieldSet>
            <FieldLegend>Contact info</FieldLegend>
            <FieldGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="wh-person">Contact person</FieldLabel>
                <Input
                  id="wh-person"
                  name="contactPerson"
                  required
                  placeholder="Full name"
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="wh-phone">Number</FieldLabel>
                <Input
                  id="wh-phone"
                  name="contactNumber"
                  required
                  placeholder="+94 ..."
                />
              </Field>
              <Field className="sm:col-span-2">
                <FieldLabel htmlFor="wh-email">Email address</FieldLabel>
                <Input
                  id="wh-email"
                  name="contactEmail"
                  type="email"
                  required
                  placeholder="warehouse@company.com"
                />
              </Field>
            </FieldGroup>
          </FieldSet>

          <FieldSet>
            <FieldLegend>Optional details</FieldLegend>
            <FieldGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel>Warehouse status</FieldLabel>
                <Select
                  items={[...WAREHOUSE_STATUS_ITEMS]}
                  value={status}
                  onValueChange={(value) =>
                    setStatus((value as string) || "Active")
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent alignItemWithTrigger={false}>
                    <SelectGroup>
                      {WAREHOUSE_STATUS_ITEMS.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel htmlFor="wh-capacity">Storage capacity</FieldLabel>
                <Input
                  id="wh-capacity"
                  name="storageCapacity"
                  placeholder="e.g. 500 pallets"
                />
              </Field>
              <Field className="sm:col-span-2">
                <FieldLabel>Operating hours</FieldLabel>
                <Select
                  items={hoursItems}
                  value={operatingHoursId}
                  onValueChange={(value) =>
                    onHoursChange(value as string | null)
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select schedule" />
                  </SelectTrigger>
                  <SelectContent alignItemWithTrigger={false}>
                    <SelectGroup>
                      <SelectItem value={NONE_OPERATING_HOURS_VALUE}>
                        None
                      </SelectItem>
                      {hoursList.map((hours) => (
                        <SelectItem key={hours.id} value={String(hours.id)}>
                          {formatOperatingHoursLabel(hours)}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                    <SelectSeparator />
                    <SelectGroup>
                      <SelectItem value={CREATE_OPERATING_HOURS_VALUE}>
                        + Create new operating hours…
                      </SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
              <Field className="sm:col-span-2">
                <FieldLabel htmlFor="wh-remarks">Remark</FieldLabel>
                <Textarea
                  id="wh-remarks"
                  name="remarks"
                  placeholder="Optional remarks"
                />
              </Field>
            </FieldGroup>
          </FieldSet>

          {state?.error ? (
            <Alert variant="destructive">
              <AlertTitle>Could not create warehouse</AlertTitle>
              <AlertDescription>{state.error}</AlertDescription>
            </Alert>
          ) : null}
        </div>

        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
          <Button type="submit" disabled={pending}>
            {pending ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <WarehouseIcon data-icon="inline-start" />
            )}
            {pending ? "Saving…" : "Create Warehouse"}
          </Button>
        </DialogFooter>
      </form>

      <CreateOperatingHoursDialog
        open={createHoursOpen}
        onOpenChange={setCreateHoursOpen}
        showTrigger={false}
        onCreated={(hours) => {
          setHoursList((list) => {
            if (list.some((item) => item.id === hours.id)) return list;
            return [...list, hours].sort((a, b) => a.name.localeCompare(b.name));
          });
          setOperatingHoursId(String(hours.id));
        }}
      />
    </>
  );
}
