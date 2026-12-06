"use client";

import { ClockIcon, SearchIcon } from "lucide-react";
import { useMemo, useState } from "react";

import { CreateOperatingHoursDialog } from "@/components/inventory/create-operating-hours-dialog";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { OperatingHoursOption } from "@/lib/warehouse";

export function OperatingHoursList({
  operatingHours,
}: {
  operatingHours: OperatingHoursOption[];
}) {
  const [search, setSearch] = useState("");

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return operatingHours;
    return operatingHours.filter((hours) =>
      [
        hours.name,
        hours.schedule,
        hours.dayFrom,
        hours.dayTo,
        hours.description,
      ].some((value) => value.toLowerCase().includes(q)),
    );
  }, [operatingHours, search]);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <CardTitle>Operating hours</CardTitle>
            <CardDescription>
              Reusable day and time schedules for warehouses.
            </CardDescription>
          </div>
          <CreateOperatingHoursDialog />
        </div>
      </CardHeader>

      <CardContent>
        <InputGroup className="max-w-md">
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, days, or time"
          />
        </InputGroup>
      </CardContent>

      <Separator />

      <CardContent className="px-0">
        {operatingHours.length === 0 ? (
          <div className="p-6">
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <ClockIcon />
                </EmptyMedia>
                <EmptyTitle>No operating hours yet</EmptyTitle>
                <EmptyDescription>
                  Create a schedule with days and From–To times.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <CreateOperatingHoursDialog />
              </EmptyContent>
            </Empty>
          </div>
        ) : rows.length === 0 ? (
          <div className="p-6">
            <Empty>
              <EmptyHeader>
                <EmptyTitle>No matching schedules</EmptyTitle>
                <EmptyDescription>
                  Try a different search term.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Days</TableHead>
                <TableHead>Time</TableHead>
                <TableHead>Description</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((hours) => (
                <TableRow key={hours.id}>
                  <TableCell className="font-medium">{hours.name}</TableCell>
                  <TableCell>
                    {hours.dayFrom === hours.dayTo
                      ? hours.dayFrom
                      : `${hours.dayFrom}–${hours.dayTo}`}
                  </TableCell>
                  <TableCell>
                    {hours.fromHour}:00 {hours.fromPeriod} – {hours.toHour}:00{" "}
                    {hours.toPeriod}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {hours.description || "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
