import { ArrowDownLeft, ArrowRight, ArrowUpRight, CheckCircle2, Database, FileText, LayoutDashboard, Plus, Scale, ShieldCheck, Sparkles, Truck, Users, Wallet } from 'lucide-react'
import { animate } from 'motion/react'
import { useEffect, useState, type ComponentType } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { toast } from 'sonner'
import { BookDot, BookTag, EmptyState, PageHeader, useConfirm, WarningList } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/primitives'
import { useLedger } from '@/hooks/useLedger'
import { ACC, BOOKS, BOOK_ORDER, balanceOf, lastDayOfMonth, monthKey, sortEntries } from '@/lib/accounting'
import { dateShort, money, monthLong, TH_MONTHS_SHORT } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useBooks } from '@/store/useBooks'

function CountUp({ value }: { value: number }) {
  const [v, setV] = useState(0)
  useEffect(() => {
    const c = animate(0, value, { duration: 0.8, ease: [0.16, 1, 0.3, 1], onUpdate: (x) => setV(Math.round(x)) })
    return () => c.stop()
  }, [value])
  return <>{money(v)}</>
}

function PillDotChevron() {
  return (
    <span className="aileen-pill-dot" aria-hidden="true">
      <svg viewBox="0 0 12 12" fill="none">
        <path
          d="M4.5 2.5 8 6l-3.5 3.5"
          stroke="#16161d"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  )
}

function KpiCell({
  label,
  value,
  icon: Icon,
  accent,
  hint,
  percent,
  to,
}: {
  label: string
  value: number
  icon: ComponentType<{ className?: string }>
  accent: string
  hint: string
  percent?: number
  to: string
}) {
  return (
    <Link to={to} className="group relative flex flex-col justify-between p-5 transition-colors hover:bg-primary-soft/45 sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-[13px] font-medium text-muted-foreground">
          <span className="size-2 rounded-full" style={{ background: accent }} />
          {label}
        </span>
        <span className="grid size-8 place-items-center rounded-full border border-border/80 bg-background/80 text-muted-foreground transition-colors group-hover:border-primary/30 group-hover:text-primary">
          <Icon className="size-4" />
        </span>
      </div>
      <div className="num mt-4 text-left text-[26px] font-semibold leading-none tracking-[-0.025em] text-foreground sm:text-[28px]">
        <CountUp value={value} />
      </div>
      {percent !== undefined && (
        <div className="mt-3.5 h-[3px] w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full transition-all duration-700" style={{ width: `${Math.min(100, Math.max(0, percent))}%`, background: accent }} />
        </div>
      )}
      <div className="mt-3 flex items-center justify-between gap-2 text-[12px] leading-snug text-muted-foreground">
        <span className="truncate">{hint}</span>
        <ArrowRight className="size-3.5 shrink-0 opacity-0 transition group-hover:translate-x-0.5 group-hover:text-primary group-hover:opacity-100" />
      </div>
    </Link>
  )
}

export function DashboardPage() {
  const entries = useBooks((s) => s.entries)
  const accounts = useBooks((s) => s.accounts)
  const company = useBooks((s) => s.company)
  const loadSample = useBooks((s) => s.loadSample)
  const theme = useBooks((s) => s.theme)
  const { gl, tb, warnings, ar, ap } = useLedger()
  const navigate = useNavigate()
  const confirm = useConfirm()

  const cash = balanceOf(gl[ACC.CASH])
  const grossSales = -balanceOf(gl[ACC.SALES])
  const salesAdj = balanceOf(gl['402']) + balanceOf(gl[ACC.DISC_ALLOWED])
  const netSales = grossSales - salesAdj

  const cashIn = entries.reduce((s, e) => s + e.lines.filter((l) => l.account === ACC.CASH).reduce((a, l) => a + l.dr, 0), 0)
  const cashOut = entries.reduce((s, e) => s + e.lines.filter((l) => l.account === ACC.CASH).reduce((a, l) => a + l.cr, 0), 0)

  const arDr = entries.reduce((s, e) => s + e.lines.filter((l) => l.account === ACC.AR).reduce((a, l) => a + l.dr, 0), 0)
  const arCr = entries.reduce((s, e) => s + e.lines.filter((l) => l.account === ACC.AR).reduce((a, l) => a + l.cr, 0), 0)
  const arPct = arDr ? Math.round((arCr / arDr) * 100) : 0

  const apCr = entries.reduce((s, e) => s + e.lines.filter((l) => l.account === ACC.AP).reduce((a, l) => a + l.cr, 0), 0)
  const apDr = entries.reduce((s, e) => s + e.lines.filter((l) => l.account === ACC.AP).reduce((a, l) => a + l.dr, 0), 0)
  const apPct = apCr ? Math.round((apDr / apCr) * 100) : 0

  const totalAssets = accounts.filter((a) => a.type === 'asset').reduce((s, a) => s + balanceOf(gl[a.code]), 0)
  const totalLiab = accounts.filter((a) => a.type === 'liability').reduce((s, a) => s - balanceOf(gl[a.code]), 0)

  const doLoad = () => {
    loadSample()
    toast.success('โหลดรายการค้าตัวอย่างแล้ว', { description: '20 รายการ ครบทั้ง 5 เล่ม · งบทดลองสมดุลที่ 254,060.00 บาท' })
  }
  const onLoad = () =>
    entries.length
      ? confirm.ask({ title: 'แทนที่ข้อมูลปัจจุบัน?', description: 'รายการที่บันทึกไว้ทั้งหมดจะถูกแทนที่ด้วยรายการค้าตัวอย่าง 20 รายการ', confirmText: 'โหลดตัวอย่าง', onConfirm: doLoad })
      : doLoad()

  const ym = monthKey(company.periodStart)
  const endDay = Number(lastDayOfMonth(ym).slice(8))
  const mShort = TH_MONTHS_SHORT[Number(ym.slice(5, 7)) - 1]
  const weeks = [1, 8, 15, 22, 29].filter((d) => d <= endDay).map((d) => ({ from: d, to: Math.min(d + 6, endDay) }))
  const weekly = weeks.map((w) => {
    let inflow = 0
    let outflow = 0
    for (const e of entries) {
      if (monthKey(e.date) !== ym) continue
      const day = Number(e.date.slice(8))
      if (day < w.from || day > w.to) continue
      for (const l of e.lines) if (l.account === ACC.CASH) { inflow += l.dr; outflow += l.cr }
    }
    return { name: `${w.from}–${w.to} ${mShort}`, รับ: inflow / 100, จ่าย: outflow / 100 }
  })
  const byBook = BOOK_ORDER.map((b) => {
    const count = entries.filter((e) => e.book === b).length
    const pct = entries.length ? Math.round((count / entries.length) * 100) : 0
    return { book: b, name: BOOKS[b].short, value: count, pct, color: BOOKS[b].color }
  })
  const recent = sortEntries(entries).reverse().slice(0, 6)
  const grid = theme === 'dark' ? '#29293b' : '#ebe7f2'
  const axis = theme === 'dark' ? '#a09cb2' : '#666177'

  return (
    <>
      <PageHeader
        eyebrow={<><LayoutDashboard className="size-3.5 text-primary" /> {company.name} · งวด {monthLong(company.periodStart)}</>}
        title={
          <span className="tracking-[-0.025em]">
            ภาพรวมระบบบัญชี <span className="text-primary">ไอลีน</span>
          </span>
        }
        description="ร้านค้าปลีกประเภทซื้อมาขายไป (ไม่มีภาษีมูลค่าเพิ่ม) · ระบบสินค้าคงเหลือแบบสิ้นงวด"
        actions={
          entries.length > 0 && (
            <Button variant="outline" className="rounded-full px-4" onClick={() => navigate('/trial')}>
              <Scale /> งบทดลอง
            </Button>
          )
        }
      />

      {/* Editorial Split Hero — ภาษาการออกแบบเดียวกับฉาก Dark Split หน้าแรก */}
      <div className="relative mb-6 overflow-hidden rounded-3xl bg-[#16161d] text-[#f4f2fa] shadow-[0_20px_50px_-28px_rgba(22,22,29,0.55)] ring-1 ring-[#d6b48a]/22">
        <div className="pointer-events-none absolute -right-24 -top-28 size-80 rounded-full bg-[#7c8cc5] opacity-22 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 left-1/4 size-72 rounded-full bg-[#d6b48a] opacity-14 blur-3xl" />

        <div className="relative grid lg:grid-cols-[1.35fr_1fr]">
          {/* Left editorial column with champagne hairline guide */}
          <div className="relative p-6 sm:p-8 lg:border-r lg:border-[#d6b48a]/16">
            <div className="mb-4 inline-flex items-center gap-2.5 rounded-full border border-[#d6b48a]/30 bg-white/[0.05] py-1 pl-1.5 pr-3.5 text-[12px] text-[#e8e5f2]">
              <img
                src={`${import.meta.env.BASE_URL}aileen-logo.png`}
                alt={company.name}
                className="size-6 rounded-full bg-[#16161d] object-cover ring-1 ring-[#d6b48a]/65"
              />
              <Sparkles className="size-3.5 text-[#d6b48a]" />
              <span>รายวิชา AC101 · สมุดรายวันเฉพาะ 5 เล่ม</span>
            </div>

            <h2 className="text-[22px] font-medium leading-[1.24] tracking-[-0.025em] text-white sm:text-[28px]">
              บันทึกสมุดรายวัน ผ่านรายการแยกประเภท
              <br className="hidden sm:block" /> และออกงบทดลอง<span className="text-[#d6b48a]">อัตโนมัติ</span>
            </h2>

            <div className="mt-4 inline-flex max-w-full items-center gap-2.5 rounded-2xl border border-[#d6b48a]/35 bg-[#d6b48a]/10 px-3.5 py-2 text-[13px] font-medium text-[#f2dec1] sm:rounded-full sm:px-4 sm:text-[13.5px]">
              <Database className="size-3.5 shrink-0 text-[#d6b48a]" />
              <span>กดปุ่มโหลดตัวอย่างเพื่อดูรายการค้า</span>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onLoad}
                className="aileen-pill bg-white text-[#16161d] shadow-sm hover:bg-[#f7f5fc]"
              >
                โหลดตัวอย่าง
                <PillDotChevron />
              </button>
              <button
                type="button"
                onClick={() => navigate('/journal/receipt?new=1')}
                className="inline-flex h-[46px] items-center gap-2 rounded-full border border-[#cbc7d6]/25 bg-white/[0.05] px-5 text-[14px] font-medium text-white transition hover:border-[#d6b48a]/50 hover:bg-white/10"
              >
                <Plus className="size-4 text-[#d6b48a]" /> บันทึกรายการเอง
              </button>
            </div>
          </div>

          {/* Right ruled telemetry column */}
          <div className="flex flex-col justify-between border-t border-[#d6b48a]/16 bg-[#111118]/60 p-5 sm:p-8 lg:border-t-0">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#d6b48a]/14 pb-4 text-[12.5px]">
              <span className="font-medium text-[#d6b48a]">สรุปฐานะการเงินและสมุด 5 เล่ม</span>
              <span className={cn('inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium', tb.balanced ? 'bg-[#46c88e]/16 text-[#7be0b1]' : 'bg-[#f07b7b]/20 text-[#f5a0a0]')}>
                <CheckCircle2 className="size-3" /> {entries.length ? (tb.balanced ? 'งบทดลองสมดุล' : 'ไม่สมดุล') : 'รอข้อมูล'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4 py-5 border-b border-[#d6b48a]/14 sm:grid-cols-3">
              <div>
                <div className="text-[11px] text-[#a09cb2]">สินทรัพย์รวม</div>
                <div className="num mt-1 text-left text-[16px] font-semibold tracking-tight text-white sm:text-[18px]">{money(totalAssets)}</div>
              </div>
              <div>
                <div className="text-[11px] text-[#a09cb2]">หนี้สินรวม</div>
                <div className="num mt-1 text-left text-[16px] font-semibold tracking-tight text-white sm:text-[18px]">{money(totalLiab)}</div>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <div className="text-[11px] text-[#a09cb2]">ยอดงบทดลอง</div>
                <div className="num mt-1 text-left text-[16px] font-semibold tracking-tight text-[#e6cba2] sm:text-[18px]">{money(tb.totalDr)}</div>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-5 divide-x divide-[#d6b48a]/14 overflow-hidden rounded-2xl border border-[#d6b48a]/16 bg-white/[0.03]">
              {byBook.map((b) => (
                <Link
                  key={b.book}
                  to={`/journal/${b.book}`}
                  className="px-1.5 py-2.5 text-center transition hover:bg-white/[0.08] sm:px-2"
                >
                  <div className="flex items-center justify-center gap-1 text-[11px] text-[#cbc7d6]">
                    <BookDot book={b.book} />
                    <span>{BOOKS[b.book].abbr}.</span>
                  </div>
                  <div className="mt-0.5 text-[15px] font-semibold text-white">{b.value}</div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>

      {entries.length === 0 ? (
        <Card className="bg-card/92 backdrop-blur-xs">
          <EmptyState
            icon={FileText}
            title="ยังไม่มีรายการค้า"
            description="โหลดรายการค้าตัวอย่าง 20 รายการ หรือเริ่มบันทึกรายการเองจากแถบเมนูด้านซ้าย"
            action={
              <button type="button" onClick={onLoad} className="aileen-pill bg-foreground text-background">
                โหลดตัวอย่าง 20 รายการ
                <PillDotChevron />
              </button>
            }
          />
        </Card>
      ) : (
        <>
          {/* 4-Column Architectural Hairline KPI Strip (DNA เดียวกับกริด 4×2 หน้าแรก) */}
          <Card className="mb-6 overflow-hidden bg-card/94 backdrop-blur-xs">
            <div className="grid grid-cols-1 divide-y divide-border sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-4 xl:divide-x">
              <div className="border-border sm:border-b sm:border-r xl:border-b-0 xl:border-r-0">
                <KpiCell
                  label="เงินสดคงเหลือ"
                  value={cash}
                  icon={Wallet}
                  accent="#228757"
                  percent={cashIn ? Math.round((cash / cashIn) * 100) : 0}
                  hint={`รับ ${money(cashIn)} · จ่าย ${money(cashOut)}`}
                  to={`/ledger/${ACC.CASH}`}
                />
              </div>
              <div className="border-border sm:border-b xl:border-b-0">
                <KpiCell
                  label="ลูกหนี้การค้า"
                  value={ar.control}
                  icon={Users}
                  accent="#5468B8"
                  percent={arPct}
                  hint={`เก็บเงินแล้ว ${arPct}% · ค้าง ${ar.parties.filter((p) => p.balance).length} ราย`}
                  to="/sub/debtor"
                />
              </div>
              <div className="border-border sm:border-r xl:border-r-0">
                <KpiCell
                  label="เจ้าหนี้การค้า"
                  value={ap.control}
                  icon={Truck}
                  accent="#C4644A"
                  percent={apPct}
                  hint={`ชำระหนี้แล้ว ${apPct}% · ค้าง ${ap.parties.filter((p) => p.balance).length} ราย`}
                  to="/sub/creditor"
                />
              </div>
              <div>
                <KpiCell
                  label="ขายสุทธิ"
                  value={netSales}
                  icon={ArrowUpRight}
                  accent="#B58D58"
                  percent={grossSales ? Math.round((netSales / grossSales) * 100) : 0}
                  hint={`รวม ${money(grossSales)} · หัก ${money(salesAdj)}`}
                  to={`/ledger/${ACC.SALES}`}
                />
              </div>
            </div>
          </Card>

          <div className="mb-6 grid gap-6 xl:grid-cols-3">
            <Card className="min-w-0 bg-card/94 backdrop-blur-xs xl:col-span-2">
              <CardHeader className="flex-wrap">
                <div>
                  <CardTitle>เงินสดรับ–จ่ายรายสัปดาห์</CardTitle>
                  <CardDescription>กระแสเงินสดจากสมุดรายวันรับเงินและจ่ายเงิน (บาท)</CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[12px]">
                  <Badge tone="success">รับ +{money(cashIn)}</Badge>
                  <Badge tone="warning">จ่าย −{money(cashOut)}</Badge>
                  <Badge tone="primary">คงเหลือ {money(cash)}</Badge>
                </div>
              </CardHeader>
              <CardContent className="h-72 pt-6">
                <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={200}>
                  <BarChart data={weekly} barGap={6} margin={{ left: 8, right: 8 }}>
                    <defs>
                      <linearGradient id="cashInGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#2EA06B" />
                        <stop offset="100%" stopColor="#1E8253" stopOpacity={0.78} />
                      </linearGradient>
                      <linearGradient id="cashOutGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#D67A5E" />
                        <stop offset="100%" stopColor="#C4644A" stopOpacity={0.78} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} stroke={grid} strokeDasharray="3 3" />
                    <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fill: axis, fontSize: 12 }} />
                    <YAxis tickLine={false} axisLine={false} tick={{ fill: axis, fontSize: 12 }} tickFormatter={(v) => (v >= 1000 ? `${v / 1000}k` : String(v))} width={44} />
                    <Tooltip
                      cursor={{ fill: theme === 'dark' ? '#ffffff08' : '#00000008' }}
                      contentStyle={{ borderRadius: 12, border: '1px solid var(--border)', background: 'var(--card)', fontFamily: 'var(--font-sans)', fontSize: 13 }}
                      formatter={(v) => [`${money(Math.round(Number(v) * 100))} บาท`]}
                    />
                    <Bar dataKey="รับ" fill="url(#cashInGrad)" radius={[6, 6, 0, 0]} maxBarSize={32} />
                    <Bar dataKey="จ่าย" fill="url(#cashOutGrad)" radius={[6, 6, 0, 0]} maxBarSize={32} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="min-w-0">
              <CardHeader>
                <div>
                  <CardTitle>สัดส่วนรายการตามสมุด 5 เล่ม</CardTitle>
                  <CardDescription>{entries.length} รายการทั้งหมดในงวดนี้</CardDescription>
                </div>
              </CardHeader>
              <CardContent className="flex flex-col gap-5">
                <div className="mx-auto relative size-36">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={144}>
                    <PieChart>
                      <Pie data={byBook} dataKey="value" innerRadius={46} outerRadius={68} paddingAngle={3} stroke="none">
                        {byBook.map((b) => <Cell key={b.name} fill={b.color} />)}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 grid place-items-center text-center">
                    <div>
                      <div className="text-[22px] font-semibold leading-none">{entries.length}</div>
                      <div className="text-[11px] text-muted-foreground">รายการ</div>
                    </div>
                  </div>
                </div>
                <div className="flex flex-col gap-2.5">
                  {byBook.map((b) => (
                    <Link key={b.book} to={`/journal/${b.book}`} className="group block rounded-lg px-2 py-1 transition hover:bg-muted/60">
                      <div className="flex items-center gap-2 text-[13px]">
                        <BookDot book={b.book} />
                        <span className="flex-1 font-medium group-hover:text-primary">{BOOKS[b.book].name}</span>
                        <span className="num text-[12.5px] font-semibold">{b.value}</span>
                        <span className="num w-9 text-[11.5px] text-muted-foreground">{b.pct}%</span>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full" style={{ width: `${b.pct}%`, background: b.color }} />
                      </div>
                    </Link>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 xl:grid-cols-3">
            <Card className="min-w-0 bg-card/94 backdrop-blur-xs xl:col-span-2">
              <CardHeader>
                <div>
                  <CardTitle>รายการค้าล่าสุด</CardTitle>
                  <CardDescription>คลิกที่รายการเพื่อไปยังสมุดรายวันต้นทาง</CardDescription>
                </div>
                <Link to="/journal/general" className="text-[12.5px] font-medium text-primary hover:underline">เปิดสมุดรายวัน →</Link>
              </CardHeader>
              <div className="divide-y divide-border">
                {recent.map((e) => {
                  const cashLine = e.lines.find((l) => l.account === ACC.CASH)
                  const amount = e.lines.reduce((s, l) => s + l.dr, 0)
                  return (
                    <Link key={e.id} to={`/journal/${e.book}?entry=${e.id}`} className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/50 sm:gap-4 sm:px-5">
                      <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted">
                        {cashLine ? (cashLine.dr ? <ArrowDownLeft className="size-4 text-success" /> : <ArrowUpRight className="size-4 text-[#C4644A]" />) : <FileText className="size-4 text-muted-foreground" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[14px] font-medium">{e.memo || e.docNo}</div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-muted-foreground">
                          <span>{dateShort(e.date)}</span>
                          {e.docNo && <span className="font-mono">{e.docNo}</span>}
                          <span className="sm:hidden"><BookTag book={e.book} /></span>
                        </div>
                      </div>
                      <div className="hidden sm:block"><BookTag book={e.book} /></div>
                      <div className="num shrink-0 text-[14px] font-semibold sm:w-28">{money(amount)}</div>
                    </Link>
                  )
                })}
              </div>
            </Card>

            <Card className="h-fit min-w-0">
              <CardHeader>
                <div>
                  <CardTitle className="flex items-center gap-2"><ShieldCheck className="size-4 text-primary" /> สถานะการตรวจสอบบัญชี</CardTitle>
                  <CardDescription>งบทดลองและการเทียบบัญชีคุมอัตโนมัติ</CardDescription>
                </div>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <WarningList warnings={warnings} />
                <div className="space-y-2 rounded-xl border border-border bg-muted/30 p-3.5 text-[12.5px]">
                  <div className="flex items-center justify-between gap-2 text-[11.5px] font-semibold text-muted-foreground">
                    <span>บัญชี</span>
                    <span>บัญชีคุม = รวมรายตัว</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">ลูกหนี้ (102)</span>
                    <span className="num shrink-0 font-semibold text-foreground">{money(ar.control)} = {money(ar.subTotal)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">เจ้าหนี้ (201)</span>
                    <span className="num shrink-0 font-semibold text-foreground">{money(ap.control)} = {money(ap.subTotal)}</span>
                  </div>
                </div>
                <button type="button" onClick={() => navigate('/trial')} className="aileen-pill w-full justify-start bg-foreground text-background hover:opacity-92">
                  เปิดงบทดลองฉบับเต็ม
                  <PillDotChevron />
                </button>
              </CardContent>
            </Card>
          </div>
        </>
      )}
      {confirm.node}
    </>
  )
}
