import * as React from 'react';
import { useId } from 'react';
import { cn } from '@/lib/utils';

const base =
  'w-full rounded-2xl border border-line bg-paper text-[16px] font-medium text-ink outline-none transition-all duration-200 placeholder:font-normal placeholder:text-muted-foreground focus:border-brand-blue focus:ring-4 focus:ring-brand-blue/10 disabled:opacity-50';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => (
  <input ref={ref} className={cn(base, 'h-12 px-4', className)} {...props} />
));
Input.displayName = 'Input';

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...props }, ref) => (
  <textarea ref={ref} className={cn(base, 'min-h-[88px] resize-none px-4 py-3', className)} {...props} />
));
Textarea.displayName = 'Textarea';

export const NativeSelect = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(({ className, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      base,
      "h-12 appearance-none bg-[url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%235b6270' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='m6 9 6 6 6-6'/></svg>\")] bg-[length:16px] bg-[right_1rem_center] bg-no-repeat pl-4 pr-10",
      className,
    )}
    {...props}
  />
));
NativeSelect.displayName = 'NativeSelect';

type FieldProps = React.InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  prefix?: string;
  error?: string | boolean;
  hint?: React.ReactNode;
  icon?: React.ReactNode;
};

/** Aitha floating-label field (label sits inside, floats up on focus/value). */
export const Field = React.forwardRef<HTMLInputElement, FieldProps>(({ label, prefix, error, hint, icon, className, id, ...props }, ref) => {
  const autoId = useId();
  const inputId = id ?? autoId;
  const lead = prefix || icon;
  return (
    <div className={className}>
      <div
        className={cn(
          'group relative flex h-16 items-center rounded-2xl border bg-paper transition-all duration-200 focus-within:ring-4',
          error ? 'border-brand-red focus-within:ring-brand-red/10' : 'border-line focus-within:border-brand-blue focus-within:ring-brand-blue/10',
        )}
      >
        {icon ? <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground">{icon}</span> : null}
        {prefix ? <span className="pointer-events-none absolute bottom-[11px] left-4 text-[17px] font-medium text-ink">{prefix}</span> : null}
        <input
          ref={ref}
          id={inputId}
          placeholder=" "
          className={cn('peer h-full w-full rounded-2xl bg-transparent pb-2 pt-6 text-[17px] font-medium text-ink outline-none', lead ? 'pl-11 pr-4' : 'px-4')}
          aria-invalid={error ? true : undefined}
          {...props}
        />
        <label
          htmlFor={inputId}
          className={cn(
            'pointer-events-none absolute top-1/2 -translate-y-1/2 truncate text-[16px] text-muted-foreground transition-all duration-200 ease-out-expo',
            lead ? 'left-11' : 'left-4',
            'peer-focus:top-[18px] peer-focus:text-[12px] peer-focus:font-semibold peer-focus:tracking-wide',
            'peer-[:not(:placeholder-shown)]:top-[18px] peer-[:not(:placeholder-shown)]:text-[12px] peer-[:not(:placeholder-shown)]:font-semibold peer-[:not(:placeholder-shown)]:tracking-wide',
            error ? 'peer-focus:text-brand-red' : 'peer-focus:text-brand-blue',
            prefix && 'peer-focus:left-4 peer-[:not(:placeholder-shown)]:left-4',
          )}
        >
          {label}
        </label>
      </div>
      {typeof error === 'string' && error ? (
        <p className="mt-1.5 px-1 text-sm font-semibold text-brand-red" role="alert">
          {error}
        </p>
      ) : hint ? (
        <div className="mt-1.5 px-1 text-sm text-muted-foreground">{hint}</div>
      ) : null}
    </div>
  );
});
Field.displayName = 'Field';
