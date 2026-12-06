"use client";

import { ClockIcon } from "lucide-react";
import { useActionState, useEffect, useState } from "react";

import { createOperatingHours } from "@/app/actions/warehouse";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { DialogClose, DialogFooter } from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import {
  PERIOD_ITEMS,
  WEEKDAY_ITEMS,
  type OperatingHoursFormState,
  type OperatingHoursOption,
} from "@/lib/warehouse";

export function CreateOperatingHoursForm({
  onSuccess,
}: {
  onSuccess?: (hours: OperatingHoursOption) => void;
}) {
  const [state, formAction, pending] = useActionState(
    createOperatingHours,
    undefined as OperatingHoursFormState | undefined,
  );
  const [dayFrom, setDayFrom] = useState("Monday");
  const [dayTo, setDayTo] = useState("Friday");
  const [fromPeriod, setFromPeriod] = useState("AM");
  const [toPeriod, setToPeriod] = useState("PM");

  useEffect(() => {
    if (state?.success && state.operatingHours) {
      onSuccess?.(state.operatingHours);
    }
  }, [state?.success, state?.operatingHours, onSuccess]);

  return (
    <form action={formAction} className="flex min-h-0 flex-1 flex-col">
      <input type="hidden" name="dayFrom" value={dayFrom} />
      <input type="hidden" name="dayTo" value={dayTo} />
      <input type="hidden" name="fromPeriod" value={fromPeriod} />
      <input type="hidden" name="toPeriod" value={toPeriod} />

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
        <FieldGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field className="sm:col-span-2">
            <FieldLabel htmlFor="oh-name">Name</FieldLabel>
            <Input
              id="oh-name"
              name="name"
              required
              placeholder="Weekday Standard"
            />
          </Field>

          <Field>
            <FieldLabel>Days · From</FieldLabel>
            <Select
              items={[...WEEKDAY_ITEMS]}
              value={dayFrom}
              onValueChange={(value) =>
                setDayFrom((value as string) || "Monday")
              }
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                <SelectGroup>
                  {WEEKDAY_ITEMS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>

          <Field>
            <FieldLabel>Days · To</FieldLabel>
            <Select
              items={[...WEEKDAY_ITEMS]}
              value={dayTo}
              onValueChange={(value) =>
                setDayTo((value as string) || "Friday")
              }
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                <SelectGroup>
                  {WEEKDAY_ITEMS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>

          <Field>
            <FieldLabel htmlFor="oh-from-hour">From time</FieldLabel>
            <div className="flex gap-2">
              <Input
                id="oh-from-hour"
                name="fromHour"
                type="number"
                min="1"
                max="12"
                required
                defaultValue="8"
                className="w-24"
              />
              <Select
                items={[...PERIOD_ITEMS]}
                value={fromPeriod}
                onValueChange={(value) =>
                  setFromPeriod((value as string) || "AM")
                }
              >
                <SelectTrigger className="w-24">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  <SelectGroup>
                    {PERIOD_ITEMS.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            <FieldDescription>Enter 1–12, then choose AM or PM.</FieldDescription>
          </Field>

          <Field>
            <FieldLabel htmlFor="oh-to-hour">To time</FieldLabel>
            <div className="flex gap-2">
              <Input
                id="oh-to-hour"
                name="toHour"
                type="number"
                min="1"
                max="12"
                required
                defaultValue="5"
                className="w-24"
              />
              <Select
                items={[...PERIOD_ITEMS]}
                value={toPeriod}
                onValueChange={(value) =>
                  setToPeriod((value as string) || "PM")
                }
              >
                <SelectTrigger className="w-24">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  <SelectGroup>
                    {PERIOD_ITEMS.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            <FieldDescription>Enter 1–12, then choose AM or PM.</FieldDescription>
          </Field>

          <Field className="sm:col-span-2">
            <FieldLabel htmlFor="oh-desc">Description</FieldLabel>
            <Textarea
              id="oh-desc"
              name="description"
              placeholder="Optional notes"
            />
          </Field>
        </FieldGroup>

        {state?.error ? (
          <Alert variant="destructive">
            <AlertTitle>Could not create operating hours</AlertTitle>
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
            <ClockIcon data-icon="inline-start" />
          )}
          {pending ? "Saving…" : "Create Operating Hours"}
        </Button>
      </DialogFooter>
    </form>
  );
}
