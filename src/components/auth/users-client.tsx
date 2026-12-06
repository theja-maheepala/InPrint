"use client";

import { SearchIcon, UsersIcon } from "lucide-react";
import { useMemo, useState } from "react";

import { CreateUserDialog } from "@/components/auth/create-user-dialog";
import { EditUserDialog } from "@/components/auth/edit-user-dialog";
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
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { ManagedUser } from "@/lib/auth/definitions";
import type { RoleOption } from "@/lib/rbac-types";

function formatDate(value: Date | string) {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function UsersClient({
  users,
  roles,
}: {
  users: ManagedUser[];
  roles: RoleOption[];
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const roleFilters = useMemo(
    () => [
      { value: "all", label: "All" },
      ...roles.map((role) => ({ value: role.code, label: role.name })),
      { value: "pending", label: "Pending password" },
    ],
    [roles],
  );

  const roleNameByCode = useMemo(
    () => new Map(roles.map((role) => [role.code, role.name])),
    [roles],
  );

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((user) => {
      const matchesSearch = [user.email, user.name ?? ""].some((value) =>
        value.toLowerCase().includes(q),
      );
      const matchesFilter =
        filter === "all" ||
        (filter === "pending"
          ? user.mustChangePassword
          : user.role === filter);
      return matchesSearch && matchesFilter;
    });
  }, [filter, search, users]);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1>Users</h1>
          <p className="text-sm text-muted-foreground">
            Manage accounts, roles, and first-time passwords.
          </p>
        </div>
        <CreateUserDialog roles={roles} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Directory</CardTitle>
          <CardDescription>
            Browse users first, then create or edit from a dialog.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <InputGroup className="max-w-md">
              <InputGroupAddon>
                <SearchIcon />
              </InputGroupAddon>
              <InputGroupInput
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search email or name"
              />
            </InputGroup>
            <ToggleGroup
              value={[filter]}
              onValueChange={(value) => {
                if (value[0]) setFilter(value[0]);
              }}
              variant="outline"
              spacing={0}
            >
              {roleFilters.map((item) => (
                <ToggleGroupItem key={item.value} value={item.value}>
                  {item.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
        </CardContent>

        <Separator />

        <CardContent className="px-0">
          {users.length === 0 ? (
            <div className="p-6">
              <Empty>
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <UsersIcon />
                  </EmptyMedia>
                  <EmptyTitle>No users yet</EmptyTitle>
                  <EmptyDescription>
                    Create the first account to start managing access.
                  </EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <CreateUserDialog roles={roles} />
                </EmptyContent>
              </Empty>
            </div>
          ) : rows.length === 0 ? (
            <div className="p-6">
              <Empty>
                <EmptyHeader>
                  <EmptyTitle>No matching users</EmptyTitle>
                  <EmptyDescription>
                    Try a different search term or role filter.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell>
                      <div className="flex flex-col gap-0.5">
                        <span className="font-medium">{user.email}</span>
                        <span className="text-muted-foreground">
                          {user.name || "No name"}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">
                        {roleNameByCode.get(user.role) ?? user.role}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {user.mustChangePassword ? (
                        <Badge variant="outline">Pending password change</Badge>
                      ) : (
                        <Badge variant="secondary">Active</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDate(user.createdAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <EditUserDialog user={user} roles={roles} />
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
