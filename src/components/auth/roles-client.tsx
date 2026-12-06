"use client";

import { ShieldIcon } from "lucide-react";

import {
  CreateRoleDialog,
  DeleteRoleButton,
  EditRoleDialog,
} from "@/components/auth/role-dialogs";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { ManagedPermission, ManagedRole } from "@/lib/rbac-types";

export function RolesClient({
  roles,
  permissions,
}: {
  roles: ManagedRole[];
  permissions: ManagedPermission[];
}) {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1>Roles & permissions</h1>
          <p className="text-sm text-muted-foreground">
            Create roles and control what each role can view or manage.
          </p>
        </div>
        <CreateRoleDialog permissions={permissions} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Roles</CardTitle>
          <CardDescription>
            System roles are protected. Custom roles can be edited or removed.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {roles.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <ShieldIcon />
                </EmptyMedia>
                <EmptyTitle>No roles yet</EmptyTitle>
                <EmptyDescription>
                  Create a role and assign permissions to get started.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Role</TableHead>
                  <TableHead>Permissions</TableHead>
                  <TableHead>Users</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {roles.map((role) => (
                  <TableRow key={role.id}>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{role.name}</span>
                          {role.isSystem ? (
                            <Badge variant="secondary">System</Badge>
                          ) : null}
                        </div>
                        <span className="font-mono text-xs text-muted-foreground">
                          {role.code}
                        </span>
                        {role.description ? (
                          <span className="text-xs text-muted-foreground">
                            {role.description}
                          </span>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {role.permissionCodes.length === 0 ? (
                          <span className="text-muted-foreground">None</span>
                        ) : (
                          role.permissionCodes.map((code) => (
                            <Badge key={code} variant="outline">
                              {code}
                            </Badge>
                          ))
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {role.userCount}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-2">
                        <EditRoleDialog
                          role={role}
                          permissions={permissions}
                        />
                        <DeleteRoleButton role={role} />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
