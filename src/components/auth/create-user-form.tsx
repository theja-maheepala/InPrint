"use client";

import { CopyIcon, UserPlusIcon } from "lucide-react";
import { useActionState, useState } from "react";

import { createUser } from "@/app/actions/auth";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { DialogClose, DialogFooter } from "@/components/ui/dialog";
import {
  Field,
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
import type { AuthFormState } from "@/lib/auth/definitions";
import type { RoleOption } from "@/lib/rbac-types";

export function CreateUserForm({ roles }: { roles: RoleOption[] }) {
  const [state, action, pending] = useActionState<
    AuthFormState | undefined,
    FormData
  >(createUser, undefined);
  const defaultRole =
    roles.find((role) => role.code === "user")?.code ?? roles[0]?.code ?? "user";
  const [role, setRole] = useState(defaultRole);
  const roleItems = roles.map((item) => ({
    value: item.code,
    label: item.name,
  }));

  return (
    <form action={action} className="flex min-h-0 flex-1 flex-col">
      <input type="hidden" name="role" value={role} />
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
        <FieldGroup>
          <Field data-invalid={Boolean(state?.errors?.email)}>
            <FieldLabel htmlFor="create-email">Email</FieldLabel>
            <Input
              id="create-email"
              name="email"
              type="email"
              autoComplete="off"
              placeholder="user@company.com"
              required
              aria-invalid={Boolean(state?.errors?.email)}
            />
            {state?.errors?.email ? (
              <FieldError>{state.errors.email[0]}</FieldError>
            ) : null}
          </Field>

          <Field>
            <FieldLabel htmlFor="create-name">Name</FieldLabel>
            <Input
              id="create-name"
              name="name"
              type="text"
              autoComplete="off"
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
        </FieldGroup>

        {state?.temporaryPassword ? (
          <Alert>
            <AlertTitle>First-time password for {state.createdEmail}</AlertTitle>
            <AlertDescription>
              <div className="mt-2 flex flex-col gap-3">
                <p>Share this password once. It will not be shown again.</p>
                <div className="flex items-center gap-2">
                  <code className="rounded-md bg-muted px-2 py-1 text-sm">
                    {state.temporaryPassword}
                  </code>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      navigator.clipboard.writeText(
                        state.temporaryPassword ?? "",
                      )
                    }
                  >
                    <CopyIcon data-icon="inline-start" />
                    Copy
                  </Button>
                </div>
              </div>
            </AlertDescription>
          </Alert>
        ) : null}

        {state?.message && !state.temporaryPassword ? (
          <Alert variant={state.success ? "default" : "destructive"}>
            <AlertDescription>{state.message}</AlertDescription>
          </Alert>
        ) : null}
      </div>

      <DialogFooter>
        <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
        <Button type="submit" disabled={pending || roleItems.length === 0}>
          {pending ? (
            <Spinner data-icon="inline-start" />
          ) : (
            <UserPlusIcon data-icon="inline-start" />
          )}
          {pending ? "Creating…" : "Create user"}
        </Button>
      </DialogFooter>
    </form>
  );
}
