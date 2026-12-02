import { BookOpen, Columns2, Layers, Printer, Rows3 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { DocHeader, EmptyState, PageHeader, PrintDocFooter } from '@/components/common'
import { RunningLedger, TAccount } from '@/components/ledger/LedgerViews'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/controls'
import { Card } from '@/components/ui/primitives'
import { useLedger } from '@/hooks/useLedger'
import { ACCOUNT_TYPE_LABEL, balanceOf, type Account } from '@/lib/accounting'
import { money, monthLong } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useBooks } from '@/store/useBooks'

export function LedgerPage() {
  const { code } = useParams()
  const navigate = useNavigate()
  const accounts = useBooks((s) => s.accounts)
  const company = useBooks((s) => s.company)
  const { gl } = useLedger()
  const [view, setView] = useState<'t' | 'running'>('t')
  const [showAll, setShowAll] = useState(false)

  const used = accounts.filter((a) => gl[a.code]?.length)
  const unknown = Object.keys(gl).filter((c) => !accounts.some((a) => a.code === c))
  const selected = code && gl[code] ? code : (used[0]?.code ?? unknown[0])
  const groups = (Object.keys(ACCOUNT_TYPE_LABEL) as Account['type'][])
    .map((t) => ({ t, list: used.filter((a) => a.type === t) }))
    .filter((g) => g.list.length)

  const render = (c: string) => {
    const acc = accounts.find((a) => a.code === c)
    const title = acc?.name ?? `(ไม่พบบัญชี ${c})`
    return view === 't' ? (
      <TAccount key={c} title={title} code={c} postings={gl[c] ?? []} normal={acc?.normal} />
    ) : (
      <div key={c} className="print-avoid-break">
        <div className="mb-2 flex items-baseline justify-between px-1 print:mb-1 print:px-0">
          <div className="doc-title text-[16px] font-semibold print:text-[11.5pt]">{title}</div>
          <span className="font-mono text-[13px] text-muted-foreground print:text-[9.5pt] print:text-black">เลขที่ {c}</span>
        </div>
        <RunningLedger postings={gl[c] ?? []} normal={acc?.normal} />
      </div>
    )
  }

  return (
    <>
      <PageHeader
        eyebrow={<><Layers className="size-3.5" /> บัญชีแยกประเภท</>}
        title="บัญชีแยกประเภททั่วไป"
        description="ผ่านรายการอัตโนมัติจากสมุดรายวันทั้ง 5 เล่ม — คลิกหน้าบัญชีเพื่อไปยังรายการต้นทาง"
        actions={
          <>
            <Tabs value={view} onValueChange={(v) => setView(v as 't' | 'running')}>
              <TabsList>
                <TabsTrigger value="t"><Columns2 className="size-3.5" /> แบบตัว T</TabsTrigger>
                <TabsTrigger value="running"><Rows3 className="size-3.5" /> แบบ 3 ช่อง</TabsTrigger>
              </TabsList>
            </Tabs>
            <Button variant={showAll ? 'soft' : 'outline'} onClick={() => setShowAll((s) => !s)}>
              {showAll ? 'แสดงทีละบัญชี' : 'แสดงทุกบัญชี'}
            </Button>
            <Button variant="outline" onClick={() => window.print()}><Printer /> พิมพ์</Button>
          </>
        }
      />
      <DocHeader className="print-only mb-3" title="บัญชีแยกประเภททั่วไป" subtitle={`ประจำเดือน ${monthLong(company.periodStart)}`} />

      {used.length === 0 && unknown.length === 0 ? (
        <Card>
          <EmptyState icon={BookOpen} title="ยังไม่มีบัญชีที่มีการเคลื่อนไหว" description="บันทึกรายการในสมุดรายวัน หรือโหลดรายการค้าตัวอย่าง ระบบจะผ่านรายการมาที่นี่โดยอัตโนมัติ" />
        </Card>
      ) : (
        <div className="print-block grid gap-5 xl:grid-cols-[260px_1fr] xl:gap-6">
          {/* แถบเลือกบัญชีแนวนอนสำหรับมือถือและ iPad */}
          <div className="no-scrollbar no-print -mx-3.5 flex items-center gap-2 overflow-x-auto px-3.5 sm:mx-0 sm:px-0 xl:hidden">
            {used.map((a) => {
              const active = !showAll && a.code === selected
              return (
                <button
                  key={a.code}
                  type="button"
                  onClick={() => {
                    if (showAll) document.getElementById(`acc-${a.code}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                    else navigate(`/ledger/${a.code}`)
                  }}
                  className={cn(
                    'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12.5px] font-medium transition-colors',
                    active
                      ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                      : 'border-border bg-card text-muted-foreground hover:text-foreground',
                  )}
                >
                  <span className="font-mono text-[11px] opacity-80">{a.code}</span>
                  <span>{a.name}</span>
                </button>
              )
            })}
          </div>

          <Card className="no-print hidden h-fit overflow-hidden xl:sticky xl:top-24 xl:block">
            <div className="border-b border-border px-4 py-3 text-[13px] font-semibold">บัญชีที่มีการเคลื่อนไหว ({used.length})</div>
            <div className="max-h-[70vh] overflow-y-auto p-2">
              {groups.map((g) => (
                <div key={g.t} className="mb-2">
                  <div className="px-2 py-1 text-[11.5px] font-semibold text-muted-foreground">{ACCOUNT_TYPE_LABEL[g.t]}</div>
                  {g.list.map((a) => {
                    const bal = balanceOf(gl[a.code])
                    const active = !showAll && a.code === selected
                    return (
                      <button
                        key={a.code}
                        onClick={() => {
                          if (showAll) document.getElementById(`acc-${a.code}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                          else navigate(`/ledger/${a.code}`)
                        }}
                        className={cn(
                          'flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] transition-colors',
                          active ? 'bg-primary-soft text-primary' : 'hover:bg-muted',
                        )}
                      >
                        <span className="w-8 font-mono text-[11.5px] text-muted-foreground">{a.code}</span>
                        <span className="min-w-0 flex-1 truncate">{a.name}</span>
                        <span className="num text-[12px] text-muted-foreground">{money(Math.abs(bal))}</span>
                      </button>
                    )
                  })}
                </div>
              ))}
            </div>
          </Card>

          <Card className="print-plain min-w-0 p-3.5 sm:p-5">
            {showAll ? (
              <div className="flex flex-col gap-8 print:block">
                {[...used.map((a) => a.code), ...unknown].map((c) => (
                  <div id={`acc-${c}`} key={c} className="print-avoid-break scroll-mt-24 print:mb-3">{render(c)}</div>
                ))}
              </div>
            ) : (
              selected && render(selected)
            )}
          </Card>
        </div>
      )}
      <PrintDocFooter />
    </>
  )
}
