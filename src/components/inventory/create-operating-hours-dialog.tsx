"use client";

import { PlusIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { CreateOperatingHoursForm } from "@/components/inventory/create-operating-hours-form";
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
import type { OperatingHoursOption } from "@/lib/warehouse";

export function CreateOperatingHoursDialog({
  triggerLabel = "New Operating Hours",
  triggerVariant = "default",
  open: controlledOpen,
  onOpenChange,
  onCreated,
  showTrigger = true,
}: {
  triggerLabel?: string;
  triggerVariant?: "default" | "outline";
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onCreated?: (hours: OperatingHoursOption) => void;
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
      <DialogContent className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg">
        <DialogHeader className="shrink-0 p-4">
          <DialogTitle>Create Operating Hours</DialogTitle>
          <DialogDescription>
            Set the day range and From–To times (with AM/PM) for warehouses.
          </DialogDescription>
        </DialogHeader>
        <Separator />
        <CreateOperatingHoursForm
          onSuccess={(hours) => {
            onCreated?.(hours);
            router.refresh();
            setOpen(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
