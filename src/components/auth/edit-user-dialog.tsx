"use client";

import { PencilIcon } from "lucide-react";
import { useState } from "react";

import { EditUserForm } from "@/components/auth/edit-user-form";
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
import type { ManagedUser } from "@/lib/auth/definitions";
import type { RoleOption } from "@/lib/rbac-types";

export function EditUserDialog({
  user,
  roles,
}: {
  user: ManagedUser;
  roles: RoleOption[];
}) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="ghost" size="icon-sm" />}>
        <PencilIcon />
        <span className="sr-only">Edit {user.email}</span>
      </DialogTrigger>
      <DialogContent className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg">
        <DialogHeader className="shrink-0 p-4">
          <DialogTitle>Edit user</DialogTitle>
          <DialogDescription>
            Update profile details or reset the first-time password.
          </DialogDescription>
        </DialogHeader>
        <Separator />
        <EditUserForm
          key={`${user.id}-${open ? "open" : "closed"}`}
          user={user}
          roles={roles}
          onSuccess={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
