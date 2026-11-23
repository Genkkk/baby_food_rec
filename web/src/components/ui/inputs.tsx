import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";
import { useId } from "react";

export interface TextInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
}

export function TextInput({ label, hint, error, className = "", id, ...rest }: TextInputProps) {
  const auto = useId();
  const inputId = id ?? auto;
  return (
    <div className="w-full">
      {label ? (
        <label htmlFor={inputId} className="mb-1.5 block text-[13px] font-bold text-cocoa-soft">
          {label}
        </label>
      ) : null}
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        className={
          "h-11 w-full rounded-input border-2 border-line bg-paper px-4 text-[15px] text-cocoa placeholder:text-cocoa-faint focus:border-peach focus:outline-none " +
          (error ? " border-berry " : "") +
          className
        }
        {...rest}
      />
      {hint && !error ? <p className="mt-1 text-[12px] text-cocoa-faint">{hint}</p> : null}
      {error ? (
        <p role="alert" className="mt-1 text-[12px] font-bold text-berry-deep">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: ReactNode;
}

export function Select({ label, className = "", id, children, ...rest }: SelectProps) {
  const auto = useId();
  const selectId = id ?? auto;
  return (
    <div className="w-full">
      {label ? (
        <label htmlFor={selectId} className="mb-1.5 block text-[13px] font-bold text-cocoa-soft">
          {label}
        </label>
      ) : null}
      <select
        id={selectId}
        className={
          "h-11 w-full appearance-none rounded-input border-2 border-line bg-paper px-4 text-[15px] text-cocoa focus:border-peach focus:outline-none " +
          className
        }
        {...rest}
      >
        {children}
      </select>
    </div>
  );
}
