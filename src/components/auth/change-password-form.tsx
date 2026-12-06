"use client";

import { useActionState } from "react";

import { changePassword } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import type { AuthFormState } from "@/lib/auth/definitions";

export function ChangePasswordForm() {
  const [state, action, pending] = useActionState<
    AuthFormState | undefined,
    FormData
  >(changePassword, undefined);

  return (
    <div className="flex flex-col gap-6">
      <form action={action} className="flex flex-col gap-6">
        <input type="hidden" name="intent" value="change" />
        <FieldGroup>
          <Field data-invalid={Boolean(state?.errors?.newPassword)}>
            <FieldLabel htmlFor="newPassword">New password</FieldLabel>
            <Input
              id="newPassword"
              name="newPassword"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              aria-invalid={Boolean(state?.errors?.newPassword)}
            />
            <FieldDescription>At least 8 characters.</FieldDescription>
            {state?.errors?.newPassword ? (
              <FieldError>{state.errors.newPassword[0]}</FieldError>
            ) : null}
          </Field>

          <Field data-invalid={Boolean(state?.errors?.confirmPassword)}>
            <FieldLabel htmlFor="confirmPassword">Confirm password</FieldLabel>
            <Input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              aria-invalid={Boolean(state?.errors?.confirmPassword)}
            />
            {state?.errors?.confirmPassword ? (
              <FieldError>{state.errors.confirmPassword[0]}</FieldError>
            ) : null}
          </Field>
        </FieldGroup>

        <Button type="submit" disabled={pending} className="w-full">
          {pending ? <Spinner data-icon="inline-start" /> : null}
          Save new password
        </Button>
      </form>

      <form action={action}>
        <input type="hidden" name="intent" value="keep" />
        <Button
          type="submit"
          variant="outline"
          disabled={pending}
          className="w-full"
        >
          Keep current password
        </Button>
      </form>
    </div>
  );
}
