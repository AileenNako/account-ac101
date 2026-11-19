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

function KpiTile({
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
    <Link to={to} className="group block">
      <Card className="relative h-full overflow-hidden p-5 transition-all group-hover:-translate-y-0.5 group-hover:border-border-strong group-hover:shadow-md">
        <div className="absolute inset-x-0 top-0 h-[3px]" style={{ background: accent }} />
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-medium text-muted-foreground">{label}</span>
          <span className="grid size-9 place-items-center rounded-xl bg-primary-soft text-primary">
            <Icon className="size-[18px]" />
          </span>
        </div>
        <div className="num mt-3 text-left text-[26px] font-semibold leading-none tracking-tight">
          <CountUp value={value} />
        </div>
        {percent !== undefined && (
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full transition-all duration-700" style={{ width: `${Math.min(100, Math.max(0, percent))}%`, background: accent }} />
          </div>
        )}
        <div className="mt-2.5 flex items-start justify-between gap-1 text-[12px] leading-snug text-muted-foreground">
          <span>{hint}</span>
          <ArrowRight className="size-3 shrink-0 opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
        </div>
      </Card>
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
  const grid = theme === 'dark' ? '#22304a' : '#eef0f3'
  const axis = theme === 'dark' ? '#8d9ab0' : '#6b7280'

  return (
    <>
      <PageHeader
        eyebrow={<><LayoutDashboard className="size-3.5 text-primary" /> {company.name} · งวด {monthLong(company.periodStart)}</>}
        title="ภาพรวมระบบบัญชี"
        description="ร้านค้าปลีกประเภทซื้อมาขายไป (ไม่มีภาษีมูลค่าเพิ่ม) · ระบบสินค้าคงเหลือแบบสิ้นงวด"
        actions={
          entries.length > 0 && (
            <Button variant="outline" onClick={() => navigate('/trial')}>
              <Scale /> งบทดลอง
            </Button>
          )
        }
      />

      {/* Executive Hero + Right Telemetry */}
      <div className="hero-grid relative mb-6 overflow-hidden rounded-2xl bg-gradient-to-br from-[#0d1c33] via-[#102441] to-[#0b1628] p-5 text-white shadow-lg ring-1 ring-white/10 sm:p-8">
        <div className="pointer-events-none absolute -right-24 -top-24 size-80 rounded-full bg-[#244a7d] opacity-45 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 left-1/3 size-72 rounded-full bg-[#c9a56e] opacity-15 blur-3xl" />

        <div className="relative grid gap-6 lg:grid-cols-[1.35fr_1fr] lg:items-center">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[12px] text-white/85">
              <Sparkles className="size-3.5 text-[#d4af6a]" /> รายวิชา AC101 · สมุดรายวันเฉพาะ 5 เล่ม
            </div>
            <h2 className="text-[20px] font-semibold leading-snug tracking-tight sm:text-[26px]">
              บันทึกสมุดรายวัน ผ่านรายการแยกประเภท และงบทดลองอัตโนมัติ
            </h2>
            <div className="mt-4 inline-flex items-center gap-2.5 rounded-xl border border-[#d4af6a]/45 bg-[#d4af6a]/12 px-3.5 py-2.5 text-[14px] font-medium text-[#f0dcb5] sm:px-4 sm:text-[14.5px]">
              <Database className="size-4 shrink-0 text-[#d4af6a]" />
              <span>กดปุ่มโหลดตัวอย่างเพื่อดูรายการค้า</span>
            </div>
            <div className="mt-5 flex flex-wrap gap-2.5 sm:gap-3">
              <Button size="lg" variant="gold" className="flex-1 sm:flex-none" onClick={onLoad}>
                <Database /> โหลดตัวอย่าง
              </Button>
              <Button size="lg" variant="outline" className="flex-1 border-white/20 bg-white/5 text-white hover:bg-white/10 sm:flex-none" onClick={() => navigate('/journal/receipt?new=1')}>
                <Plus /> บันทึกรายการเอง
              </Button>
            </div>
          </div>

          {/* Right Telemetry Box */}
          <div className="rounded-xl border border-white/12 bg-white/[0.05] p-4 backdrop-blur-xs sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2 text-[12.5px]">
              <span className="font-medium text-white/80">สรุปฐานะการเงินและสมุด 5 เล่ม</span>
              <span className={cn('inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium', tb.balanced ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300')}>
                <CheckCircle2 className="size-3" /> {entries.length ? (tb.balanced ? 'งบทดลองสมดุล' : 'ไม่สมดุล') : 'รอข้อมูล'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 border-b border-white/10 pb-3.5 sm:grid-cols-3">
              <div>
                <div className="text-[11px] text-white/60">สินทรัพย์รวม</div>
                <div className="num mt-0.5 text-left text-[15.5px] font-semibold sm:text-[17px]">{money(totalAssets)}</div>
              </div>
              <div>
                <div className="text-[11px] text-white/60">หนี้สินรวม</div>
                <div className="num mt-0.5 text-left text-[15.5px] font-semibold sm:text-[17px]">{money(totalLiab)}</div>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <div className="text-[11px] text-white/60">ยอดงบทดลอง</div>
                <div className="num mt-0.5 text-left text-[15.5px] font-semibold text-[#f0dcb5] sm:text-[17px]">{money(tb.totalDr)}</div>
              </div>
            </div>
            <div className="mt-3.5 grid grid-cols-5 gap-1.5 sm:gap-2">
              {byBook.map((b) => (
                <Link
                  key={b.book}
                  to={`/journal/${b.book}`}
                  className="rounded-lg border border-white/10 bg-white/[0.04] px-1.5 py-2 text-center transition hover:bg-white/12 sm:px-2"
                >
                  <div className="flex items-center justify-center gap-1 text-[11px] text-white/75 sm:text-[11.5px]">
                    <BookDot book={b.book} />
                    <span>{BOOKS[b.book].abbr}.</span>
                  </div>
                  <div className="mt-0.5 text-[14px] font-semibold sm:text-[15px]">{b.value}</div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>

      {entries.length === 0 ? (
        <Card>
          <EmptyState
            icon={FileText}
            title="ยังไม่มีรายการค้า"
            description="โหลดรายการค้าตัวอย่าง 20 รายการ หรือเริ่มบันทึกรายการเองจากแถบเมนูด้านซ้าย"
            action={<Button onClick={onLoad}><Database /> โหลดตัวอย่าง</Button>}
          />
        </Card>
      ) : (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiTile
              label="เงินสดคงเหลือ"
              value={cash}
              icon={Wallet}
              accent="#15803D"
              percent={cashIn ? Math.round((cash / cashIn) * 100) : 0}
              hint={`รับ ${money(cashIn)} · จ่าย ${money(cashOut)}`}
              to={`/ledger/${ACC.CASH}`}
            />
            <KpiTile
              label="ลูกหนี้การค้า"
              value={ar.control}
              icon={Users}
              accent="#2563EB"
              percent={arPct}
              hint={`เก็บเงินแล้ว ${arPct}% · ค้าง ${ar.parties.filter((p) => p.balance).length} ราย`}
              to="/sub/debtor"
            />
            <KpiTile
              label="เจ้าหนี้การค้า"
              value={ap.control}
              icon={Truck}
              accent="#C2410C"
              percent={apPct}
              hint={`ชำระหนี้แล้ว ${apPct}% · ค้าง ${ap.parties.filter((p) => p.balance).length} ราย`}
              to="/sub/creditor"
            />
            <KpiTile
              label="ขายสุทธิ"
              value={netSales}
              icon={ArrowUpRight}
              accent="#B08D57"
              percent={grossSales ? Math.round((netSales / grossSales) * 100) : 0}
              hint={`รวม ${money(grossSales)} · หัก ${money(salesAdj)}`}
              to={`/ledger/${ACC.SALES}`}
            />
          </div>

          <div className="mb-6 grid gap-6 xl:grid-cols-3">
            <Card className="xl:col-span-2">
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
                        <stop offset="0%" stopColor="#16A34A" />
                        <stop offset="100%" stopColor="#15803D" stopOpacity={0.75} />
                      </linearGradient>
                      <linearGradient id="cashOutGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#EA580C" />
                        <stop offset="100%" stopColor="#C2410C" stopOpacity={0.75} />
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

            <Card>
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
            <Card className="xl:col-span-2">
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
                        {cashLine ? (cashLine.dr ? <ArrowDownLeft className="size-4 text-success" /> : <ArrowUpRight className="size-4 text-[#C2410C]" />) : <FileText className="size-4 text-muted-foreground" />}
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

            <Card className="h-fit">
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
                <Button variant="outline" onClick={() => navigate('/trial')}>เปิดงบทดลองฉบับเต็ม <ArrowRight /></Button>
              </CardContent>
            </Card>
          </div>
        </>
      )}
      {confirm.node}
    </>
  )
}
