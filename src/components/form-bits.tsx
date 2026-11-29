"use client";

import { useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";
import type { FormState } from "@/lib/form";
import { useMessages } from "@/i18n/client";
import { Button, cx } from "./ui";

export function SubmitButton({
  children,
  pendingText,
  variant,
  size,
  className,
  name,
  value,
}: {
  children: React.ReactNode;
  pendingText?: string;
  /** Para botones que mandan un dato extra al formulario (p. ej. sobrecupo=1). */
  name?: string;
  value?: string;
  variant?: "primary" | "secondary" | "coral" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const { pending } = useFormStatus();
  const { m } = useMessages();
  return (
    <Button type="submit" name={name} value={value} disabled={pending} variant={variant} size={size} className={className}>
      {pending ? (pendingText ?? m.common.saving) : children}
    </Button>
  );
}

/** Mensaje general del formulario (error o éxito). */
export function FormMessage({ state }: { state: FormState }) {
  if (state.error) {
    return <p className="rounded-lg bg-red-soft px-3 py-2 text-sm text-red-ink" role="alert">{state.error}</p>;
  }
  if (state.ok && state.message) {
    return (
      <p className="rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-700" role="status">
        ✓ {state.message}
      </p>
    );
  }
  return null;
}

/** Limpia el formulario cuando la acción termina bien. */
export function useResetOnSuccess(state: FormState) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);
  return ref;
}

/** Botón que envía una acción de servidor sin estado (cambiar estado, borrar...). */
export function ActionButton({
  children,
  className,
  variant = "ghost",
  confirmText,
}: {
  children: React.ReactNode;
  className?: string;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  confirmText?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      size="sm"
      variant={variant}
      disabled={pending}
      className={cx("h-7 px-2 text-xs", className)}
      onClick={(e) => {
        if (confirmText && !window.confirm(confirmText)) e.preventDefault();
      }}
    >
      {children}
    </Button>
  );
}
