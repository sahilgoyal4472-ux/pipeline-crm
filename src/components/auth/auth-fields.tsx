"use client";

import { useState, type InputHTMLAttributes } from "react";

interface BaseFieldProps {
  id: string;
  name: string;
  label: string;
  hint?: string;
  error?: string;
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  autoComplete: string;
  inputProps?: Omit<
    InputHTMLAttributes<HTMLInputElement>,
    "id" | "name" | "value" | "onChange" | "onBlur" | "autoComplete"
  >;
}

export function TextField({
  id,
  name,
  label,
  hint,
  error,
  value,
  onChange,
  onBlur,
  autoComplete,
  inputProps,
}: BaseFieldProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = `${id}-error`;
  const hasError = Boolean(error);
  const describedBy =
    [hintId, hasError ? errorId : undefined].filter(Boolean).join(" ") ||
    undefined;

  return (
    <div className="flex flex-col gap-1">
      <label
        htmlFor={id}
        className="text-sm font-medium text-slate-800"
      >
        {label}
      </label>
      {hint ? (
        <span id={hintId} className="text-xs text-slate-600">
          {hint}
        </span>
      ) : null}
      <input
        id={id}
        name={name}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        autoComplete={autoComplete}
        aria-invalid={hasError ? "true" : "false"}
        aria-describedby={describedBy}
        className="crm-input min-h-[48px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 transition-colors"
        {...inputProps}
      />
      {hasError ? (
        <p id={errorId} className="text-sm text-red-700">
          <span aria-hidden="true">! </span>
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function PasswordField({
  id,
  name,
  label,
  hint,
  error,
  value,
  onChange,
  onBlur,
  autoComplete,
  inputProps,
}: BaseFieldProps) {
  const [showPassword, setShowPassword] = useState(false);
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = `${id}-error`;
  const warningId = `${id}-toggle-warning`;
  const hasError = Boolean(error);
  const describedBy =
    [hintId, hasError ? errorId : undefined].filter(Boolean).join(" ") ||
    undefined;

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium text-slate-800">
          {label}
        </label>
        <button
          type="button"
          aria-pressed={showPassword}
          aria-describedby={warningId}
          onClick={() => setShowPassword((prev) => !prev)}
          className="min-h-[32px] rounded px-2 text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900"
        >
          {showPassword ? "Hide password" : "Show password"}
        </button>
      </div>
      <span id={warningId} className="visually-hidden">
        Warning: showing your password displays it on the screen.
      </span>
      {hint ? (
        <span id={hintId} className="text-xs text-slate-600">
          {hint}
        </span>
      ) : null}
      <input
        id={id}
        name={name}
        type={showPassword ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        autoComplete={autoComplete}
        aria-invalid={hasError ? "true" : "false"}
        aria-describedby={describedBy}
        className="crm-input min-h-[48px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 transition-colors"
        {...inputProps}
      />
      {hasError ? (
        <p id={errorId} className="text-sm text-red-700">
          <span aria-hidden="true">! </span>
          {error}
        </p>
      ) : null}
    </div>
  );
}
