"use client";

import { PlusIcon } from "lucide-react";
import { useState } from "react";

import { CreateUserForm } from "@/components/auth/create-user-form";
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
import type { RoleOption } from "@/lib/rbac-types";

export function CreateUserDialog({ roles }: { roles: RoleOption[] }) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <PlusIcon data-icon="inline-start" />
        New User
      </DialogTrigger>
      <DialogContent className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg">
        <DialogHeader className="shrink-0 p-4">
          <DialogTitle>Create user</DialogTitle>
          <DialogDescription>
            Password is auto-generated. Share it once, then the user confirms or
            changes it on first login.
          </DialogDescription>
        </DialogHeader>
        <Separator />
        <CreateUserForm key={open ? "open" : "closed"} roles={roles} />
      </DialogContent>
    </Dialog>
  );
}
