import { Link } from 'react-router-dom'
import type { Posting, Side } from '@/lib/accounting'
import { dateShort, money, moneyBlank } from '@/lib/format'
import { cn } from '@/lib/utils'

function RefLink({ p }: { p: Posting }) {
  const to = p.entryId ? `/journal/${p.book}?entry=${p.entryId}` : `/journal/${p.book}`
  return (
    <Link to={to} className="font-mono text-[12.5px] text-primary underline-offset-2 hover:underline" title="ไปยังรายการต้นทาง">
      {p.ref}
    </Link>
  )
}

/** บัญชีแยกประเภทแบบตัว T ตามตำรา (เดบิตซ้าย / เครดิตขวา) */
export function TAccount({ title, code, postings, normal }: { title: string; code: string; postings: Posting[]; normal?: Side }) {
  const drs = postings.filter((p) => p.dr > 0)
  const crs = postings.filter((p) => p.cr > 0)
  const totalDr = drs.reduce((s, p) => s + p.dr, 0)
  const totalCr = crs.reduce((s, p) => s + p.cr, 0)
  const bal = totalDr - totalCr
  const needBalancing = drs.length > 0 && crs.length > 0
  const lastDate = postings.reduce((m, p) => (p.date > m ? p.date : m), '')
  type Row = { p?: Posting; carry?: number }
  const left: Row[] = drs.map((p) => ({ p }))
  const right: Row[] = crs.map((p) => ({ p }))
  if (needBalancing && bal !== 0) (bal > 0 ? right : left).push({ carry: Math.abs(bal) })
  const n = Math.max(left.length, right.length)
  const grand = needBalancing ? Math.max(totalDr, totalCr) : null

  const cells = (r: Row | undefined, side: 'dr' | 'cr') => {
    const first = side === 'cr' ? 't-divider vline border-l-2! border-l-foreground/60!' : ''
    if (!r) return (<><td className={first} /><td /><td /><td /></>)
    if (r.carry !== undefined)
      return (
        <>
          <td className={cn(first, 'whitespace-nowrap')}>{dateShort(lastDate)}</td>
          <td className="font-medium">ยอดยกไป</td>
          <td className="text-center text-muted-foreground">✓</td>
          <td className="num font-medium">{money(r.carry)}</td>
        </>
      )
    const p = r.p!
    return (
      <>
        <td className={cn(first, 'whitespace-nowrap')}>{dateShort(p.date)}</td>
        <td>
          <span title={p.memo}>{p.description}</span>
        </td>
        <td className="text-center"><RefLink p={p} /></td>
        <td className="num">{money(side === 'dr' ? p.dr : p.cr)}</td>
      </>
    )
  }

  return (
    <div className="print-avoid-break">
      <div className="mb-2 flex items-baseline justify-between gap-3 px-1 print:mb-1 print:px-0">
        <div className="doc-title text-[16px] font-semibold print:text-[11.5pt]">
          {title}
        </div>
        <div className="flex items-center gap-3 text-[13px] print:gap-2 print:text-[9.5pt]">
          <span className="text-muted-foreground print:text-black">เลขที่ <b className="font-mono text-foreground">{code}</b></span>
          <span className={cn('rounded-md px-2 py-0.5 font-medium print:rounded-none print:border print:border-black/40 print:bg-white print:px-1.5 print:py-0 print:text-black', bal === 0 ? 'bg-muted text-muted-foreground' : normal && (bal > 0 ? 'dr' : 'cr') !== normal ? 'bg-warning-soft text-warning' : 'bg-primary-soft text-primary')}>
            คงเหลือ {money(Math.abs(bal))} {bal > 0 ? 'Dr' : bal < 0 ? 'Cr' : ''}
          </span>
        </div>
      </div>
      <div className="print-table-wrap overflow-x-auto rounded-xl border border-border">
        <table className="ledger print-taccount no-sticky">
          <thead>
            <tr>
              <th className="w-24 print:w-[13%]">วัน เดือน ปี</th>
              <th className="print:w-[21%]">รายการ</th>
              <th className="w-16 text-center print:w-[6%]">หน้า</th>
              <th className="num w-32 text-primary! print:w-[10%]">เดบิต</th>
              <th className="t-divider vline w-24 border-l-2! border-l-foreground/60! print:w-[13%]">วัน เดือน ปี</th>
              <th className="print:w-[21%]">รายการ</th>
              <th className="w-16 text-center print:w-[6%]">หน้า</th>
              <th className="num w-32 text-gold! print:w-[10%]">เครดิต</th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: n }, (_, i) => (
              <tr key={i}>
                {cells(left[i], 'dr')}
                {cells(right[i], 'cr')}
              </tr>
            ))}
          </tbody>
          {grand !== null ? (
            <tfoot>
              <tr>
                <td colSpan={3} />
                <td className="num"><div className="grand py-0.5">{money(grand)}</div></td>
                <td colSpan={3} className="t-divider vline border-l-2! border-l-foreground/60!" />
                <td className="num"><div className="grand py-0.5">{money(grand)}</div></td>
              </tr>
            </tfoot>
          ) : (drs.length > 1 || crs.length > 1) && (
            <tfoot>
              <tr>
                <td colSpan={3} />
                <td className="num">{drs.length > 1 && <div className="grand py-0.5">{money(totalDr)}</div>}</td>
                <td colSpan={3} className="t-divider vline border-l-2! border-l-foreground/60!" />
                <td className="num">{crs.length > 1 && <div className="grand py-0.5">{money(totalCr)}</div>}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  )
}

/** บัญชีแบบ 3 ช่อง (เดบิต เครดิต คงเหลือ) */
export function RunningLedger({ postings, normal = 'dr' }: { postings: Posting[]; normal?: Side }) {
  let bal = 0
  return (
    <div className="print-table-wrap overflow-x-auto rounded-xl border border-border">
      <table className="ledger print-taccount no-sticky">
        <thead>
          <tr>
            <th className="w-28">วัน เดือน ปี</th>
            <th>รายการ</th>
            <th className="w-20 text-center">หน้าบัญชี</th>
            <th className="num w-32">เดบิต</th>
            <th className="num w-32">เครดิต</th>
            <th className="num w-40">คงเหลือ</th>
          </tr>
        </thead>
        <tbody>
          {postings.map((p) => {
            bal += p.dr - p.cr
            const shown = normal === 'dr' ? bal : -bal
            return (
              <tr key={p.key}>
                <td className="whitespace-nowrap">{dateShort(p.date)}</td>
                <td>
                  {p.description}
                  {p.kind === 'total' && <span className="ml-2 rounded bg-gold-soft px-1.5 py-px text-[11px] text-gold">ยอดรวม</span>}
                </td>
                <td className="text-center"><RefLink p={p} /></td>
                <td className="num">{moneyBlank(p.dr)}</td>
                <td className="num">{moneyBlank(p.cr)}</td>
                <td className={cn('num font-medium', shown < 0 && 'text-warning')}>
                  {money(Math.abs(bal))} <span className="text-[11px] text-muted-foreground">{bal > 0 ? 'Dr' : bal < 0 ? 'Cr' : ''}</span>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
