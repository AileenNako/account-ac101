import { Check, FileText, LayoutGrid, Plus, Printer, Search, Table2, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { BookDot, DocHeader, EmptyState, PageHeader, PrintDocFooter, useConfirm } from '@/components/common'
import { EntrySheet } from '@/components/journal/EntrySheet'
import { JournalCards, JournalTable } from '@/components/journal/JournalTable'
import { PostingDialog } from '@/components/journal/PostingDialog'
import { Button } from '@/components/ui/button'
import { Card, Kbd } from '@/components/ui/primitives'
import { BOOKS, BOOK_ORDER, sortEntries, type Book, type Column, type Entry } from '@/lib/accounting'
import { money, monthLong } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useBooks } from '@/store/useBooks'

const GUIDE: Record<Book, { yes: string[]; no: [string, Book][] }> = {
  purchase: {
    yes: ['ซื้อสินค้าเพื่อขายเป็นเงินเชื่อ'],
    no: [['ซื้อสินค้าเป็นเงินสด', 'payment'], ['ซื้อสินทรัพย์อื่นเป็นเงินเชื่อ', 'general'], ['ส่งคืนสินค้า', 'general']],
  },
  sales: {
    yes: ['ขายสินค้าเป็นเงินเชื่อ'],
    no: [['ขายสินค้าเป็นเงินสด', 'receipt'], ['รับคืนสินค้า', 'general']],
  },
  receipt: {
    yes: ['รับชำระหนี้จากลูกหนี้ (รวมส่วนลดจ่าย)', 'ขายสินค้าเป็นเงินสด', 'เจ้าของนำเงินสดมาลงทุน'],
    no: [['ขายสินค้าเป็นเงินเชื่อ', 'sales']],
  },
  payment: {
    yes: ['จ่ายชำระหนี้เจ้าหนี้ (รวมส่วนลดรับ)', 'ซื้อสินค้าเป็นเงินสด', 'จ่ายค่าใช้จ่ายต่าง ๆ'],
    no: [['ซื้อสินค้าเป็นเงินเชื่อ', 'purchase']],
  },
  general: {
    yes: ['ส่งคืนสินค้า / รับคืนสินค้า', 'ซื้อสินทรัพย์อื่นเป็นเงินเชื่อ', 'เจ้าของถอนสินค้าไปใช้ส่วนตัว'],
    no: [['รายการที่มีการรับหรือจ่ายเงินสด', 'receipt']],
  },
}

const SUMMARY: Record<Book, { label: string; col: Column; side: 'dr' | 'cr' }[]> = {
  purchase: [{ label: 'ยอดซื้อเชื่อรวม', col: 'ap', side: 'cr' }],
  sales: [{ label: 'ยอดขายเชื่อรวม', col: 'ar', side: 'dr' }],
  receipt: [
    { label: 'เงินสดรับ', col: 'cash', side: 'dr' },
    { label: 'รับชำระจากลูกหนี้', col: 'ar', side: 'cr' },
    { label: 'ขายเงินสด', col: 'sales', side: 'cr' },
  ],
  payment: [
    { label: 'เงินสดจ่าย', col: 'cash', side: 'cr' },
    { label: 'ชำระเจ้าหนี้', col: 'ap', side: 'dr' },
    { label: 'ซื้อเงินสด', col: 'purchase', side: 'dr' },
  ],
  general: [{ label: 'ยอดเดบิตรวม', col: 'general', side: 'dr' }],
}

export function JournalPage() {
  const { book: bookParam } = useParams()
  const [params, setParams] = useSearchParams()
  const allEntries = useBooks((s) => s.entries)
  const parties = useBooks((s) => s.parties)
  const company = useBooks((s) => s.company)
  const deleteEntry = useBooks((s) => s.deleteEntry)
  const [sheet, setSheet] = useState<{ open: boolean; editing: Entry | null }>({ open: false, editing: null })
  const [trace, setTrace] = useState<Entry | null>(null)
  const [query, setQuery] = useState('')
  const [guideOpen, setGuideOpen] = useState(true)
  const [mobileTable, setMobileTable] = useState(false)
  const confirm = useConfirm()

  const book = BOOK_ORDER.includes(bookParam as Book) ? (bookParam as Book) : null
  const highlight = params.get('entry')

  useEffect(() => {
    if (params.get('new') === '1') {
      setSheet({ open: true, editing: null })
      params.delete('new')
      setParams(params, { replace: true })
    }
  }, [params, setParams])

  useEffect(() => {
    if (!highlight) return
    const t = setTimeout(() => document.getElementById(`entry-${highlight}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 250)
    return () => clearTimeout(t)
  }, [highlight, bookParam])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (el.closest('input, textarea, [role=dialog]') || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key.toLowerCase() === 'n') {
        e.preventDefault()
        setSheet({ open: true, editing: null })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const entries = useMemo(() => {
    if (!book) return []
    const list = sortEntries(allEntries.filter((e) => e.book === book))
    const q = query.trim().toLowerCase()
    if (!q) return list
    return list.filter((e) => {
      const names = e.lines.map((l) => parties.find((p) => p.id === l.partyId)?.name ?? '').join(' ')
      return `${e.docNo} ${e.memo} ${names}`.toLowerCase().includes(q)
    })
  }, [allEntries, book, query, parties])

  if (!book) return <Navigate to="/dashboard" replace />
  const meta = BOOKS[book]
  const guide = GUIDE[book]
  const all = allEntries.filter((e) => e.book === book)
  const colSum = (c: Column, side: 'dr' | 'cr') => all.reduce((s, e) => s + e.lines.filter((l) => l.column === c).reduce((a, l) => a + l[side], 0), 0)

  const isWide = book === 'receipt' || book === 'payment'

  return (
    <div className={isWide ? 'print-landscape' : undefined}>
      {isWide && <style media="print">{'@page { size: A4 landscape; margin: 10mm 10mm; }'}</style>}
      {/* แถบสลับสมุดรายวัน 5 เล่มอย่างรวดเร็ว */}
      <div className="no-scrollbar no-print -mx-3.5 mb-5 flex items-center gap-2 overflow-x-auto px-3.5 sm:mx-0 sm:px-0">
        {BOOK_ORDER.map((b) => {
          const active = b === book
          const count = allEntries.filter((e) => e.book === b).length
          return (
            <Link
              key={b}
              to={`/journal/${b}`}
              className={cn(
                'inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-all',
                active
                  ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                  : 'border-border bg-card text-muted-foreground hover:border-border-strong hover:text-foreground',
              )}
            >
              <BookDot book={b} className={active ? 'ring-2 ring-primary-foreground/40' : undefined} />
              <span>{BOOKS[b].short}</span>
              <span className={cn('rounded-full px-1.5 py-px text-[11px]', active ? 'bg-primary-foreground/15 text-primary-foreground' : 'bg-muted text-muted-foreground')}>
                {count}
              </span>
            </Link>
          )
        })}
      </div>

      <PageHeader
        eyebrow={<><BookDot book={book} /> สมุดรายวัน · อักษรย่อ {meta.abbr}.</>}
        title={meta.name}
        description={meta.description}
        actions={
          <>
            <Button variant="outline" onClick={() => window.print()}>
              <Printer /> <span className="hidden sm:inline">พิมพ์</span>
            </Button>
            <Button onClick={() => setSheet({ open: true, editing: null })}>
              <Plus /> บันทึกรายการ
              <Kbd className="ml-1 hidden border-primary-foreground/30 sm:inline-flex">N</Kbd>
            </Button>
          </>
        }
      />

      <DocHeader className="print-only mb-4" title={meta.name} subtitle={`ประจำเดือน ${monthLong(company.periodStart)}`} />

      <div className="no-print mb-5 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Card className="relative overflow-hidden p-4">
          <div className="absolute inset-x-0 top-0 h-[3px]" style={{ background: meta.color }} />
          <div className="text-[12.5px] text-muted-foreground">จำนวนรายการ</div>
          <div className="mt-1 text-[22px] font-semibold">{all.length}</div>
        </Card>
        {SUMMARY[book].map((s) => (
          <Card key={s.label} className="p-4">
            <div className="text-[12.5px] text-muted-foreground">{s.label}</div>
            <div className="num mt-1 text-left text-[22px] font-semibold">{money(colSum(s.col, s.side))}</div>
          </Card>
        ))}
      </div>

      {guideOpen && (
        <Card className="no-print mb-5 flex flex-col gap-3 p-4 sm:flex-row sm:items-start">
          <div className="flex-1">
            <div className="mb-2 text-[13px] font-semibold">บันทึกในเล่มนี้</div>
            <ul className="flex flex-col gap-1 text-[13px]">
              {guide.yes.map((y) => (
                <li key={y} className="flex items-center gap-2"><Check className="size-3.5 text-success" />{y}</li>
              ))}
            </ul>
          </div>
          <div className="flex-1">
            <div className="mb-2 text-[13px] font-semibold">ไม่บันทึกในเล่มนี้</div>
            <ul className="flex flex-col gap-1 text-[13px]">
              {guide.no.map(([n, b]) => (
                <li key={n} className="flex items-center gap-2 text-muted-foreground">
                  <X className="size-3.5 text-danger" />{n} <span className="text-foreground">→</span>
                  <span className="inline-flex items-center gap-1.5 text-foreground"><BookDot book={b} />{BOOKS[b].name}</span>
                </li>
              ))}
            </ul>
          </div>
          <Button size="icon-sm" variant="ghost" onClick={() => setGuideOpen(false)} aria-label="ซ่อนคำแนะนำ"><X /></Button>
        </Card>
      )}

      <Card className="print-plain overflow-hidden">
        <div className="no-print flex flex-wrap items-center gap-2.5 border-b border-border px-3.5 py-3 sm:px-4">
          <div className="relative min-w-0 flex-1 sm:max-w-xs">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              id="journal-search"
              name="journal-search"
              aria-label="ค้นหารายการ"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ค้นหาเลขที่ คำอธิบาย หรือชื่อ"
              className="h-10 w-full rounded-lg border border-border bg-card pl-9 pr-3 text-[16px] outline-none focus:border-primary sm:h-9 sm:text-[13.5px]"
            />
          </div>
          <span className="text-[12.5px] text-muted-foreground">{entries.length} รายการ</span>
          <div className="ml-auto flex items-center rounded-lg border border-border bg-muted p-0.5 md:hidden">
            <button
              type="button"
              onClick={() => setMobileTable(false)}
              className={cn('inline-flex items-center gap-1 rounded-md px-2 py-1 text-[12px] font-medium transition', !mobileTable ? 'bg-card text-foreground shadow-2xs' : 'text-muted-foreground')}
            >
              <LayoutGrid className="size-3.5" /> การ์ด
            </button>
            <button
              type="button"
              onClick={() => setMobileTable(true)}
              className={cn('inline-flex items-center gap-1 rounded-md px-2 py-1 text-[12px] font-medium transition', mobileTable ? 'bg-card text-foreground shadow-2xs' : 'text-muted-foreground')}
            >
              <Table2 className="size-3.5" /> ตาราง
            </button>
          </div>
        </div>
        {entries.length === 0 ? (
          <EmptyState
            icon={FileText}
            title={query ? 'ไม่พบรายการที่ค้นหา' : 'ยังไม่มีรายการในสมุดเล่มนี้'}
            description={query ? 'ลองเปลี่ยนคำค้นหา' : 'กดปุ่ม "บันทึกรายการ" หรือโหลดรายการค้าตัวอย่างจากหน้าภาพรวม'}
            action={!query && <Button onClick={() => setSheet({ open: true, editing: null })}><Plus /> บันทึกรายการแรก</Button>}
          />
        ) : (
          <>
            {!mobileTable && (
              <div className="no-print md:hidden">
                <JournalCards
                  book={book}
                  entries={entries}
                  highlightId={highlight}
                  onEdit={(e) => setSheet({ open: true, editing: e })}
                  onTrace={setTrace}
                  onDelete={(e) =>
                    confirm.ask({
                      title: 'ลบรายการนี้?',
                      description: `${e.docNo || ''} ${e.memo} — บัญชีแยกประเภทและงบทดลองจะคำนวณใหม่ทันที`,
                      confirmText: 'ลบรายการ',
                      danger: true,
                      onConfirm: () => {
                        deleteEntry(e.id)
                        toast.success('ลบรายการแล้ว')
                      },
                    })
                  }
                />
              </div>
            )}
            <div className={cn('overflow-x-auto', !mobileTable && 'print-block hidden md:block')}>
              <JournalTable
                book={book}
                entries={entries}
                highlightId={highlight}
                onEdit={(e) => setSheet({ open: true, editing: e })}
                onTrace={setTrace}
                onDelete={(e) =>
                  confirm.ask({
                    title: 'ลบรายการนี้?',
                    description: `${e.docNo || ''} ${e.memo} — บัญชีแยกประเภทและงบทดลองจะคำนวณใหม่ทันที`,
                    confirmText: 'ลบรายการ',
                    danger: true,
                    onConfirm: () => {
                      deleteEntry(e.id)
                      toast.success('ลบรายการแล้ว')
                    },
                  })
                }
              />
            </div>
          </>
        )}
      </Card>

      <PrintDocFooter />

      <EntrySheet open={sheet.open} editing={sheet.editing} book={book} onOpenChange={(open) => setSheet((s) => ({ ...s, open }))} />
      <PostingDialog entry={trace} onOpenChange={(o) => !o && setTrace(null)} />
      {confirm.node}
    </div>
  )
}
