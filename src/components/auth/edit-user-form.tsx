"use client";

import { CopyIcon, SaveIcon } from "lucide-react";
import { useActionState, useEffect, useState } from "react";

import { updateUser } from "@/app/actions/auth";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { DialogClose, DialogFooter } from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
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
import type { AuthFormState, ManagedUser } from "@/lib/auth/definitions";
import type { RoleOption } from "@/lib/rbac-types";

export function EditUserForm({
  user,
  roles,
  onSuccess,
}: {
  user: ManagedUser;
  roles: RoleOption[];
  onSuccess?: () => void;
}) {
  const [state, action, pending] = useActionState<
    AuthFormState | undefined,
    FormData
  >(updateUser, undefined);
  const [role, setRole] = useState(user.role);
  const roleItems = roles.map((item) => ({
    value: item.code,
    label: item.name,
  }));

  useEffect(() => {
    if (state?.success && !state.temporaryPassword) onSuccess?.();
  }, [state?.success, state?.temporaryPassword, onSuccess]);

  return (
    <form action={action} className="flex min-h-0 flex-1 flex-col">
      <input type="hidden" name="userId" value={user.id} />
      <input type="hidden" name="role" value={role} />
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="edit-email">Email</FieldLabel>
            <Input id="edit-email" value={user.email} readOnly />
            <FieldDescription>Email cannot be changed.</FieldDescription>
          </Field>

          <Field>
            <FieldLabel htmlFor="edit-name">Name</FieldLabel>
            <Input
              id="edit-name"
              name="name"
              type="text"
              defaultValue={user.name ?? ""}
              placeholder="Optional"
            />
          </Field>

          <Field data-invalid={Boolean(state?.errors?.role)}>
            <FieldLabel>Role</FieldLabel>
            <Select
              items={roleItems}
              value={role}
              onValueChange={(value) => setRole((value as string) || role)}
            >
              <SelectTrigger
                className="w-full"
                aria-invalid={Boolean(state?.errors?.role)}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                <SelectGroup>
                  {roleItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            {state?.errors?.role ? (
              <FieldError>{state.errors.role[0]}</FieldError>
            ) : null}
          </Field>

          <Field orientation="horizontal">
            <input
              id="reset-password"
              name="resetPassword"
              type="checkbox"
              className="size-4 accent-primary"
            />
            <div className="flex flex-col gap-1">
              <FieldLabel htmlFor="reset-password">
                Reset password
              </FieldLabel>
              <FieldDescription>
                Generate a new temporary password and require change on next
                login.
              </FieldDescription>
            </div>
          </Field>
        </FieldGroup>

        {state?.temporaryPassword ? (
          <Alert>
            <AlertTitle>New password for {state.createdEmail}</AlertTitle>
            <AlertDescription>
              <div className="mt-2 flex flex-col gap-3">
                <p>Share this password once. It will not be shown again.</p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 rounded-md bg-muted px-3 py-2 font-mono text-sm">
                    {state.temporaryPassword}
                  </code>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() =>
                      navigator.clipboard.writeText(state.temporaryPassword!)
                    }
                    aria-label="Copy password"
                  >
                    <CopyIcon />
                  </Button>
                </div>
              </div>
            </AlertDescription>
          </Alert>
        ) : state?.message && !state.success ? (
          <Alert variant="destructive">
            <AlertDescription>{state.message}</AlertDescription>
          </Alert>
        ) : null}
      </div>

      <DialogFooter>
        {state?.temporaryPassword ? (
          <DialogClose render={<Button />}>Done</DialogClose>
        ) : (
          <>
            <DialogClose render={<Button variant="outline" />}>
              Cancel
            </DialogClose>
            <Button type="submit" disabled={pending}>
              {pending ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <SaveIcon data-icon="inline-start" />
              )}
              {pending ? "Saving…" : "Save changes"}
            </Button>
          </>
        )}
      </DialogFooter>
    </form>
  );
}
