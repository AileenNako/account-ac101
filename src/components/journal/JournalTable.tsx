import { Eye, MoreHorizontal, Pencil, Trash2 } from 'lucide-react'
import { Fragment, type ReactNode } from 'react'
import { Badge } from '@/components/ui/primitives'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/controls'
import { ACC, accountName, lastDayOfMonth, monthKey, type Book, type Column, type Entry } from '@/lib/accounting'
import { dateShort, moneyBlank, monthLong } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useBooks } from '@/store/useBooks'

interface Props {
  book: Book
  entries: Entry[]
  highlightId?: string | null
  onEdit: (e: Entry) => void
  onDelete: (e: Entry) => void
  onTrace: (e: Entry) => void
}

const col = (e: Entry, c: Column) => e.lines.filter((l) => l.column === c).reduce((s, l) => s + (l.dr || l.cr), 0)
const sum = (list: Entry[], c: Column) => list.reduce((s, e) => s + col(e, c), 0)

function RowActions({ entry, onEdit, onDelete, onTrace }: { entry: Entry } & Omit<Props, 'book' | 'entries' | 'highlightId'>) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="icon-sm" variant="ghost" aria-label="ตัวเลือกรายการ" className="no-print">
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => onTrace(entry)}>
          <Eye /> ดูการผ่านรายการ
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onEdit(entry)}>
          <Pencil /> แก้ไข
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem danger onSelect={() => onDelete(entry)}>
          <Trash2 /> ลบรายการ
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function byMonth(entries: Entry[]) {
  const map = new Map<string, Entry[]>()
  for (const e of entries) map.set(monthKey(e.date), [...(map.get(monthKey(e.date)) ?? []), e])
  return [...map.entries()]
}

function TestBadge({ e }: { e: Entry }) {
  return e.isTest ? <Badge tone="warning" className="ml-2">รายการทดสอบ</Badge> : null
}

const Ref = ({ children }: { children: ReactNode }) => <div className="num font-mono text-[11.5px] font-normal text-muted-foreground">{children}</div>

export function JournalTable(props: Props) {
  const { book, entries, highlightId } = props
  const accounts = useBooks((s) => s.accounts)
  const parties = useBooks((s) => s.parties)
  const partyName = (id?: string) => parties.find((p) => p.id === id)?.name ?? ''
  const rowCls = (e: Entry) => cn(e.isTest && 'is-test', e.id === highlightId && 'is-highlight')
  const actions = (e: Entry) => <RowActions entry={e} {...props} />

  if (book === 'purchase' || book === 'sales') {
    const c: Column = book === 'purchase' ? 'ap' : 'ar'
    return (
      <table className="ledger">
        <thead>
          <tr>
            <th className="w-28">วันที่</th>
            <th>เลขที่ใบกำกับสินค้า</th>
            <th>{book === 'purchase' ? 'ชื่อเจ้าหนี้' : 'ชื่อลูกหนี้'}</th>
            <th>เงื่อนไข</th>
            <th className="w-20 text-center">หน้าบัญชี</th>
            <th className="num w-40">จำนวนเงิน</th>
            <th className="no-print w-12" />
          </tr>
        </thead>
        {byMonth(entries).map(([ym, list]) => (
          <tbody key={ym}>
            {list.map((e) => {
              const line = e.lines.find((l) => l.column === c)
              return (
                <tr key={e.id} id={`entry-${e.id}`} className={rowCls(e)}>
                  <td className="whitespace-nowrap">{dateShort(e.date)}</td>
                  <td className="whitespace-nowrap font-mono text-[13px]">{e.docNo}</td>
                  <td>
                    {partyName(line?.partyId)}
                    <TestBadge e={e} />
                  </td>
                  <td className="whitespace-nowrap text-muted-foreground">{e.terms}</td>
                  <td className="text-center text-success">{line?.partyId ? '✓' : ''}</td>
                  <td className="num">{moneyBlank(col(e, c))}</td>
                  <td className="no-print py-1">{actions(e)}</td>
                </tr>
              )
            })}
            <tr>
              <td colSpan={5} className="font-semibold">
                รวม {dateShort(lastDayOfMonth(ym))}
                <span className="ml-2 font-normal text-muted-foreground">
                  เดบิต {book === 'purchase' ? 'ซื้อ' : 'ลูกหนี้การค้า'} / เครดิต {book === 'purchase' ? 'เจ้าหนี้การค้า' : 'ขาย'}
                </span>
              </td>
              <td className="num">
                <div className="grand py-0.5 font-semibold">{moneyBlank(sum(list, c))}</div>
                <Ref>{book === 'purchase' ? `(${ACC.PURCHASE}) / (${ACC.AP})` : `(${ACC.AR}) / (${ACC.SALES})`}</Ref>
              </td>
              <td className="no-print" />
            </tr>
          </tbody>
        ))}
      </table>
    )
  }

  if (book === 'receipt' || book === 'payment') {
    const isR = book === 'receipt'
    const special: { c: Column; label: string; code: string; side: 'dr' | 'cr' }[] = isR
      ? [
          { c: 'cash', label: 'เงินสด', code: ACC.CASH, side: 'dr' },
          { c: 'discAllowed', label: 'ส่วนลดจ่าย', code: ACC.DISC_ALLOWED, side: 'dr' },
          { c: 'ar', label: 'ลูกหนี้การค้า', code: ACC.AR, side: 'cr' },
          { c: 'sales', label: 'ขาย', code: ACC.SALES, side: 'cr' },
        ]
      : [
          { c: 'ap', label: 'เจ้าหนี้การค้า', code: ACC.AP, side: 'dr' },
          { c: 'purchase', label: 'ซื้อ', code: ACC.PURCHASE, side: 'dr' },
        ]
    const tail: typeof special = isR
      ? []
      : [
          { c: 'discReceived', label: 'ส่วนลดรับ', code: ACC.DISC_RECEIVED, side: 'cr' },
          { c: 'cash', label: 'เงินสด', code: ACC.CASH, side: 'cr' },
        ]
    const othersHead = (
      <>
        <th className="vline">ชื่อบัญชี</th>
        <th className="w-16 text-center">เลขที่</th>
        <th className="num">จำนวนเงิน</th>
      </>
    )
    const othersCells = (e: Entry) => {
      const os = e.lines.filter((l) => l.column === 'other')
      return (
        <>
          <td className="vline print-wrap min-w-36 whitespace-nowrap">{os.map((o, i) => <div key={i}>{accountName(accounts, o.account)}</div>)}</td>
          <td className="whitespace-nowrap text-center font-mono text-[12.5px] text-muted-foreground">{os.map((o, i) => <div key={i}>{o.account}</div>)}</td>
          <td className="num">{os.map((o, i) => <div key={i}>{moneyBlank(o.dr || o.cr)}</div>)}</td>
        </>
      )
    }
    const drCount = special.filter((s) => s.side === 'dr').length + (isR ? 0 : 3)
    const crCount = special.filter((s) => s.side === 'cr').length + (isR ? 3 : 0) + tail.length
    return (
      <table className="ledger no-sticky compact">
        <thead>
          <tr>
            <th rowSpan={2} className="whitespace-nowrap align-bottom">วันที่</th>
            <th rowSpan={2} className="whitespace-nowrap align-bottom">เลขที่</th>
            <th rowSpan={2} className="min-w-48 align-bottom">รายการ</th>
            <th rowSpan={2} className="w-14 text-center align-bottom">หน้าบัญชี</th>
            <th colSpan={drCount} className="vline text-center text-primary">เดบิต</th>
            <th colSpan={crCount} className="vline text-center text-gold">เครดิต</th>
            <th rowSpan={2} className="no-print sticky-act w-11" />
          </tr>
          <tr>
            {special.filter((s) => s.side === 'dr').map((s, i) => (
              <th key={s.c} className={cn('num', i === 0 && 'vline')}>{s.label}</th>
            ))}
            {!isR && othersHead}
            {special.filter((s) => s.side === 'cr').map((s, i) => (
              <th key={s.c} className={cn('num', i === 0 && 'vline')}>{s.label}</th>
            ))}
            {isR && othersHead}
            {tail.map((s, i) => (
              <th key={s.c} className={cn('num', i === 0 && 'vline')}>{s.label}</th>
            ))}
          </tr>
        </thead>
        {byMonth(entries).map(([ym, list]) => (
          <tbody key={ym}>
            {list.map((e) => {
              const pl = e.lines.find((l) => l.partyId)
              return (
                <tr key={e.id} id={`entry-${e.id}`} className={rowCls(e)}>
                  <td className="whitespace-nowrap">{dateShort(e.date)}</td>
                  <td className="whitespace-nowrap font-mono text-[12.5px]">{e.docNo}</td>
                  <td>
                    <div>{pl ? partyName(pl.partyId) : e.memo}<TestBadge e={e} /></div>
                    {pl && e.memo && <div className="text-[12px] text-muted-foreground">{e.memo}</div>}
                  </td>
                  <td className="text-center text-success">{pl ? '✓' : ''}</td>
                  {special.filter((s) => s.side === 'dr').map((s, i) => (
                    <td key={s.c} className={cn('num', i === 0 && 'vline')}>{moneyBlank(col(e, s.c))}</td>
                  ))}
                  {!isR && othersCells(e)}
                  {special.filter((s) => s.side === 'cr').map((s, i) => (
                    <td key={s.c} className={cn('num', i === 0 && 'vline')}>{moneyBlank(col(e, s.c))}</td>
                  ))}
                  {isR && othersCells(e)}
                  {tail.map((s, i) => (
                    <td key={s.c} className={cn('num', i === 0 && 'vline')}>{moneyBlank(col(e, s.c))}</td>
                  ))}
                  <td className="no-print sticky-act py-1">{actions(e)}</td>
                </tr>
              )
            })}
            <tr>
              <td colSpan={4} className="whitespace-nowrap font-semibold">รวม {dateShort(lastDayOfMonth(ym))}</td>
              {(() => {
                const cellsDr = special.filter((s) => s.side === 'dr').map((s, i) => (
                  <td key={s.c} className={cn('num', i === 0 && 'vline')}>
                    <div className="grand py-0.5 font-semibold">{moneyBlank(sum(list, s.c)) || '-'}</div>
                    <Ref>({s.code})</Ref>
                  </td>
                ))
                const cellsCr = special.filter((s) => s.side === 'cr').map((s, i) => (
                  <td key={s.c} className={cn('num', i === 0 && 'vline')}>
                    <div className="grand py-0.5 font-semibold">{moneyBlank(sum(list, s.c)) || '-'}</div>
                    <Ref>({s.code})</Ref>
                  </td>
                ))
                const otherTot = (
                  <>
                    <td className="vline" />
                    <td />
                    <td className="num">
                      <div className="grand py-0.5 font-semibold">{moneyBlank(sum(list, 'other')) || '-'}</div>
                      <Ref>(✗)</Ref>
                    </td>
                  </>
                )
                const cellsTail = tail.map((s, i) => (
                  <td key={s.c} className={cn('num', i === 0 && 'vline')}>
                    <div className="grand py-0.5 font-semibold">{moneyBlank(sum(list, s.c)) || '-'}</div>
                    <Ref>({s.code})</Ref>
                  </td>
                ))
                return isR ? <>{cellsDr}{cellsCr}{otherTot}</> : <>{cellsDr}{otherTot}{cellsCr}{cellsTail}</>
              })()}
              <td className="no-print sticky-act" />
            </tr>
          </tbody>
        ))}
      </table>
    )
  }

  // สมุดรายวันทั่วไป
  return (
    <table className="ledger no-stripe">
      <thead>
        <tr>
          <th className="w-28">วันที่</th>
          <th>ชื่อบัญชีและคำอธิบาย</th>
          <th className="w-24 text-center">เลขที่บัญชี</th>
          <th className="num w-36">เดบิต</th>
          <th className="num w-36">เครดิต</th>
          <th className="no-print w-12" />
        </tr>
      </thead>
      {byMonth(entries).map(([ym, list]) => (
        <Fragment key={ym}>
          <tbody>
            <tr>
              <td colSpan={6} className="bg-muted/50! text-[12.5px] font-semibold text-muted-foreground">{monthLong(`${ym}-01`)}</td>
            </tr>
          </tbody>
          {list.map((e) => {
            const lines = [...e.lines].sort((a, b) => (b.dr ? 1 : 0) - (a.dr ? 1 : 0))
            return (
              <tbody key={e.id} className="print-avoid-break">
                {lines.map((l, i) => (
                  <tr key={i} id={i === 0 ? `entry-${e.id}` : undefined} className={rowCls(e)}>
                    <td className="whitespace-nowrap border-b-0!">{i === 0 ? dateShort(e.date) : ''}</td>
                    <td className={cn('border-b-0!', l.cr ? 'pl-12 print:pl-8' : '')}>
                      {accountName(accounts, l.account)}
                      {l.partyId && <span className="text-muted-foreground"> – {partyName(l.partyId)}</span>}
                      {i === 0 && <TestBadge e={e} />}
                    </td>
                    <td className="border-b-0! text-center font-mono text-[12.5px] text-muted-foreground">
                      {l.account}
                      {l.partyId ? ' / ✓' : ''}
                    </td>
                    <td className="num border-b-0!">{moneyBlank(l.dr)}</td>
                    <td className="num border-b-0!">{moneyBlank(l.cr)}</td>
                    <td className="no-print border-b-0! py-1">{i === 0 ? actions(e) : null}</td>
                  </tr>
                ))}
                <tr className={rowCls(e)}>
                  <td />
                  <td colSpan={4} className="text-[12.5px] italic text-muted-foreground">
                    ({e.memo}){e.docNo && <span className="ml-2 font-mono not-italic">{e.docNo}</span>}
                  </td>
                  <td className="no-print" />
                </tr>
              </tbody>
            )
          })}
          <tbody>
            <tr>
              <td colSpan={3} className="font-semibold">รวม</td>
              <td className="num"><div className="grand py-0.5 font-semibold">{moneyBlank(list.reduce((s, e) => s + e.lines.reduce((a, l) => a + l.dr, 0), 0))}</div></td>
              <td className="num"><div className="grand py-0.5 font-semibold">{moneyBlank(list.reduce((s, e) => s + e.lines.reduce((a, l) => a + l.cr, 0), 0))}</div></td>
              <td className="no-print" />
            </tr>
          </tbody>
        </Fragment>
      ))}
    </table>
  )
}

/** มุมมองการ์ดสำหรับมือถือ — อ่านง่ายทุกบรรทัดเดบิต/เครดิตโดยไม่ต้องเลื่อนตาราง */
export function JournalCards(props: Props) {
  const { entries, highlightId, onEdit, onDelete, onTrace } = props
  const accounts = useBooks((s) => s.accounts)
  const parties = useBooks((s) => s.parties)
  const partyName = (id?: string) => parties.find((p) => p.id === id)?.name ?? ''

  return (
    <div className="divide-y divide-border">
      {entries.map((e) => {
        const lines = [...e.lines].sort((a, b) => (b.dr ? 1 : 0) - (a.dr ? 1 : 0))
        const pl = e.lines.find((l) => l.partyId)
        return (
          <div
            key={e.id}
            id={`card-${e.id}`}
            className={cn(
              'p-4 transition-colors',
              e.isTest && 'bg-warning-soft/60',
              e.id === highlightId && 'bg-gold-soft/70',
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-muted-foreground">
                  <span className="font-medium text-foreground">{dateShort(e.date)}</span>
                  {e.docNo && <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]">{e.docNo}</span>}
                  {e.terms && <span>· {e.terms}</span>}
                  <TestBadge e={e} />
                </div>
                <div className="mt-1 text-[14px] font-medium text-foreground">
                  {pl ? partyName(pl.partyId) : e.memo || '-'}
                </div>
                {pl && e.memo && <div className="text-[12.5px] text-muted-foreground">{e.memo}</div>}
              </div>
              <div className="flex shrink-0 items-center gap-0.5">
                <Button size="icon-sm" variant="ghost" aria-label="ดูการผ่านรายการ" onClick={() => onTrace(e)}>
                  <Eye className="size-4 text-primary" />
                </Button>
                <Button size="icon-sm" variant="ghost" aria-label="แก้ไข" onClick={() => onEdit(e)}>
                  <Pencil className="size-4 text-muted-foreground" />
                </Button>
                <Button size="icon-sm" variant="ghost" aria-label="ลบ" onClick={() => onDelete(e)}>
                  <Trash2 className="size-4 text-danger" />
                </Button>
              </div>
            </div>

            <div className="mt-3 rounded-lg border border-border bg-muted/35 p-2.5 text-[13px]">
              {lines.map((l, i) => (
                <div key={i} className="flex items-baseline justify-between gap-2 py-0.5">
                  <div className={cn('min-w-0 truncate', l.cr ? 'pl-4 text-muted-foreground' : 'font-medium text-foreground')}>
                    <span className="mr-1.5 font-mono text-[11.5px] text-muted-foreground">{l.account}</span>
                    {accountName(accounts, l.account)}
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className={cn('text-[10.5px] font-semibold', l.dr ? 'text-primary' : 'text-gold')}>
                      {l.dr ? 'Dr' : 'Cr'}
                    </span>
                    <span className="num font-medium">{moneyBlank(l.dr || l.cr)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}
