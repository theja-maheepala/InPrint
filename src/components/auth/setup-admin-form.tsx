"use client";

import { useActionState } from "react";
import Link from "next/link";
import { CopyIcon } from "lucide-react";

import { setupAdmin } from "@/app/actions/auth";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import type { AuthFormState } from "@/lib/auth/definitions";

export function SetupAdminForm() {
  const [state, action, pending] = useActionState<
    AuthFormState | undefined,
    FormData
  >(setupAdmin, undefined);

  if (state?.temporaryPassword) {
    return (
      <div className="flex flex-col gap-6">
        <Alert>
          <AlertTitle>Admin created for {state.createdEmail}</AlertTitle>
          <AlertDescription>
            <div className="mt-2 flex flex-col gap-3">
              <p>Save this first-time password. You will need it to sign in.</p>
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
        <Button render={<Link href="/login" />} nativeButton={false}>
          Go to login
        </Button>
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-6">
      <FieldGroup>
        <Field data-invalid={Boolean(state?.errors?.email)}>
          <FieldLabel htmlFor="email">Admin email</FieldLabel>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="admin@company.com"
            required
            aria-invalid={Boolean(state?.errors?.email)}
          />
          {state?.errors?.email ? (
            <FieldError>{state.errors.email[0]}</FieldError>
          ) : null}
        </Field>

        <Field>
          <FieldLabel htmlFor="name">Name</FieldLabel>
          <Input
            id="name"
            name="name"
            type="text"
            autoComplete="name"
            placeholder="Optional"
          />
        </Field>
      </FieldGroup>

      {state?.message ? (
        <Alert variant="destructive">
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      ) : null}

      <Button type="submit" disabled={pending} className="w-full">
        {pending ? <Spinner data-icon="inline-start" /> : null}
        Create admin
      </Button>
    </form>
  );
}
