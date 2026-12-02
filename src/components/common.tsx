import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react'
import * as React from 'react'
import { useState } from 'react'
import { motion } from 'motion/react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useFieldId } from '@/components/ui/primitives'
import { BOOKS, type Book, type LedgerWarning } from '@/lib/accounting'
import { money, toSatang } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useBooks } from '@/store/useBooks'
import { dateLong } from '@/lib/format'

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  actions?: React.ReactNode
  eyebrow?: React.ReactNode
}) {
  return (
    <div className="no-print mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <div className="mb-1 flex items-center gap-2 text-[12.5px] font-medium text-muted-foreground">{eyebrow}</div>}
        <h1 className="text-[24px] font-semibold leading-tight tracking-tight text-foreground sm:text-[28px]">{title}</h1>
        {description && <p className="mt-1.5 text-[14px] text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function BookDot({ book, className }: { book: Book; className?: string }) {
  return <span className={cn('inline-block size-2 shrink-0 rounded-full', className)} style={{ background: BOOKS[book].color }} />
}

export function BookTag({ book }: { book: Book }) {
  const b = BOOKS[book]
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-md border px-1.5 py-0.5 text-[11.5px] font-medium"
      style={{ color: b.color, borderColor: `${b.color}33`, background: `${b.color}0f` }}
    >
      <BookDot book={book} />
      {b.short}
    </span>
  )
}

/** ช่องกรอกจำนวนเงิน ชิดขวา จัดรูปแบบเมื่อออกจากช่อง */
export function MoneyInput({
  value,
  onChange,
  className,
  invalid,
  id,
  ...props
}: Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & {
  value: string
  onChange: (v: string) => void
  invalid?: boolean
}) {
  const fieldId = useFieldId(id)
  const bad = value !== '' && Number.isNaN(toSatang(value))
  return (
    <input
      id={fieldId}
      inputMode="decimal"
      autoComplete="off"
      value={value}
      placeholder="0.00"
      onChange={(e) => onChange(e.target.value)}
      onBlur={() => {
        const s = toSatang(value)
        if (value && !Number.isNaN(s)) onChange(s ? money(s) : '')
      }}
      className={cn(
        'num flex h-10 w-full rounded-lg border border-border-strong bg-card px-3 text-[16px] shadow-xs transition-colors placeholder:text-muted-foreground/50 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/15 sm:h-9 sm:text-sm',
        (bad || invalid) && 'border-danger focus-visible:border-danger focus-visible:ring-danger/15',
        className,
      )}
      {...props}
    />
  )
}

const levelStyle = {
  error: { cls: 'border-danger/30 bg-danger-soft text-danger', Icon: XCircle },
  warning: { cls: 'border-warning/30 bg-warning-soft text-warning', Icon: AlertTriangle },
  ok: { cls: 'border-success/25 bg-success-soft text-success', Icon: CheckCircle2 },
  info: { cls: 'border-primary/20 bg-primary-soft text-primary', Icon: Info },
}

export function Banner({
  level,
  title,
  children,
  code,
  className,
  action,
}: {
  level: keyof typeof levelStyle
  title: React.ReactNode
  children?: React.ReactNode
  code?: string
  className?: string
  action?: React.ReactNode
}) {
  const { cls, Icon } = levelStyle[level]
  return (
    <motion.div
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn('flex items-start gap-3 rounded-xl border px-4 py-3', cls, className)}
    >
      <Icon className="mt-0.5 size-[18px] shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2 text-[14px] font-semibold">
          {title}
          {code && <span className="rounded bg-current/10 px-1.5 py-px font-mono text-[11px] font-medium">{code}</span>}
        </div>
        {children && <div className="mt-0.5 text-[13px] text-foreground/75">{children}</div>}
      </div>
      {action}
    </motion.div>
  )
}

export function WarningList({ warnings, className }: { warnings: LedgerWarning[]; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      {warnings.map((w) => (
        <Banner key={w.code} level={w.level} code={w.code === 'OK' ? undefined : w.code} title={
          <>
            {w.title}
            {w.amount !== undefined && <span className="num font-semibold">ผลต่าง {money(w.amount)} บาท</span>}
          </>
        }>
          {w.detail}
        </Banner>
      ))}
    </div>
  )
}

/** หัวเอกสารแบบทางการ 3 บรรทัด */
export function DocHeader({ title, subtitle, className }: { title: string; subtitle?: string; className?: string }) {
  const company = useBooks((s) => s.company)
  return (
    <div className={cn('doc-title text-center', className)}>
      <div className="text-[19px] font-semibold text-foreground print:text-[15pt]">{company.name}</div>
      <div className="text-[17px] font-semibold text-foreground print:text-[13pt]">{title}</div>
      <div className="text-[15px] text-muted-foreground print:text-[10.5pt]">{subtitle ?? `ณ วันที่ ${dateLong(company.periodEnd)}`}</div>
    </div>
  )
}

/** ท้ายเอกสารสำหรับหน้าพิมพ์ A4 */
export function PrintDocFooter({ note }: { note?: string }) {
  const company = useBooks((s) => s.company)
  return (
    <div className="print-only print-avoid-break mt-4 border-t border-black/35 pt-1.5 text-[7.4pt] text-[#333]">
      {note && <div className="mb-1 text-[8.8pt] font-semibold text-black">{note}</div>}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
        <span>{company.name} · AC101 (ข้อมูลสมมติ)</span>
        <span>จัดทำโดยกลุ่มที่ 4 A1 · นายเตชินท์ จันทร์ชูวงษ์ (2610211100016) · นายวิวิธชัย สินสอน (2610211100003)</span>
      </div>
    </div>
  )
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: React.ComponentType<{ className?: string }>
  title: string
  description?: string
  action?: React.ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <div className="mb-4 grid size-14 place-items-center rounded-2xl border border-border bg-muted/60">
        <Icon className="size-6 text-muted-foreground" />
      </div>
      <div className="text-[15px] font-semibold">{title}</div>
      {description && <p className="mt-1 max-w-sm text-[13.5px] text-muted-foreground">{description}</p>}
      {action && <div className="mt-5 flex gap-2">{action}</div>}
    </div>
  )
}

/** มาตรวัดสมดุลเดบิต/เครดิตแบบสด */
export function BalanceMeter({ dr, cr, className }: { dr: number; cr: number; className?: string }) {
  const diff = dr - cr
  const ok = diff === 0 && dr > 0
  return (
    <div
      className={cn(
        'grid grid-cols-3 overflow-hidden rounded-xl border transition-colors',
        ok ? 'border-success/30 bg-success-soft' : dr || cr ? 'border-danger/25 bg-danger-soft' : 'border-border bg-muted/50',
        className,
      )}
    >
      {[
        { label: 'รวมเดบิต', v: dr },
        { label: 'รวมเครดิต', v: cr },
        { label: ok ? 'สมดุล' : 'ผลต่าง', v: Math.abs(diff), status: true },
      ].map((c, i) => (
        <div key={c.label} className={cn('px-2.5 py-2 sm:px-4 sm:py-2.5', i > 0 && 'border-l border-current/10')}>
          <div className="text-[11px] font-medium text-muted-foreground sm:text-[11.5px]">{c.label}</div>
          <div
            className={cn(
              'num text-left text-[13.5px] font-semibold sm:text-[16px]',
              c.status && (ok ? 'text-success' : dr || cr ? 'text-danger' : 'text-muted-foreground'),
            )}
          >
            {c.status && ok ? <span className="flex items-center gap-1"><CheckCircle2 className="size-3.5 shrink-0 sm:size-4" />{money(dr)}</span> : money(c.v)}
          </div>
        </div>
      ))}
    </div>
  )
}

export function useConfirm() {
  const [state, setState] = useState<null | {
    title: string
    description?: string
    confirmText?: string
    danger?: boolean
    requireText?: string
    onConfirm: () => void
  }>(null)
  const [typed, setTyped] = useState('')
  const ask = (s: NonNullable<typeof state>) => {
    setTyped('')
    setState(s)
  }
  const node = (
    <Dialog open={!!state} onOpenChange={(o) => !o && setState(null)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{state?.title}</DialogTitle>
          {state?.description && <DialogDescription>{state.description}</DialogDescription>}
        </DialogHeader>
        {state?.requireText && (
          <DialogBody>
            <p className="mb-2 text-[13px] text-muted-foreground">
              พิมพ์คำว่า <b className="text-foreground">{state.requireText}</b> เพื่อยืนยัน
            </p>
            <input
              autoFocus
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              className="h-10 w-full rounded-lg border border-border-strong bg-card px-3 text-[16px] outline-none focus:border-primary sm:h-9 sm:text-sm"
            />
          </DialogBody>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => setState(null)}>
            ยกเลิก
          </Button>
          <Button
            variant={state?.danger ? 'destructive' : 'default'}
            disabled={!!state?.requireText && typed !== state.requireText}
            onClick={() => {
              state?.onConfirm()
              setState(null)
            }}
          >
            {state?.confirmText ?? 'ยืนยัน'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
  return { ask, node }
}
