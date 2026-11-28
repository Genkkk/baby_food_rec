"use client";

import { CaretDownIcon } from "@phosphor-icons/react";
import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "./cn";

/**
 * Form fields: label ABOVE, hint below the label, error BELOW the control.
 * Never placeholder-as-label. 48px controls, 16px text (no iOS zoom).
 */

interface FieldShellProps {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  optional?: boolean;
  children: ReactNode;
  className?: string;
}

function FieldShell({ id, label, hint, error, optional, children, className }: FieldShellProps) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="t-footnote font-semibold text-fg">
        {label}
        {optional ? <span className="font-medium text-fg-subtle"> (optional)</span> : null}
      </label>
      {hint ? (
        <p id={id + "-hint"} className="t-footnote -mt-1 text-fg-subtle">
          {hint}
        </p>
      ) : null}
      {children}
      {error ? (
        <p id={id + "-error"} role="alert" className="t-footnote font-semibold text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

const CONTROL =
  "w-full rounded-control bg-surface px-3.5 text-[16px] text-fg ring-1 ring-inset ring-hairline-strong placeholder:text-fg-subtle transition-shadow duration-150 focus:outline-none focus-visible:outline-none focus:ring-2 focus:ring-brand aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-danger disabled:opacity-50";

function describedBy(id: string, hint?: ReactNode, error?: ReactNode): string | undefined {
  const ids = [hint ? id + "-hint" : null, error ? id + "-error" : null].filter(Boolean);
  return ids.length ? ids.join(" ") : undefined;
}

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  optional?: boolean;
  /** Leading icon inside the control. */
  icon?: ReactNode;
  containerClassName?: string;
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { label, hint, error, optional, icon, id, className, containerClassName, ...rest },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <FieldShell id={fid} label={label} hint={hint} error={error} optional={optional} className={containerClassName}>
      <div className="relative">
        {icon ? <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-subtle">{icon}</span> : null}
        <input
          ref={ref}
          id={fid}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(fid, hint, error)}
          className={cn(CONTROL, "h-12", icon && "pl-10", className)}
          {...rest}
        />
      </div>
    </FieldShell>
  );
});

export interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  optional?: boolean;
  containerClassName?: string;
}

export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(function TextArea(
  { label, hint, error, optional, id, className, containerClassName, rows = 3, ...rest },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <FieldShell id={fid} label={label} hint={hint} error={error} optional={optional} className={containerClassName}>
      <textarea
        ref={ref}
        id={fid}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(fid, hint, error)}
        className={cn(CONTROL, "resize-none py-3 leading-normal", className)}
        {...rest}
      />
    </FieldShell>
  );
});

export interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  optional?: boolean;
  containerClassName?: string;
}

export const SelectField = forwardRef<HTMLSelectElement, SelectFieldProps>(function SelectField(
  { label, hint, error, optional, id, className, containerClassName, children, ...rest },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <FieldShell id={fid} label={label} hint={hint} error={error} optional={optional} className={containerClassName}>
      <div className="relative">
        <select
          ref={ref}
          id={fid}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(fid, hint, error)}
          className={cn(CONTROL, "h-12 appearance-none pr-10", className)}
          {...rest}
        >
          {children}
        </select>
        <CaretDownIcon aria-hidden size={16} weight="bold" className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-fg-subtle" />
      </div>
    </FieldShell>
  );
});

/** Search input: 48px pill with a leading magnifier slot; label is visually hidden but present. */
export const SearchField = forwardRef<HTMLInputElement, Omit<InputHTMLAttributes<HTMLInputElement>, "size"> & { label: string; icon: ReactNode }>(
  function SearchField({ label, icon, id, className, ...rest }, ref) {
    const auto = useId();
    const fid = id ?? auto;
    return (
      <div className="relative">
        <label htmlFor={fid} className="sr-only">
          {label}
        </label>
        <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-fg-subtle">{icon}</span>
        <input
          ref={ref}
          id={fid}
          type="search"
          className={cn(CONTROL, "h-12 rounded-full pl-11 pr-4", className)}
          {...rest}
        />
      </div>
    );
  },
);
