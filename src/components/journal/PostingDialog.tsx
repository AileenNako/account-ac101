import { ArrowRight, BookOpen, Layers, Users } from 'lucide-react'
import type { ReactNode } from 'react'
import { BookTag } from '@/components/common'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/primitives'
import { BOOKS, lastDayOfMonth, monthKey, traceEntry, type Entry } from '@/lib/accounting'
import { dateShort, money } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useBooks } from '@/store/useBooks'

function Side({ side }: { side: 'dr' | 'cr' }) {
  return (
    <span className={cn('w-12 shrink-0 text-[11.5px] font-semibold', side === 'dr' ? 'text-primary' : 'text-gold')}>
      {side === 'dr' ? 'เดบิต' : 'เครดิต'}
    </span>
  )
}

function Column({ step, icon: Icon, title, children }: { step: number; icon: typeof BookOpen; title: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col rounded-xl border border-border bg-card">
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <span className="grid size-6 place-items-center rounded-full bg-primary text-[12px] font-semibold text-primary-foreground">{step}</span>
        <Icon className="size-4 text-muted-foreground" />
        <span className="text-[13.5px] font-semibold">{title}</span>
      </div>
      <div className="flex flex-col gap-2 p-3">{children}</div>
    </div>
  )
}

export function PostingDialog({ entry, onOpenChange }: { entry: Entry | null; onOpenChange: (o: boolean) => void }) {
  const accounts = useBooks((s) => s.accounts)
  const parties = useBooks((s) => s.parties)
  const steps = entry ? traceEntry(entry, accounts, parties) : []
  const sorted = [...steps].sort((a, b) => (a.side === b.side ? 0 : a.side === 'dr' ? -1 : 1))
  const subSteps = sorted.filter((s) => s.party)
  const meta = entry ? BOOKS[entry.book] : null
  const monthEnd = entry ? dateShort(lastDayOfMonth(monthKey(entry.date))) : ''

  return (
    <Dialog open={!!entry} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl">
        {entry && meta && (
          <>
            <DialogHeader>
              <div className="flex items-center gap-2">
                <BookTag book={entry.book} />
                <span className="text-[12.5px] text-muted-foreground">
                  {dateShort(entry.date)} · {entry.docNo || 'ไม่มีเลขที่เอกสาร'}
                </span>
              </div>
              <DialogTitle>การผ่านรายการอัตโนมัติ</DialogTitle>
              <DialogDescription>{entry.memo || meta.description}</DialogDescription>
            </DialogHeader>
            <DialogBody className="bg-muted/30">
              <div className="flex flex-col items-stretch gap-3 lg:flex-row">
                <Column step={1} icon={BookOpen} title={meta.name}>
                  {sorted.map((s, i) => (
                    <div key={i} className="flex items-center gap-2 rounded-lg bg-muted/50 px-3 py-2 text-[13px]">
                      <Side side={s.side} />
                      <span className="min-w-0 flex-1 truncate">{s.accountName}</span>
                      <span className="num font-medium">{money(s.amount)}</span>
                    </div>
                  ))}
                </Column>
                <ArrowRight className="mx-auto size-5 shrink-0 rotate-90 self-center text-muted-foreground lg:rotate-0" />
                <Column step={2} icon={Layers} title="บัญชีแยกประเภททั่วไป">
                  {sorted.map((s, i) => (
                    <div key={i} className="rounded-lg border border-border px-3 py-2 text-[13px]">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[12px] text-muted-foreground">{s.account}</span>
                        <span className="min-w-0 flex-1 truncate font-medium">{s.accountName}</span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <Side side={s.side} />
                        <span className="num font-medium">{money(s.amount)}</span>
                        <span className="flex-1" />
                        {s.mode === 'total' ? (
                          <Badge tone="gold">รวมในยอดสิ้นเดือน {monthEnd}</Badge>
                        ) : (
                          <Badge tone="primary">ผ่านรายตัว {dateShort(entry.date)}</Badge>
                        )}
                      </div>
                    </div>
                  ))}
                </Column>
                <ArrowRight className="mx-auto size-5 shrink-0 rotate-90 self-center text-muted-foreground lg:rotate-0" />
                <Column step={3} icon={Users} title="บัญชีแยกประเภทย่อย">
                  {subSteps.length === 0 ? (
                    <p className="px-1 py-3 text-[13px] text-muted-foreground">รายการนี้ไม่กระทบบัญชีลูกหนี้หรือเจ้าหนี้รายตัว</p>
                  ) : (
                    subSteps.map((s, i) => (
                      <div key={i} className="rounded-lg border border-border px-3 py-2 text-[13px]">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[12px] text-muted-foreground">{s.party!.id}</span>
                          <span className="min-w-0 flex-1 truncate font-medium">{s.party!.name}</span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <Side side={s.side} />
                          <span className="num font-medium">{money(s.amount)}</span>
                          <span className="flex-1" />
                          <Badge tone="primary">ผ่านรายตัว {dateShort(entry.date)}</Badge>
                        </div>
                      </div>
                    ))
                  )}
                </Column>
              </div>
              <div className="mt-4 rounded-xl border border-border bg-card p-4 text-[13px] leading-relaxed text-muted-foreground">
                <b className="text-foreground">หลักการ:</b>{' '}
                {entry.book === 'general'
                  ? 'สมุดรายวันทั่วไปผ่านรายการไปบัญชีแยกประเภททั่วไปทีละบรรทัดตามวันที่ของรายการ และบรรทัดที่ระบุชื่อลูกหนี้/เจ้าหนี้จะผ่านไปบัญชีย่อยด้วย'
                  : `ช่องเฉพาะของ${meta.name}จะรวมยอดทั้งเดือนแล้วผ่านไปบัญชีแยกประเภททั่วไปครั้งเดียว ณ วันสิ้นเดือน ส่วนช่องบัญชีอื่น ๆ และบัญชีย่อยลูกหนี้/เจ้าหนี้ผ่านรายตัวตามวันที่ของรายการ`}
              </div>
            </DialogBody>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
