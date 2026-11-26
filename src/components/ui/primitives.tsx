import * as React from 'react'
import { cn } from '@/lib/utils'

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-2xl border border-border bg-card shadow-[0_1px_3px_rgba(22,22,29,0.04)]', className)} {...props} />
}

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('flex items-start justify-between gap-4 border-b border-border px-5 py-4', className)} {...props} />
}

export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={cn('text-[15px] font-semibold text-foreground', className)} {...props} />
}

export function CardDescription({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('text-[13px] text-muted-foreground', className)} {...props} />
}

export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('p-5', className)} {...props} />
}

export function Badge({
  className,
  tone = 'neutral',
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { tone?: 'neutral' | 'primary' | 'success' | 'danger' | 'warning' | 'gold' }) {
  const tones = {
    neutral: 'bg-muted text-muted-foreground border-border',
    primary: 'bg-primary-soft text-primary border-primary/15',
    success: 'bg-success-soft text-success border-success/20',
    danger: 'bg-danger-soft text-danger border-danger/20',
    warning: 'bg-warning-soft text-warning border-warning/25',
    gold: 'bg-gold-soft text-gold border-gold/25',
  }
  return (
    <span
      className={cn('inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11.5px] font-medium leading-normal', tones[tone], className)}
      {...props}
    />
  )
}

export const FieldIdContext = React.createContext<string | undefined>(undefined)

export function useFieldId(explicitId?: string) {
  const ctx = React.useContext(FieldIdContext)
  return explicitId ?? ctx
}

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, id, ...props }, ref) => {
    const fieldId = useFieldId(id)
    return (
      <input
        ref={ref}
        id={fieldId}
        className={cn(
          'flex h-10 w-full rounded-lg border border-border-strong bg-card px-3 text-[16px] text-foreground shadow-xs transition-colors placeholder:text-muted-foreground/70 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-50 sm:h-9 sm:text-sm',
          className,
        )}
        {...props}
      />
    )
  },
)
Input.displayName = 'Input'

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn('text-[13px] font-medium text-foreground', className)} {...props} />
}

export function Field({
  label,
  hint,
  className,
  children,
  htmlFor,
}: {
  label: React.ReactNode
  hint?: React.ReactNode
  className?: string
  children: React.ReactNode
  htmlFor?: string
}) {
  const autoId = React.useId()
  const resolvedId = htmlFor ?? autoId
  return (
    <FieldIdContext.Provider value={resolvedId}>
      <div className={cn('flex flex-col gap-1.5', className)}>
        <Label htmlFor={resolvedId}>{label}</Label>
        {children}
        {hint && <p className="text-[12px] text-muted-foreground">{hint}</p>}
      </div>
    </FieldIdContext.Provider>
  )
}

export function Kbd({ className, ...props }: React.HTMLAttributes<HTMLElement>) {
  return (
    <kbd
      className={cn('inline-flex h-5 items-center rounded border border-current/20 px-1.5 font-sans text-[11px] font-medium opacity-70', className)}
      {...props}
    />
  )
}
