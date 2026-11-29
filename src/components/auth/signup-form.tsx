"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signupSchema } from "@/lib/validations/auth";
import { PasswordField, TextField } from "@/components/auth/auth-fields";

type FieldName = "name" | "email" | "password";
type FieldErrors = Partial<Record<FieldName, string>>;

export function SignupForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function validateSingle(field: FieldName, value: string): string | undefined {
    const result = signupSchema.shape[field].safeParse(value);
    return result.success ? undefined : result.error.issues[0]?.message;
  }

  function handleBlur(field: FieldName, value: string): void {
    if (!touched[field] && value.length === 0) {
      return;
    }
    const issue = validateSingle(field, value);
    setFieldErrors((prev) => ({ ...prev, [field]: issue }));
  }

  function handleFieldChange(field: FieldName, value: string): void {
    setTouched((prev) => ({ ...prev, [field]: true }));
    if (field === "name") setName(value);
    else if (field === "email") setEmail(value);
    else setPassword(value);

    // Clear an active error immediately once resolved; avoid premature errors while typing.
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

    const parsed = signupSchema.safeParse({ name, email, password });
    if (!parsed.success) {
      const nextErrors: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (
          (key === "name" || key === "email" || key === "password") &&
          !nextErrors[key]
        ) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      const firstId = nextErrors.name
        ? "signup-name"
        : nextErrors.email
          ? "signup-email"
          : "signup-password";
      document.getElementById(firstId)?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const payload = (await response.json()) as {
        message?: string;
        details?: Array<{ field: string; issue: string }>;
      };

      if (!response.ok) {
        if (payload.details && payload.details.length > 0) {
          const serverErrors: FieldErrors = {};
          for (const detail of payload.details) {
            if (
              detail.field === "name" ||
              detail.field === "email" ||
              detail.field === "password"
            ) {
              serverErrors[detail.field] = detail.issue;
            }
          }
          setFieldErrors(serverErrors);
        }
        setFormError(
          payload.message ?? "Unable to create account. Please try again."
        );
        setIsSubmitting(false);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setFormError("Network error while creating account. Please try again.");
      setIsSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      method="POST"
      noValidate
      aria-labelledby="signup-heading"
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
        id="signup-name"
        name="name"
        label="Full name"
        value={name}
        error={fieldErrors.name}
        autoComplete="name"
        onChange={(value) => handleFieldChange("name", value)}
        onBlur={() => handleBlur("name", name)}
        inputProps={{
          type: "text",
          required: true,
          minLength: 2,
          maxLength: 80,
          enterKeyHint: "next",
        }}
      />

      <TextField
        id="signup-email"
        name="email"
        label="Work email"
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
        id="signup-password"
        name="password"
        label="Password"
        hint="At least 8 characters."
        value={password}
        error={fieldErrors.password}
        autoComplete="new-password"
        onChange={(value) => handleFieldChange("password", value)}
        onBlur={() => handleBlur("password", password)}
        inputProps={{
          required: true,
          minLength: 8,
          maxLength: 128,
          enterKeyHint: "done",
        }}
      />

      <button
        type="submit"
        disabled={isSubmitting}
        aria-busy={isSubmitting}
        className="mt-1 min-h-[48px] w-full rounded-lg bg-slate-900 px-4 py-3 text-base font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSubmitting ? "Creating account..." : "Create account"}
      </button>

      <p className="text-center text-sm text-slate-600">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-semibold text-blue-700 underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </form>
  );
}
