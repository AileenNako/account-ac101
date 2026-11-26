import * as Popover from '@radix-ui/react-popover'
import { Command } from 'cmdk'
import { Check, ChevronsUpDown, Search } from 'lucide-react'
import { useState } from 'react'
import { useFieldId } from '@/components/ui/primitives'
import { cn } from '@/lib/utils'

export interface ComboOption {
  value: string
  label: string
  hint?: string
}

export function Combobox({
  options,
  value,
  onChange,
  placeholder = 'เลือก...',
  emptyText = 'ไม่พบรายการ',
  className,
  disabled,
  invalid,
}: {
  options: ComboOption[]
  value: string
  onChange: (v: string) => void
  placeholder?: string
  emptyText?: string
  className?: string
  disabled?: boolean
  invalid?: boolean
}) {
  const [open, setOpen] = useState(false)
  const fieldId = useFieldId()
  const selected = options.find((o) => o.value === value)
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild disabled={disabled}>
        <button
          id={fieldId}
          type="button"
          className={cn(
            'flex h-9 w-full items-center justify-between gap-2 rounded-lg border border-border-strong bg-card px-3 text-left text-sm shadow-xs transition-colors hover:bg-muted/50 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-50',
            invalid && 'border-danger',
            className,
          )}
        >
          {selected ? (
            <span className="flex min-w-0 items-center gap-2">
              {selected.hint && <span className="font-mono text-[12px] text-muted-foreground">{selected.hint}</span>}
              <span className="truncate">{selected.label}</span>
            </span>
          ) : (
            <span className="truncate text-muted-foreground/80">{placeholder}</span>
          )}
          <ChevronsUpDown className="size-3.5 shrink-0 text-muted-foreground" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={4}
          className="anim-pop z-[60] w-[var(--radix-popover-trigger-width)] min-w-64 overflow-hidden rounded-xl border border-border bg-card shadow-xl"
        >
          <Command>
            <div className="flex items-center gap-2 border-b border-border px-3">
              <Search className="size-3.5 text-muted-foreground" />
              <Command.Input placeholder="พิมพ์เพื่อค้นหา..." className="h-10 w-full bg-transparent text-[16px] outline-none placeholder:text-muted-foreground/70 sm:text-sm" />
            </div>
            <Command.List className="max-h-64 overflow-y-auto p-1">
              <Command.Empty className="px-3 py-6 text-center text-[13px] text-muted-foreground">{emptyText}</Command.Empty>
              {options.map((o) => (
                <Command.Item
                  key={o.value}
                  value={`${o.hint ?? ''} ${o.label} ${o.value}`}
                  onSelect={() => {
                    onChange(o.value)
                    setOpen(false)
                  }}
                  className="flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-sm data-[selected=true]:bg-primary-soft data-[selected=true]:text-primary"
                >
                  <Check className={cn('size-3.5', o.value === value ? 'opacity-100' : 'opacity-0')} />
                  {o.hint && <span className="w-12 shrink-0 font-mono text-[12px] text-muted-foreground">{o.hint}</span>}
                  <span className="truncate">{o.label}</span>
                </Command.Item>
              ))}
            </Command.List>
          </Command>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
