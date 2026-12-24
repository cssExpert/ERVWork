"use client";

import Link from "next/link";
import { useState, type FormEventHandler, type ReactNode } from "react";
import { Button } from "@ervwork/ui/components/button";
import { forgotPasswordSchema, loginSchema, registerSchema, resetPasswordSchema, tokenSchema, totpCodeSchema } from "@ervwork/validation";
import { FormError, TextField } from "@/components/fields";
import { PasswordField } from "./password-field";
import { useActionForm } from "@/components/use-action-form";
import { forgotPasswordAction, loginAction, registerAction, resetPasswordAction, secondFactorAction, verifyEmailAction } from "./actions";
import { fullNavigation } from "@/lib/full-navigation";

function AuthForm({ onSubmit, error, pending, submit, children }: { onSubmit: FormEventHandler; error?: string; pending: boolean; submit: string; children: ReactNode }) {
  return (
    <form onSubmit={onSubmit} noValidate method="post" className="space-y-5">
      <FormError message={error} />
      {children}
      <Button type="submit" size="lg" disabled={pending}>{submit}</Button>
    </form>
  );
}

export function LoginForm({ next }: { next: string }) {
  const f = useActionForm({ schema: loginSchema, defaultValues: { email: "", password: "" }, action: loginAction, onSuccess: () => fullNavigation(next) });
  return (
    <AuthForm onSubmit={f.submit} error={f.rootError} pending={f.pending} submit="Sign in">
      <TextField label="Email" type="email" autoComplete="username" error={f.errors.email} {...f.register("email")} />
      <div className="relative">
        <PasswordField label="Password" autoComplete="current-password" error={f.errors.password} {...f.register("password")} />
        {/* After the field, so Tab goes from the email straight to the password. */}
        <Link href="/forgot-password" className="absolute top-0 right-0 text-[13px] text-link hover:underline">Forgotten your password?</Link>
      </div>
    </AuthForm>
  );
}

export function RegisterForm({ email, invite }: { email?: string; invite?: string }) {
  const [sentTo, setSentTo] = useState<string>();
  const f = useActionForm({
    schema: registerSchema,
    defaultValues: { name: "", email: email ?? "", password: "", invite },
    action: registerAction,
    onSuccess: ({ verified }, input) => (verified ? fullNavigation(`/invite/${invite}`) : setSentTo(input.email)),
  });
  if (sentTo) return <Sent>We sent a message to <strong>{sentTo}</strong>. Open the link in it to finish.</Sent>;
  return (
    <AuthForm onSubmit={f.submit} error={f.rootError} pending={f.pending} submit="Create account">
      <TextField label="Your name" autoComplete="name" error={f.errors.name} {...f.register("name")} />
      <TextField label="Work email" type="email" autoComplete="username" readOnly={Boolean(email)} error={f.errors.email} {...f.register("email")} />
      <PasswordField label="Password" autoComplete="new-password" hint="At least 12 characters. A short sentence works well." error={f.errors.password} {...f.register("password")} />
    </AuthForm>
  );
}

function Sent({ children }: { children: ReactNode }) {
  return <div role="status" className="space-y-3"><p>{children}</p><p className="text-muted-foreground">Nothing there after a few minutes? Check your spam folder.</p></div>;
}

export function VerifyEmailForm({ token }: { token: string }) {
  const f = useActionForm({ schema: tokenSchema.extend({ password: loginSchema.shape.password }), defaultValues: { token, password: "" }, action: verifyEmailAction, onSuccess: () => fullNavigation("/") });
  return (
    <AuthForm onSubmit={f.submit} error={f.rootError} pending={f.pending} submit="Confirm and sign in">
      <PasswordField label="Password" autoComplete="current-password" error={f.errors.password} {...f.register("password")}
        hint={<>If you do not know it, <Link href="/forgot-password" className="text-link underline underline-offset-4">choose a new one</Link>.</>} />
    </AuthForm>
  );
}

export function ForgotPasswordForm() {
  const [sentTo, setSentTo] = useState<string>();
  const f = useActionForm({ schema: forgotPasswordSchema, defaultValues: { email: "" }, action: forgotPasswordAction, onSuccess: (_, input) => setSentTo(input.email) });
  if (sentTo) return <Sent>If <strong>{sentTo}</strong> has an account, a reset link is on its way.</Sent>;
  return (
    <AuthForm onSubmit={f.submit} error={f.rootError} pending={f.pending} submit="Send reset link">
      <TextField label="Email" type="email" autoComplete="username" error={f.errors.email} {...f.register("email")} />
    </AuthForm>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const f = useActionForm({ schema: resetPasswordSchema, defaultValues: { token, password: "" }, action: resetPasswordAction, onSuccess: () => fullNavigation("/login?notice=reset") });
  return (
    <AuthForm onSubmit={f.submit} error={f.rootError} pending={f.pending} submit="Save new password">
      <PasswordField label="New password" autoComplete="new-password" hint="At least 12 characters." error={f.errors.password} {...f.register("password")} />
    </AuthForm>
  );
}

export function SecondFactorForm({ next }: { next: string }) {
  const f = useActionForm({ schema: totpCodeSchema, defaultValues: { code: "" }, action: secondFactorAction, onSuccess: () => fullNavigation(next) });
  return (
    <AuthForm onSubmit={f.submit} error={f.rootError} pending={f.pending} submit="Continue">
      <TextField label="Code" autoComplete="one-time-code" autoFocus error={f.errors.code} {...f.register("code")} hint="Six digits from your authenticator app, or a recovery code." className="max-w-48 tracking-widest" />
    </AuthForm>
  );
}
