"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { loginSchema } from "@/lib/validations/auth";
import { PasswordField, TextField } from "@/components/auth/auth-fields";

interface LoginFormProps {
  redirectTo?: string;
}

type FieldErrors = Partial<Record<"email" | "password", string>>;

function getSafeRedirectPath(rawPath?: string): string {
  if (!rawPath || !rawPath.startsWith("/") || rawPath.startsWith("//")) {
    return "/dashboard";
  }
  return rawPath;
}

export function LoginForm({ redirectTo }: LoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function validateSingle(field: "email" | "password", value: string): string | undefined {
    const result = loginSchema.shape[field].safeParse(value);
    return result.success ? undefined : result.error.issues[0]?.message;
  }

  function handleBlur(field: "email" | "password", value: string): void {
    if (!touched[field] && value.length === 0) {
      return;
    }
    const issue = validateSingle(field, value);
    setFieldErrors((prev) => ({ ...prev, [field]: issue }));
  }

  function handleFieldChange(field: "email" | "password", value: string): void {
    setTouched((prev) => ({ ...prev, [field]: true }));
    if (field === "email") setEmail(value);
    else setPassword(value);

    // Clear an active error as soon as the user enters a valid value.
    if (fieldErrors[field]) {
      const issue = validateSingle(field, value);
      if (!issue) {
        setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
      }
    }
    if (formError) setFormError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setFormError(null);

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const nextErrors: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if ((key === "email" || key === "password") && !nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      const firstInvalid = nextErrors.email ? "login-email" : "login-password";
      document.getElementById(firstInvalid)?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const payload = (await response.json()) as {
        message?: string;
        details?: Array<{ field: string; issue: string }>;
      };

      if (!response.ok) {
        setFormError(payload.message ?? "Unable to sign in. Please try again.");
        setIsSubmitting(false);
        return;
      }

      router.push(getSafeRedirectPath(redirectTo));
      router.refresh();
    } catch {
      setFormError("Network error while signing in. Please try again.");
      setIsSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      method="POST"
      noValidate
      aria-labelledby="login-heading"
      className="flex flex-col gap-5"
    >
      {formError ? (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {formError}
        </div>
      ) : null}

      <TextField
        id="login-email"
        name="email"
        label="Email address"
        hint="Format: you@example.com"
        value={email}
        error={fieldErrors.email}
        autoComplete="username"
        onChange={(value) => handleFieldChange("email", value)}
        onBlur={() => handleBlur("email", email)}
        inputProps={{
          type: "email",
          required: true,
          spellCheck: false,
          autoCapitalize: "none",
          enterKeyHint: "next",
        }}
      />

      <PasswordField
        id="login-password"
        name="password"
        label="Password"
        value={password}
        error={fieldErrors.password}
        autoComplete="current-password"
        onChange={(value) => handleFieldChange("password", value)}
        onBlur={() => handleBlur("password", password)}
        inputProps={{
          required: true,
          enterKeyHint: "done",
        }}
      />

      <button
        type="submit"
        disabled={isSubmitting}
        aria-busy={isSubmitting}
        className="mt-1 min-h-[48px] w-full rounded-lg bg-slate-900 px-4 py-3 text-base font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSubmitting ? "Signing in..." : "Sign in"}
      </button>

      <p className="text-center text-sm text-slate-600">
        Need an account?{" "}
        <Link
          href="/signup"
          className="font-semibold text-blue-700 underline-offset-4 hover:underline"
        >
          Create account
        </Link>
      </p>
    </form>
  );
}
