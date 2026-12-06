"use client";

import { PlusIcon } from "lucide-react";

import { CreateMoForm } from "@/components/manufacturing/create-mo-form";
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
import type { MoProductOption } from "@/lib/manufacturing";

export function CreateMoDialog({
  finishedGoods,
  components,
  triggerLabel = "New Order",
  triggerVariant = "default",
}: {
  finishedGoods: MoProductOption[];
  components: MoProductOption[];
  triggerLabel?: string;
  triggerVariant?: "default" | "outline";
}) {
  return (
    <Dialog>
      <DialogTrigger render={<Button variant={triggerVariant} />}>
        <PlusIcon data-icon="inline-start" />
        {triggerLabel}
      </DialogTrigger>
      <DialogContent className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl">
        <DialogHeader className="shrink-0 p-4">
          <DialogTitle>Create Manufacturing Order</DialogTitle>
          <DialogDescription>
            Pick a finished good, add BOM components from inventory, and define
            routing operations with work centers and durations.
          </DialogDescription>
        </DialogHeader>
        <Separator />
        <CreateMoForm
          finishedGoods={finishedGoods}
          components={components}
        />
      </DialogContent>
    </Dialog>
  );
}
