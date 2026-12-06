"use client";

import { SaveIcon, ShieldPlusIcon } from "lucide-react";
import { useActionState, useEffect, useMemo, useState } from "react";

import { createRole, updateRole, type RoleFormState } from "@/app/actions/roles";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DialogClose, DialogFooter } from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { slugifyRoleCode } from "@/lib/rbac";
import type { ManagedPermission, ManagedRole } from "@/lib/rbac-types";

export function RoleForm({
  permissions,
  role,
  onSuccess,
}: {
  permissions: ManagedPermission[];
  role?: ManagedRole;
  onSuccess?: () => void;
}) {
  const action = role ? updateRole : createRole;
  const [state, formAction, pending] = useActionState<
    RoleFormState | undefined,
    FormData
  >(action, undefined);
  const [name, setName] = useState(role?.name ?? "");
  const [code, setCode] = useState(role?.code ?? "");
  const [selected, setSelected] = useState<string[]>(
    role?.permissionCodes ?? [],
  );

  useEffect(() => {
    if (state?.success) onSuccess?.();
  }, [onSuccess, state?.success]);

  const grouped = useMemo(() => {
    const map = new Map<string, ManagedPermission[]>();
    for (const permission of permissions) {
      const list = map.get(permission.module) ?? [];
      list.push(permission);
      map.set(permission.module, list);
    }
    return [...map.entries()];
  }, [permissions]);

  function togglePermission(codeValue: string, checked: boolean) {
    setSelected((current) => {
      if (checked) {
        return current.includes(codeValue)
          ? current
          : [...current, codeValue];
      }
      return current.filter((item) => item !== codeValue);
    });
  }

  return (
    <form action={formAction} className="flex min-h-0 flex-1 flex-col">
      {role ? <input type="hidden" name="roleId" value={role.id} /> : null}
      {selected.map((permissionCode) => (
        <input
          key={permissionCode}
          type="hidden"
          name="permissionCodes"
          value={permissionCode}
        />
      ))}

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
        <FieldGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field className="sm:col-span-2">
            <FieldLabel htmlFor="role-name">Role name</FieldLabel>
            <Input
              id="role-name"
              name="name"
              value={name}
              onChange={(event) => {
                const nextName = event.target.value;
                setName(nextName);
                if (!role) setCode(slugifyRoleCode(nextName));
              }}
              required
              placeholder="Warehouse Operator"
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="role-code">Role code</FieldLabel>
            <Input
              id="role-code"
              name="code"
              value={code}
              onChange={(event) => setCode(slugifyRoleCode(event.target.value))}
              required
              disabled={Boolean(role)}
              placeholder="warehouse-operator"
            />
            <FieldDescription>
              {role
                ? "System and existing codes cannot be renamed."
                : "Used when assigning this role to users."}
            </FieldDescription>
          </Field>
          <Field className="sm:col-span-2">
            <FieldLabel htmlFor="role-description">Description</FieldLabel>
            <Textarea
              id="role-description"
              name="description"
              defaultValue={role?.description ?? ""}
              placeholder="What this role can do"
            />
          </Field>
        </FieldGroup>

        <div className="flex flex-col gap-3">
          <div>
            <p className="text-sm font-medium">Permissions</p>
            <p className="text-xs text-muted-foreground">
              Choose the actions this role is allowed to perform.
            </p>
          </div>
          {grouped.map(([module, modulePermissions]) => (
            <div
              key={module}
              className="rounded-lg border border-border p-3"
            >
              <p className="mb-3 text-sm font-medium">{module}</p>
              <div className="flex flex-col gap-3">
                {modulePermissions.map((permission) => {
                  const checked = selected.includes(permission.code);
                  return (
                    <label
                      key={permission.code}
                      className="flex items-start gap-3"
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(value) =>
                          togglePermission(permission.code, value === true)
                        }
                      />
                      <span className="flex flex-col gap-0.5">
                        <span className="text-sm font-medium">
                          {permission.name}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {permission.description}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {state?.error ? (
          <Alert variant="destructive">
            <AlertTitle>Could not save role</AlertTitle>
            <AlertDescription>{state.error}</AlertDescription>
          </Alert>
        ) : null}
      </div>

      <DialogFooter>
        <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
        <Button type="submit" disabled={pending || selected.length === 0}>
          {pending ? (
            <Spinner data-icon="inline-start" />
          ) : role ? (
            <SaveIcon data-icon="inline-start" />
          ) : (
            <ShieldPlusIcon data-icon="inline-start" />
          )}
          {pending ? "Saving…" : role ? "Save role" : "Create role"}
        </Button>
      </DialogFooter>
    </form>
  );
}
