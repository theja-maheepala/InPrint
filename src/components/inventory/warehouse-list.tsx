"use client";

import { SearchIcon, WarehouseIcon } from "lucide-react";
import { useMemo, useState } from "react";

import { CreateWarehouseDialog } from "@/components/inventory/create-warehouse-dialog";
import { Badge } from "@/components/ui/badge";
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
import type {
  OperatingHoursOption,
  WarehouseListItem,
} from "@/lib/warehouse";

export function WarehouseList({
  warehouses,
  operatingHours,
}: {
  warehouses: WarehouseListItem[];
  operatingHours: OperatingHoursOption[];
}) {
  const [search, setSearch] = useState("");

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return warehouses;
    return warehouses.filter((warehouse) =>
      [
        warehouse.name,
        warehouse.code,
        warehouse.company,
        warehouse.city,
        warehouse.contactPerson,
        warehouse.contactEmail,
      ].some((value) => value.toLowerCase().includes(q)),
    );
  }, [search, warehouses]);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <CardTitle>Warehouses</CardTitle>
            <CardDescription>
              Manage storage locations used when registering inventory.
            </CardDescription>
          </div>
          <CreateWarehouseDialog operatingHours={operatingHours} />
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
            placeholder="Search warehouse, code, or city"
          />
        </InputGroup>
      </CardContent>

      <Separator />

      <CardContent className="px-0">
        {warehouses.length === 0 ? (
          <div className="p-6">
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <WarehouseIcon />
                </EmptyMedia>
                <EmptyTitle>No warehouses yet</EmptyTitle>
                <EmptyDescription>
                  Create a warehouse before assigning storage when registering
                  materials.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <CreateWarehouseDialog operatingHours={operatingHours} />
              </EmptyContent>
            </Empty>
          </div>
        ) : rows.length === 0 ? (
          <div className="p-6">
            <Empty>
              <EmptyHeader>
                <EmptyTitle>No matching warehouses</EmptyTitle>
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
                <TableHead>Warehouse</TableHead>
                <TableHead>Company</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Hours</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((warehouse) => (
                <TableRow key={warehouse.id}>
                  <TableCell>
                    <div className="flex flex-col gap-0.5">
                      <span className="font-medium">{warehouse.name}</span>
                      <span className="text-muted-foreground">
                        {warehouse.code}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>{warehouse.company || "—"}</TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-0.5">
                      <span>
                        {warehouse.city}
                        {warehouse.district ? `, ${warehouse.district}` : ""}
                      </span>
                      <span className="text-muted-foreground">
                        {warehouse.province}
                        {warehouse.postalCode
                          ? ` · ${warehouse.postalCode}`
                          : ""}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {warehouse.operatingHours || "—"}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-0.5">
                      <span>{warehouse.contactPerson || "—"}</span>
                      <span className="text-muted-foreground">
                        {warehouse.contactNumber || warehouse.contactEmail || "—"}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        warehouse.status === "Active" ? "secondary" : "outline"
                      }
                    >
                      {warehouse.status}
                    </Badge>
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
