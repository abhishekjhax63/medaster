import { forwardRef, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cn } from '../cn.js';

const base =
  'w-full rounded-2xl border border-meda-ink/12 bg-white px-4 text-sm text-meda-ink placeholder:text-meda-ink-muted ' +
  'transition-[border-color,box-shadow] duration-200 ease-premium ' +
  'focus:border-meda-primary focus:outline-none focus:ring-4 focus:ring-meda-primary/15 ' +
  'disabled:bg-meda-surface disabled:text-meda-ink-muted';

export interface FieldProps {
  label?: string;
  hint?: string;
  error?: string;
  requiredMark?: boolean;
}

export function FieldWrapper({ label, hint, error, requiredMark, children }: FieldProps & { children: React.ReactNode }) {
  return (
    <label className="block">
      {label && (
        <span className="mb-1.5 block text-sm font-medium text-meda-ink">
          {label}
          {requiredMark && <span className="ml-0.5 text-meda-danger">*</span>}
        </span>
      )}
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-meda-ink-muted">{hint}</span>}
      {error && <span className="mt-1 block text-xs font-medium text-meda-danger">{error}</span>}
    </label>
  );
}

export type InputProps = InputHTMLAttributes<HTMLInputElement> &
  FieldProps & {
    /** Rendered inside the field on the trailing edge (e.g. a reveal toggle). */
    endAdornment?: React.ReactNode;
  };

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, label, hint, error, requiredMark, endAdornment, ...rest },
  ref,
) {
  return (
    <FieldWrapper label={label} hint={hint} error={error} requiredMark={requiredMark}>
      <span className="relative block">
        <input
          ref={ref}
          className={cn(
            base,
            'h-11',
            endAdornment && 'pr-12',
            error && 'border-meda-danger ring-4 ring-red-500/10',
            className,
          )}
          {...rest}
        />
        {endAdornment && (
          <span className="absolute inset-y-0 right-0 flex items-center pr-1.5">{endAdornment}</span>
        )}
      </span>
    </FieldWrapper>
  );
});

export type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & FieldProps;

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { className, label, hint, error, requiredMark, ...rest },
  ref,
) {
  return (
    <FieldWrapper label={label} hint={hint} error={error} requiredMark={requiredMark}>
      <textarea ref={ref} className={cn(base, 'py-3', error && 'border-meda-danger ring-4 ring-red-500/10', className)} {...rest} />
    </FieldWrapper>
  );
});

export type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & FieldProps;

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { className, label, hint, error, requiredMark, children, ...rest },
  ref,
) {
  return (
    <FieldWrapper label={label} hint={hint} error={error} requiredMark={requiredMark}>
      <select
        ref={ref}
        className={cn(base, 'h-11 appearance-none pr-10', error && 'border-meda-danger ring-4 ring-red-500/10', className)}
        {...rest}
      >
        {children}
      </select>
    </FieldWrapper>
  );
});
