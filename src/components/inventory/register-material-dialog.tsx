"use client";

import { PlusIcon } from "lucide-react";
import { useState } from "react";

import { RegisterMaterialForm } from "@/components/inventory/register-material-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import type { OperatingHoursOption, WarehouseOption } from "@/lib/warehouse";

export function RegisterMaterialDialog({
  warehouses,
  operatingHours,
  triggerLabel = "New Material",
}: {
  warehouses: WarehouseOption[];
  operatingHours: OperatingHoursOption[];
  triggerLabel?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <PlusIcon data-icon="inline-start" />
        {triggerLabel}
      </DialogTrigger>
      <DialogContent className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
        <DialogHeader className="shrink-0 p-4">
          <DialogTitle>Register Material</DialogTitle>
          <DialogDescription>
            Add a product to inventory with a registered warehouse location and
            opening balance.
          </DialogDescription>
        </DialogHeader>
        <Separator />
        <RegisterMaterialForm
          warehouses={warehouses}
          operatingHours={operatingHours}
          onSuccess={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
