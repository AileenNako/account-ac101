import * as DM from '@radix-ui/react-dropdown-menu'
import * as Popover from '@radix-ui/react-popover'
import * as SwitchPrimitive from '@radix-ui/react-switch'
import * as TabsPrimitive from '@radix-ui/react-tabs'
import { Check, ChevronDown } from 'lucide-react'
import * as React from 'react'
import { useFieldId } from '@/components/ui/primitives'
import { cn } from '@/lib/utils'

/* ---------- Switch ---------- */
export function Switch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      className={cn(
        'peer inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-transparent bg-border-strong transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 data-[state=checked]:bg-primary',
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="pointer-events-none block size-4 translate-x-0.5 rounded-full bg-white shadow-sm transition-transform data-[state=checked]:translate-x-[17px]" />
    </SwitchPrimitive.Root>
  )
}

/* ---------- Tabs ---------- */
export const Tabs = TabsPrimitive.Root
export function TabsList({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.List>) {
  return <TabsPrimitive.List className={cn('inline-flex items-center gap-1 rounded-lg bg-muted p-1', className)} {...props} />
}
export function TabsTrigger({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      className={cn(
        'inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-[13px] font-medium text-muted-foreground transition-all hover:text-foreground data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm',
        className,
      )}
      {...props}
    />
  )
}
export const TabsContent = TabsPrimitive.Content

/* ---------- Dropdown menu ---------- */
export const DropdownMenu = DM.Root
export const DropdownMenuTrigger = DM.Trigger
export function DropdownMenuContent({ className, sideOffset = 4, ...props }: React.ComponentProps<typeof DM.Content>) {
  return (
    <DM.Portal>
      <DM.Content
        sideOffset={sideOffset}
        className={cn('anim-pop z-50 min-w-44 overflow-hidden rounded-xl border border-border bg-card p-1 shadow-xl', className)}
        {...props}
      />
    </DM.Portal>
  )
}
export function DropdownMenuItem({
  className,
  danger,
  ...props
}: React.ComponentProps<typeof DM.Item> & { danger?: boolean }) {
  return (
    <DM.Item
      className={cn(
        'flex cursor-pointer select-none items-center gap-2 rounded-md px-2.5 py-2 text-[13px] outline-none data-[highlighted]:bg-muted [&_svg]:size-4 [&_svg]:text-muted-foreground',
        danger && 'text-danger data-[highlighted]:bg-danger-soft [&_svg]:text-danger',
        className,
      )}
      {...props}
    />
  )
}
export function DropdownMenuSeparator() {
  return <DM.Separator className="my-1 h-px bg-border" />
}

/* ---------- Custom Select Menu (replaces native OS <select>) ---------- */
export interface SelectMenuOption<T extends string = string> {
  value: T
  label: string
  badge?: string
  hint?: string
  dot?: string
}

export function SelectMenu<T extends string = string>({
  options,
  value,
  onChange,
  placeholder = 'เลือก...',
  disabled,
  className,
  id,
}: {
  options: SelectMenuOption<T>[]
  value: T
  onChange: (v: T) => void
  placeholder?: string
  disabled?: boolean
  className?: string
  id?: string
}) {
  const [open, setOpen] = React.useState(false)
  const fieldId = useFieldId(id)
  const selected = options.find((o) => o.value === value)

  return (
    <Popover.Root open={open} onOpenChange={(o) => !disabled && setOpen(o)}>
      <Popover.Trigger asChild disabled={disabled}>
        <button
          id={fieldId}
          type="button"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className={cn(
            'flex h-10 w-full items-center justify-between gap-2 rounded-lg border border-border-strong bg-card px-3 text-left text-[15px] text-foreground shadow-xs transition-all hover:border-primary/40 hover:bg-muted/35 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-50 sm:h-9 sm:text-sm',
            open && 'border-primary ring-3 ring-primary/15',
            className,
          )}
        >
          {selected ? (
            <span className="flex min-w-0 items-center gap-2">
              {selected.dot && <span className="size-2 shrink-0 rounded-full" style={{ background: selected.dot }} />}
              {selected.badge && (
                <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded bg-muted px-1 font-mono text-[11px] font-semibold text-muted-foreground">
                  {selected.badge}
                </span>
              )}
              <span className="truncate font-medium">{selected.label}</span>
            </span>
          ) : (
            <span className="truncate text-muted-foreground/75">{placeholder}</span>
          )}
          <ChevronDown className={cn('size-4 shrink-0 text-muted-foreground transition-transform duration-150', open && 'rotate-180 text-primary')} />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          className="anim-pop z-[70] min-w-[max(var(--radix-popover-trigger-width),14.5rem)] overflow-hidden rounded-xl border border-border bg-card p-1.5 shadow-[0_14px_36px_-10px_rgba(22,22,29,0.22)] ring-1 ring-border/40"
        >
          <div role="listbox" className="flex flex-col gap-0.5">
            {options.map((opt) => {
              const active = opt.value === value
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    onChange(opt.value)
                    setOpen(false)
                  }}
                  className={cn(
                    'flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[13.5px] transition-colors outline-none',
                    active
                      ? 'bg-primary-soft font-medium text-primary'
                      : 'text-foreground hover:bg-muted/80 focus-visible:bg-muted/80',
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    {opt.dot && <span className="size-2 shrink-0 rounded-full" style={{ background: opt.dot }} />}
                    {opt.badge && (
                      <span
                        className={cn(
                          'inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded px-1 font-mono text-[11px] font-semibold',
                          active ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground',
                        )}
                      >
                        {opt.badge}
                      </span>
                    )}
                    <span className="truncate">{opt.label}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    {opt.hint && (
                      <span className={cn('font-mono text-[11px]', active ? 'text-primary/80' : 'text-muted-foreground')}>
                        {opt.hint}
                      </span>
                    )}
                    <Check className={cn('size-3.5 text-primary transition-opacity', active ? 'opacity-100' : 'opacity-0')} />
                  </span>
                </button>
              )
            })}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
