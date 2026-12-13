"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";

export function FormDialog({
  title,
  description = "Complete the form and save your changes.",
  triggerLabel,
  open,
  onOpenChange,
  busy = false,
  error,
  children,
}: {
  title: string;
  description?: string;
  triggerLabel?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  busy?: boolean;
  error?: string;
  children: ReactNode;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const changeOpen = (next: boolean) => {
    if (busy) return;
    setInternalOpen(next);
    onOpenChange?.(next);
  };
  return (
    <Dialog open={open ?? internalOpen} onOpenChange={changeOpen}>
      {triggerLabel && (
        <DialogTrigger render={<Button variant="outline" disabled={busy} />}>
          {triggerLabel}
        </DialogTrigger>
      )}
      <DialogContent
        className="flex w-[calc(100%-2rem)] max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl"
        showCloseButton={!busy}
      >
        <DialogHeader className="shrink-0 p-4 pr-12">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <Separator />
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
          {error && (
            <Alert variant="destructive" className="mb-4">
              <AlertDescription role="alert">{error}</AlertDescription>
            </Alert>
          )}
          <fieldset disabled={busy} aria-busy={busy} className="min-w-0">
            {children}
          </fieldset>
        </div>
        <DialogFooter className="m-0 shrink-0">
          <DialogClose render={<Button variant="outline" disabled={busy} />}>
            Cancel
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
