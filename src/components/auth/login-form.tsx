"use client";

import { useActionState } from "react";
import Link from "next/link";

import { login } from "@/app/actions/auth";
import { Alert, AlertDescription } from "@/components/ui/alert";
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

export function LoginForm({ showSetupLink }: { showSetupLink: boolean }) {
  const [state, action, pending] = useActionState<
    AuthFormState | undefined,
    FormData
  >(login, undefined);

  return (
    <form action={action} className="flex flex-col gap-6">
      <FieldGroup>
        <Field data-invalid={Boolean(state?.errors?.email)}>
          <FieldLabel htmlFor="email">Email</FieldLabel>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            required
            aria-invalid={Boolean(state?.errors?.email)}
          />
          {state?.errors?.email ? (
            <FieldError>{state.errors.email[0]}</FieldError>
          ) : null}
        </Field>

        <Field data-invalid={Boolean(state?.errors?.password)}>
          <FieldLabel htmlFor="password">Password</FieldLabel>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            aria-invalid={Boolean(state?.errors?.password)}
          />
          {state?.errors?.password ? (
            <FieldError>{state.errors.password[0]}</FieldError>
          ) : null}
        </Field>
      </FieldGroup>

      {state?.message ? (
        <Alert variant="destructive">
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      ) : null}

      <Button type="submit" disabled={pending} className="w-full">
        {pending ? <Spinner data-icon="inline-start" /> : null}
        Sign in
      </Button>

      {showSetupLink ? (
        <p className="text-center text-sm text-muted-foreground">
          No users yet?{" "}
          <Link href="/setup" className="text-foreground underline-offset-4 hover:underline">
            Create the first admin
          </Link>
        </p>
      ) : null}
    </form>
  );
}
