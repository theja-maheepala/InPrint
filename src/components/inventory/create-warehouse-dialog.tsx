"use client";

import { PlusIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { CreateWarehouseForm } from "@/components/inventory/create-warehouse-form";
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

export function CreateWarehouseDialog({
  operatingHours,
  triggerLabel = "New Warehouse",
  triggerVariant = "default",
  open: controlledOpen,
  onOpenChange,
  onCreated,
  showTrigger = true,
}: {
  operatingHours: OperatingHoursOption[];
  triggerLabel?: string;
  triggerVariant?: "default" | "outline";
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onCreated?: (warehouse: WarehouseOption) => void;
  showTrigger?: boolean;
}) {
  const router = useRouter();
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const open = controlledOpen ?? uncontrolledOpen;
  const setOpen = onOpenChange ?? setUncontrolledOpen;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {showTrigger ? (
        <DialogTrigger render={<Button variant={triggerVariant} />}>
          <PlusIcon data-icon="inline-start" />
          {triggerLabel}
        </DialogTrigger>
      ) : null}
      <DialogContent className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl">
        <DialogHeader className="shrink-0 p-4">
          <DialogTitle>Create Warehouse</DialogTitle>
          <DialogDescription>
            Capture warehouse identity, location, and contact details for
            inventory storage.
          </DialogDescription>
        </DialogHeader>
        <Separator />
        <CreateWarehouseForm
          operatingHours={operatingHours}
          onSuccess={(warehouse) => {
            onCreated?.(warehouse);
            router.refresh();
            setOpen(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
