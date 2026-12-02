import { Printer, Truck, Users } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { Banner, DocHeader, EmptyState, PageHeader, PrintDocFooter } from '@/components/common'
import { RunningLedger } from '@/components/ledger/LedgerViews'
import { Button } from '@/components/ui/button'
import { Badge, Card, CardHeader, CardTitle } from '@/components/ui/primitives'
import { useLedger } from '@/hooks/useLedger'
import { ACC, type PartyKind } from '@/lib/accounting'
import { money, monthLong } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useBooks } from '@/store/useBooks'

export function SubLedgerPage() {
  const { kind: kindParam } = useParams()
  const company = useBooks((s) => s.company)
  const { arSub, apSub, ar, ap } = useLedger()
  const [selected, setSelected] = useState<string | null>(null)
  if (kindParam !== 'debtor' && kindParam !== 'creditor') return <Navigate to="/dashboard" replace />
  const kind = kindParam as PartyKind
  const isAR = kind === 'debtor'
  const sub = isAR ? arSub : apSub
  const rec = isAR ? ar : ap
  const control = isAR ? ACC.AR : ACC.AP
  const label = isAR ? 'ลูกหนี้' : 'เจ้าหนี้'
  const list = rec.parties
  const current = list.find((p) => p.party.id === selected) ?? list.find((p) => sub[p.party.id]?.length) ?? list[0]

  return (
    <>
      <div className="no-print mb-5 inline-flex items-center gap-1 rounded-full border border-border bg-card p-1 shadow-2xs">
        <Link
          to="/sub/debtor"
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition',
            isAR ? 'bg-primary text-primary-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <Users className="size-3.5" /> ลูกหนี้รายตัว
        </Link>
        <Link
          to="/sub/creditor"
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition',
            !isAR ? 'bg-primary text-primary-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <Truck className="size-3.5" /> เจ้าหนี้รายตัว
        </Link>
      </div>

      <PageHeader
        eyebrow={<>{isAR ? <Users className="size-3.5" /> : <Truck className="size-3.5" />} บัญชีแยกประเภทย่อย</>}
        title={`บัญชีแยกประเภทย่อย${label}`}
        description={`ผ่านรายการรายตัวตามวันที่จากสมุดรายวัน${isAR ? 'ขาย รับเงิน และทั่วไป' : 'ซื้อ จ่ายเงิน และทั่วไป'} · บัญชีคุม ${control} ${isAR ? 'ลูกหนี้การค้า' : 'เจ้าหนี้การค้า'}`}
        actions={<Button variant="outline" onClick={() => window.print()}><Printer /> พิมพ์</Button>}
      />
      <DocHeader className="print-only mb-6" title={`บัญชีแยกประเภทย่อย${label}`} subtitle={`ประจำเดือน ${monthLong(company.periodStart)}`} />

      <div className="no-print mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {list.map(({ party, balance }) => {
          const active = current?.party.id === party.id
          const count = sub[party.id]?.length ?? 0
          return (
            <button
              key={party.id}
              onClick={() => setSelected(party.id)}
              className={cn(
                'no-print rounded-xl border bg-card p-4 text-left shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-all hover:border-border-strong',
                active ? 'border-primary ring-3 ring-primary/10' : 'border-border',
              )}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[12px] text-muted-foreground">{party.id}</span>
                {count === 0 ? <Badge>ไม่มีรายการ</Badge> : balance === 0 ? <Badge tone="success">ชำระครบ</Badge> : <Badge tone={isAR ? 'primary' : 'warning'}>{isAR ? 'ค้างรับ' : 'ค้างจ่าย'}</Badge>}
              </div>
              <div className="mt-1 truncate text-[14px] font-medium">{party.name}</div>
              <div className="num mt-2 text-left text-[20px] font-semibold">{money(balance)}</div>
              <div className="text-[12px] text-muted-foreground">เงื่อนไข {party.terms} · {count} รายการ</div>
            </button>
          )
        })}
      </div>

      <div className="no-print grid gap-6 xl:grid-cols-[1fr_380px]">
        <Card className="min-w-0 overflow-hidden">
          <CardHeader>
            <div>
              <CardTitle className="doc-title text-[16px]">{current?.party.name ?? '-'}</CardTitle>
              <p className="text-[12.5px] text-muted-foreground">รหัส {current?.party.id} · เงื่อนไข {current?.party.terms}</p>
            </div>
          </CardHeader>
          <div className="p-3.5 sm:p-5">
            {current && sub[current.party.id]?.length ? (
              <RunningLedger postings={sub[current.party.id]} normal={isAR ? 'dr' : 'cr'} />
            ) : (
              <EmptyState icon={isAR ? Users : Truck} title={`ยังไม่มีรายการของ${label}รายนี้`} />
            )}
          </div>
        </Card>

        <Card className="h-fit min-w-0 overflow-hidden">
          <CardHeader>
            <CardTitle>เทียบบัญชีย่อยกับบัญชีคุม</CardTitle>
          </CardHeader>
          <div className="overflow-x-auto">
          <table className="ledger">
            <thead>
              <tr>
                <th>{label}</th>
                <th className="num">ยอดคงเหลือ</th>
              </tr>
            </thead>
            <tbody>
              {list.map(({ party, balance }) => (
                <tr key={party.id}>
                  <td><span className="mr-2 font-mono text-[12px] text-muted-foreground">{party.id}</span>{party.name}</td>
                  <td className="num">{money(balance)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>รวมบัญชีย่อย</td>
                <td className="num"><div className="grand py-0.5">{money(rec.subTotal)}</div></td>
              </tr>
              <tr>
                <td className="font-normal text-muted-foreground">บัญชีคุม {control}</td>
                <td className="num font-normal">{money(rec.control)}</td>
              </tr>
            </tfoot>
          </table>
          </div>
          <div className="p-4">
            {rec.ok ? (
              <Banner level="ok" title="ตรงกัน">
                ยอดรวมบัญชีย่อย{label}เท่ากับบัญชีคุม
              </Banner>
            ) : (
              <Banner level="warning" code={isAR ? 'W-02' : 'W-03'} title={`ไม่ตรงกัน ผลต่าง ${money(Math.abs(rec.diff))} บาท`}>
                ตรวจสอบรายการที่ใช้บัญชี {control} โดยไม่ระบุชื่อ{label}
              </Banner>
            )}
          </div>
        </Card>
      </div>

      {/* รูปแบบพิมพ์ A4 อย่างเป็นทางการ: พิมพ์ครบทุกราย + ตารางเทียบบัญชีคุมแบบสะอาดไร้กรอบเงา */}
      <div className="print-only">
        {list.map(({ party }) => {
          const rows = sub[party.id] ?? []
          if (!rows.length) return null
          return (
            <div key={party.id} className="print-avoid-break mb-5">
              <div className="mb-1 flex items-baseline justify-between gap-2">
                <div className="doc-title text-[11.5pt] font-semibold text-black">{party.name}</div>
                <div className="text-[9.5pt] text-[#333]">รหัส {party.id} · เงื่อนไข {party.terms}</div>
              </div>
              <RunningLedger postings={rows} normal={isAR ? 'dr' : 'cr'} />
            </div>
          )
        })}

        <div className="print-avoid-break mt-6">
          <div className="doc-title mb-1.5 text-[11.5pt] font-semibold text-black">
            ตารางเทียบบัญชีย่อย{label}กับบัญชีคุม ({control})
          </div>
          <table className="ledger print-taccount no-sticky">
            <thead>
              <tr>
                <th>รหัส / ชื่อ{label}</th>
                <th className="num w-40">ยอดคงเหลือ (บาท)</th>
              </tr>
            </thead>
            <tbody>
              {list.map(({ party, balance }) => (
                <tr key={party.id}>
                  <td><span className="mr-2 font-mono">{party.id}</span>{party.name}</td>
                  <td className="num">{money(balance)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td className="font-semibold">รวมบัญชีย่อย{label}</td>
                <td className="num"><div className="grand py-0.5 font-semibold">{money(rec.subTotal)}</div></td>
              </tr>
              <tr>
                <td>ยอดบัญชีคุม {control} ({isAR ? 'ลูกหนี้การค้า' : 'เจ้าหนี้การค้า'})</td>
                <td className="num">{money(rec.control)}</td>
              </tr>
            </tfoot>
          </table>
          <div className="mt-2 text-[9.5pt] font-semibold text-black">
            {rec.ok
              ? `ผลการตรวจสอบ: ✓ ตรงกัน — ยอดรวมบัญชีย่อย${label}เท่ากับบัญชีคุม ${control} (${money(rec.control)} บาท)`
              : `ผลการตรวจสอบ (${isAR ? 'W-02' : 'W-03'}): ✗ ไม่ตรงกัน ผลต่าง ${money(Math.abs(rec.diff))} บาท`}
          </div>
        </div>
        <PrintDocFooter />
      </div>
    </>
  )
}
