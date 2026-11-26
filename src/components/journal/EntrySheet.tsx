import { Calculator, CornerDownLeft, Plus, Trash2, Wand2 } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { Banner, BalanceMeter, BookDot, MoneyInput } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Combobox, type ComboOption } from '@/components/ui/combobox'
import { Dialog, DialogBody, DialogDescription, DialogFooter, DialogHeader, DialogTitle, SheetContent } from '@/components/ui/dialog'
import { Field, Input, Kbd } from '@/components/ui/primitives'
import {
  ACC,
  BOOKS,
  accountName,
  emptyForm,
  entryToForm,
  formToEntry,
  totals,
  validateEntry,
  type Book,
  type Entry,
  type EntryForm,
  type PartyKind,
} from '@/lib/accounting'
import { dateShort, money, moneyBlank, toSatang } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useBooks } from '@/store/useBooks'

const safeSatang = (v: string) => {
  const n = toSatang(v)
  return Number.isNaN(n) ? 0 : n
}

const SPECIAL_EXCLUDE: Record<Book, string[]> = {
  purchase: [],
  sales: [],
  receipt: [ACC.CASH, ACC.AR, ACC.AP, ACC.SALES, ACC.DISC_ALLOWED],
  payment: [ACC.CASH, ACC.AR, ACC.AP, ACC.PURCHASE, ACC.DISC_RECEIVED],
  general: [],
}

function discountRate(terms: string | undefined): number | null {
  const m = terms?.match(/^\s*(\d+(?:\.\d+)?)\s*\//)
  return m ? Number(m[1]) : null
}

export function EntrySheet({
  open,
  onOpenChange,
  book,
  editing,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  book: Book
  editing?: Entry | null
}) {
  const accounts = useBooks((s) => s.accounts)
  const parties = useBooks((s) => s.parties)
  const company = useBooks((s) => s.company)
  const testMode = useBooks((s) => s.testMode)
  const entries = useBooks((s) => s.entries)
  const addEntry = useBooks((s) => s.addEntry)
  const updateEntry = useBooks((s) => s.updateEntry)

  const [form, setForm] = useState<EntryForm>(() => emptyForm(book, company.periodStart))
  const [submitted, setSubmitted] = useState(false)

  useEffect(() => {
    if (!open) return
    const last = [...entries].map((e) => e.date).sort().pop()
    const date = last && last >= company.periodStart && last <= company.periodEnd ? last : company.periodStart
    setForm(editing ? entryToForm(editing) : emptyForm(book, date))
    setSubmitted(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing, book])

  const set = (patch: Partial<EntryForm>) => setForm((f) => ({ ...f, ...patch }))
  const meta = BOOKS[book]

  const draft = useMemo(() => formToEntry(form), [form])
  const result = useMemo(
    () => validateEntry(draft, { accounts, parties, testMode, periodStart: company.periodStart, periodEnd: company.periodEnd }),
    [draft, accounts, parties, testMode, company],
  )
  const sums = totals(draft.lines)

  const accountOptions = (exclude: string[] = []): ComboOption[] =>
    accounts.filter((a) => !exclude.includes(a.code)).map((a) => ({ value: a.code, label: a.name, hint: a.code }))
  const partyOptions = (kind: PartyKind): ComboOption[] =>
    parties.filter((p) => p.kind === kind).map((p) => ({ value: p.id, label: p.name, hint: p.id }))

  const party = parties.find((p) => p.id === form.partyId)

  const save = () => {
    setSubmitted(true)
    if (!result.ok) return
    const isTest = result.warnings.length > 0
    const payload = { ...draft, isTest }
    if (editing) updateEntry(editing.id, payload)
    else addEntry(payload)
    const targets = [...new Set(draft.lines.flatMap((l) => [l.account, ...(l.partyId ? [l.partyId] : [])]))]
    toast.success(editing ? `แก้ไขรายการใน${meta.name}แล้ว` : `บันทึกรายการใน${meta.name}แล้ว`, {
      description: `ผ่านรายการไป ${targets.join(', ')}${isTest ? ' · บันทึกเป็นรายการทดสอบ' : ''}`,
    })
    onOpenChange(false)
  }

  /* ---------- ส่วนฟอร์มของแต่ละเล่ม ---------- */

  const creditOrDebitBook = (kind: PartyKind) => (
    <>
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4">
        <Field label="เลขที่ใบกำกับสินค้า">
          <Input value={form.docNo} onChange={(e) => set({ docNo: e.target.value })} placeholder="เช่น INV-001" />
        </Field>
        <Field label="จำนวนเงิน (บาท)">
          <MoneyInput value={form.amount} onChange={(amount) => set({ amount })} />
        </Field>
      </div>
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-[1fr_140px] sm:gap-4">
        <Field label={kind === 'creditor' ? 'ชื่อเจ้าหนี้' : 'ชื่อลูกหนี้'}>
          <Combobox
            options={partyOptions(kind)}
            value={form.partyId}
            onChange={(partyId) => set({ partyId, terms: parties.find((p) => p.id === partyId)?.terms ?? form.terms })}
            placeholder={kind === 'creditor' ? 'เลือกเจ้าหนี้' : 'เลือกลูกหนี้'}
            invalid={submitted && !form.partyId}
          />
        </Field>
        <Field label="เงื่อนไข">
          <Input value={form.terms} onChange={(e) => set({ terms: e.target.value })} placeholder="2/10, n/30" />
        </Field>
      </div>
    </>
  )

  const othersBlock = (side: 'dr' | 'cr') => (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-medium">บัญชีอื่น ๆ ({side === 'dr' ? 'เดบิต' : 'เครดิต'})</span>
        <Button size="sm" variant="ghost" onClick={() => set({ others: [...form.others, { account: '', amount: '' }] })}>
          <Plus /> เพิ่มบัญชี
        </Button>
      </div>
      {form.others.length === 0 && <p className="text-[12.5px] text-muted-foreground">ไม่มี — ใช้เมื่อรายการกระทบบัญชีที่ไม่มีช่องเฉพาะ เช่น ทุน ค่าเช่า</p>}
      {form.others.map((o, i) => (
        <div key={i} className="grid grid-cols-1 gap-2 rounded-lg border border-border/70 p-2 sm:grid-cols-[1fr_140px_auto] sm:border-0 sm:p-0">
          <Combobox
            options={accountOptions(SPECIAL_EXCLUDE[book])}
            value={o.account}
            onChange={(account) => set({ others: form.others.map((x, j) => (j === i ? { ...x, account } : x)) })}
            placeholder="เลือกบัญชี"
          />
          <div className="flex gap-2 sm:contents">
            <MoneyInput id={`other-amt-${i}`} name={`other-amt-${i}`} aria-label={`จำนวนเงินบัญชีอื่น ${i + 1}`} value={o.amount} onChange={(amount) => set({ others: form.others.map((x, j) => (j === i ? { ...x, amount } : x)) })} />
            <Button size="icon" variant="ghost" aria-label="ลบบรรทัด" onClick={() => set({ others: form.others.filter((_, j) => j !== i) })}>
              <Trash2 className="text-muted-foreground" />
            </Button>
          </div>
        </div>
      ))}
    </div>
  )

  const sideBox = (label: string, tone: 'dr' | 'cr', children: ReactNode) => (
    <div className="rounded-xl border border-border">
      <div className={cn('flex items-center gap-2 border-b border-border px-4 py-2 text-[12.5px] font-semibold', tone === 'dr' ? 'text-primary' : 'text-gold')}>
        <span className={cn('size-1.5 rounded-full', tone === 'dr' ? 'bg-primary' : 'bg-gold')} />
        {label}
      </div>
      <div className="flex flex-col gap-3 p-4">{children}</div>
    </div>
  )

  const rate = discountRate(form.terms || party?.terms)

  const receiptForm = (
    <>
      <Field label="เลขที่ใบสำคัญรับ">
        <Input value={form.docNo} onChange={(e) => set({ docNo: e.target.value })} placeholder="เช่น RV-001" />
      </Field>
      {sideBox('ด้านเดบิต', 'dr', (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="เงินสด (101)">
            <div className="flex gap-1.5">
              <MoneyInput value={form.cash} onChange={(cash) => set({ cash })} />
              <Button size="icon" variant="outline" title="เติมเงินสดให้สมดุล" aria-label="เติมเงินสดให้สมดุล"
                onClick={() => set({ cash: money(Math.max(0, sums.cr - safeSatang(form.discount))) })}>
                <Wand2 />
              </Button>
            </div>
          </Field>
          <Field label="ส่วนลดจ่าย (403)">
            <MoneyInput value={form.discount} onChange={(discount) => set({ discount })} />
          </Field>
        </div>
      ))}
      {sideBox('ด้านเครดิต', 'cr', (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_150px]">
            <Field label="ลูกหนี้ (รับชำระหนี้)">
              <Combobox options={partyOptions('debtor')} value={form.partyId} onChange={(partyId) => set({ partyId })} placeholder="เลือกลูกหนี้" invalid={submitted && !!form.ar && !form.partyId} />
            </Field>
            <Field label="ลูกหนี้การค้า (102)">
              <MoneyInput value={form.ar} onChange={(ar) => set({ ar })} />
            </Field>
          </div>
          {rate !== null && safeSatang(form.ar) > 0 && (
            <Button size="sm" variant="soft" className="self-start" onClick={() => {
              const ar = safeSatang(form.ar)
              const disc = Math.round((ar * rate) / 100)
              const others = form.others.reduce((s, o) => s + safeSatang(o.amount), 0)
              set({ discount: money(disc), cash: money(ar - disc + safeSatang(form.sales) + others) })
            }}>
              <Calculator /> คำนวณส่วนลด {rate}% ({money(Math.round((safeSatang(form.ar) * rate) / 100))})
            </Button>
          )}
          <Field label="ขาย (401) — ขายสินค้าเป็นเงินสด">
            <MoneyInput value={form.sales} onChange={(sales) => set({ sales })} />
          </Field>
          {othersBlock('cr')}
        </>
      ))}
    </>
  )

  const paymentForm = (
    <>
      <Field label="เลขที่ใบสำคัญจ่าย">
        <Input value={form.docNo} onChange={(e) => set({ docNo: e.target.value })} placeholder="เช่น PV-001" />
      </Field>
      {sideBox('ด้านเดบิต', 'dr', (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_150px]">
            <Field label="เจ้าหนี้ (จ่ายชำระหนี้)">
              <Combobox options={partyOptions('creditor')} value={form.partyId} onChange={(partyId) => set({ partyId })} placeholder="เลือกเจ้าหนี้" invalid={submitted && !!form.ap && !form.partyId} />
            </Field>
            <Field label="เจ้าหนี้การค้า (201)">
              <MoneyInput value={form.ap} onChange={(ap) => set({ ap })} />
            </Field>
          </div>
          {rate !== null && safeSatang(form.ap) > 0 && (
            <Button size="sm" variant="soft" className="self-start" onClick={() => {
              const ap = safeSatang(form.ap)
              const disc = Math.round((ap * rate) / 100)
              const others = form.others.reduce((s, o) => s + safeSatang(o.amount), 0)
              set({ discount: money(disc), cash: money(ap - disc + safeSatang(form.purchase) + others) })
            }}>
              <Calculator /> คำนวณส่วนลด {rate}% ({money(Math.round((safeSatang(form.ap) * rate) / 100))})
            </Button>
          )}
          <Field label="ซื้อ (501) — ซื้อสินค้าเป็นเงินสด">
            <MoneyInput value={form.purchase} onChange={(purchase) => set({ purchase })} />
          </Field>
          {othersBlock('dr')}
        </>
      ))}
      {sideBox('ด้านเครดิต', 'cr', (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="ส่วนลดรับ (503)">
            <MoneyInput value={form.discount} onChange={(discount) => set({ discount })} />
          </Field>
          <Field label="เงินสด (101)">
            <div className="flex gap-1.5">
              <MoneyInput value={form.cash} onChange={(cash) => set({ cash })} />
              <Button size="icon" variant="outline" title="เติมเงินสดให้สมดุล" aria-label="เติมเงินสดให้สมดุล"
                onClick={() => set({ cash: money(Math.max(0, sums.dr - safeSatang(form.discount))) })}>
                <Wand2 />
              </Button>
            </div>
          </Field>
        </div>
      ))}
    </>
  )

  const generalForm = (
    <>
      <Field label="เลขที่เอกสาร">
        <Input value={form.docNo} onChange={(e) => set({ docNo: e.target.value })} placeholder="เช่น JV-001" />
      </Field>
      <div className="rounded-xl border border-border">
        <div className="hidden grid-cols-[1fr_124px_124px_36px] gap-2 border-b border-border bg-muted/40 px-3 py-2 text-[12px] font-semibold text-muted-foreground sm:grid">
          <span>ชื่อบัญชี</span>
          <span className="text-right">เดบิต</span>
          <span className="text-right">เครดิต</span>
          <span />
        </div>
        <div className="flex flex-col gap-3 p-3 sm:gap-2">
          {form.lines.map((r, i) => {
            const isControl = r.account === ACC.AR || r.account === ACC.AP
            const upd = (p: Partial<typeof r>) => set({ lines: form.lines.map((x, j) => (j === i ? { ...x, ...p } : x)) })
            return (
              <div key={i} className="flex flex-col gap-2 rounded-lg border border-border/70 p-2.5 sm:gap-1.5 sm:border-0 sm:p-0">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_124px_124px_36px]">
                  <Combobox options={accountOptions()} value={r.account} onChange={(account) => upd({ account, partyId: '' })} placeholder="เลือกบัญชี" />
                  <div className="grid grid-cols-[1fr_1fr_auto] gap-2 sm:contents">
                    <MoneyInput id={`gen-dr-${i}`} name={`gen-dr-${i}`} aria-label={`เดบิตบรรทัด ${i + 1}`} placeholder="เดบิต 0.00" value={r.dr} onChange={(dr) => upd({ dr })} />
                    <MoneyInput id={`gen-cr-${i}`} name={`gen-cr-${i}`} aria-label={`เครดิตบรรทัด ${i + 1}`} placeholder="เครดิต 0.00" value={r.cr} onChange={(cr) => upd({ cr })} />
                    <Button size="icon" variant="ghost" aria-label="ลบบรรทัด" disabled={form.lines.length <= 2}
                      onClick={() => set({ lines: form.lines.filter((_, j) => j !== i) })}>
                      <Trash2 className="text-muted-foreground" />
                    </Button>
                  </div>
                </div>
                {isControl && (
                  <div className="grid grid-cols-1 items-center gap-1.5 sm:ml-4 sm:grid-cols-[auto_minmax(0,220px)] sm:gap-2">
                    <span className="text-[12px] text-muted-foreground">↳ {r.account === ACC.AR ? 'ลูกหนี้' : 'เจ้าหนี้'}</span>
                    <Combobox
                      options={partyOptions(r.account === ACC.AR ? 'debtor' : 'creditor')}
                      value={r.partyId}
                      onChange={(partyId) => upd({ partyId })}
                      placeholder="เลือกชื่อ (ผ่านบัญชีย่อย)"
                      invalid={submitted && !r.partyId}
                    />
                  </div>
                )}
              </div>
            )
          })}
          <Button size="sm" variant="ghost" className="self-start" onClick={() => set({ lines: [...form.lines, { account: '', dr: '', cr: '', partyId: '' }] })}>
            <Plus /> เพิ่มบรรทัด
          </Button>
        </div>
      </div>
    </>
  )

  const body = {
    purchase: creditOrDebitBook('creditor'),
    sales: creditOrDebitBook('debtor'),
    receipt: receiptForm,
    payment: paymentForm,
    general: generalForm,
  }[book]

  const previewLines = draft.lines.filter((l) => (l.dr || l.cr) && l.account)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <SheetContent
        className="max-w-[640px]"
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault()
            save()
          }
        }}
      >
        <DialogHeader>
          <div className="flex items-center gap-2 text-[12.5px] font-medium" style={{ color: meta.color }}>
            <BookDot book={book} /> {meta.name}
          </div>
          <DialogTitle>{editing ? 'แก้ไขรายการ' : 'บันทึกรายการใหม่'}</DialogTitle>
          <DialogDescription>{meta.description}</DialogDescription>
        </DialogHeader>

        <DialogBody className="flex flex-col gap-5">
          <Field label="วันที่" hint={`งวดบัญชี ${dateShort(company.periodStart)} ถึง ${dateShort(company.periodEnd)}`}>
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              <Input type="date" value={form.date} min={company.periodStart} max={company.periodEnd} onChange={(e) => set({ date: e.target.value })} className="w-full min-w-0 sm:w-48" />
              {form.date && (
                <span className="rounded-md bg-muted px-2.5 py-1 text-[12.5px] font-medium text-foreground">
                  พ.ศ. {dateShort(form.date)}
                </span>
              )}
            </div>
          </Field>

          {body}

          <Field label={book === 'general' ? 'คำอธิบายรายการ (จำเป็น)' : 'คำอธิบายรายการ'}>
            <Input value={form.memo} onChange={(e) => set({ memo: e.target.value })} placeholder="เช่น ส่งคืนสินค้าชำรุด" />
          </Field>

          {/* ผลการบันทึกบัญชี */}
          <div className="rounded-xl border border-border">
            <div className="border-b border-border px-4 py-2 text-[12.5px] font-semibold text-muted-foreground">ผลการบันทึกบัญชี</div>
            {previewLines.length === 0 ? (
              <p className="px-4 py-4 text-[13px] text-muted-foreground">กรอกจำนวนเงินเพื่อดูการบันทึกเดบิต/เครดิต</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-[13px] sm:text-[13.5px]">
                  <tbody>
                    {[...previewLines].sort((a, b) => (b.dr ? 1 : 0) - (a.dr ? 1 : 0)).map((l, i) => (
                      <tr key={i} className="border-b border-border last:border-0">
                        <td className={cn('px-3 py-2 sm:px-4', l.cr ? 'pl-6 sm:pl-10' : '')}>
                          <span className="mr-1.5 font-mono text-[11.5px] text-muted-foreground sm:mr-2 sm:text-[12px]">{l.account}</span>
                          {accountName(accounts, l.account)}
                          {l.partyId && <span className="text-muted-foreground"> – {parties.find((p) => p.id === l.partyId)?.name}</span>}
                        </td>
                        <td className="num w-20 px-2.5 py-2 sm:w-32 sm:px-4">{moneyBlank(Number.isNaN(l.dr) ? 0 : l.dr)}</td>
                        <td className="num w-20 px-2.5 py-2 sm:w-32 sm:px-4">{moneyBlank(Number.isNaN(l.cr) ? 0 : l.cr)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <BalanceMeter dr={sums.dr} cr={sums.cr} />

          {submitted && result.errors.length > 0 && (
            <Banner level="error" title="ยังบันทึกไม่ได้">
              <ul className="list-disc pl-4">
                {result.errors.map((e, i) => (
                  <li key={i}>
                    <span className="font-mono text-[11px] opacity-70">{e.code}</span> {e.message}
                  </li>
                ))}
              </ul>
            </Banner>
          )}
          {result.warnings.length > 0 && (
            <Banner level="warning" title="โหมดทดสอบ: รายการนี้ไม่สมดุล" code="V-01">
              {result.warnings[0].message} — ระบบจะบันทึกเป็น "รายการทดสอบ" เพื่อสาธิตการแจ้งเตือนในงบทดลอง
            </Banner>
          )}
        </DialogBody>

        <DialogFooter className="justify-between">
          <span className="hidden items-center gap-1.5 text-[12px] text-muted-foreground sm:flex">
            <Kbd>Ctrl</Kbd>+<Kbd><CornerDownLeft className="size-3" /></Kbd> เพื่อบันทึก
          </span>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>ยกเลิก</Button>
            <Button onClick={save}>{editing ? 'บันทึกการแก้ไข' : 'บันทึกและผ่านรายการ'}</Button>
          </div>
        </DialogFooter>
      </SheetContent>
    </Dialog>
  )
}
