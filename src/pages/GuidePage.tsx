import {
  ArrowRight,
  BookOpen,
  BookText,
  Calculator,
  CheckCircle2,
  Database,
  Eye,
  FileSpreadsheet,
  FlaskConical,
  HelpCircle,
  Keyboard,
  Moon,
  NotebookPen,
  Printer,
  Scale,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { BookDot, PageHeader } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle, Kbd } from '@/components/ui/primitives'
import { BOOKS, BOOK_ORDER, type Book } from '@/lib/accounting'
import { useBooks } from '@/store/useBooks'

const STEPS = [
  {
    no: '01',
    title: 'เริ่มต้นใช้งาน (โหลดตัวอย่างหรือเริ่มใหม่)',
    desc: 'ที่หน้าแรกหรือหน้าแดชบอร์ด กดปุ่ม "โหลดตัวอย่าง" เพื่อดึงรายการค้าสมมติ 20 รายการ ครบทั้ง 5 เล่ม และเห็นงบทดลองสมดุล 254,060.00 บาททันที หรือกด "บันทึกรายการเอง" เพื่อกรอกข้อมูลใหม่',
    icon: Database,
    to: '/dashboard',
    action: 'ไปหน้าแดชบอร์ด',
  },
  {
    no: '02',
    title: 'เลือกสมุดรายวันให้ตรงลักษณะรายการค้า',
    desc: 'เปิดเมนู "สมุดรายวัน 5 เล่ม" ทางแถบซ้าย (หรือแท็บด้านบนบนมือถือ) แต่ละสมุดมีกล่องคำแนะนำ "บันทึกในเล่มนี้ / ไม่บันทึกในเล่มนี้" ช่วยป้องกันการลงผิดเล่ม',
    icon: NotebookPen,
    to: '/journal/receipt',
    action: 'เปิดสมุดรายวัน',
  },
  {
    no: '03',
    title: 'บันทึกรายการและตรวจสมดุลแบบสด',
    desc: 'กด "+ บันทึกรายการ" (หรือกดปุ่ม N) กรอกวันที่ เลขที่เอกสาร คู่ค้า และจำนวนเงิน ใช้ปุ่มเครื่องคิดเลขคำนวณส่วนลด 2/10 หรือไม้กายสิทธิ์เติมเงินสดให้สมดุล ระบบตรวจกฎ V-01 ถึง V-05 ทันทีขณะพิมพ์',
    icon: Calculator,
    to: '/journal/purchase?new=1',
    action: 'ลองบันทึกรายการ',
  },
  {
    no: '04',
    title: 'ดูการผ่านรายการอัตโนมัติและแยกประเภท',
    desc: 'คลิกจุดสามจุด (⋯) บนรายการใดก็ได้แล้วเลือก "ดูการผ่านรายการ" เพื่อเห็นภาพ 3 ขั้น (สมุด → แยกประเภททั่วไป → บัญชีย่อย) และเปิดหน้าแยกประเภทเพื่อสลับดูแบบตัว T หรือ 3 ช่อง',
    icon: Eye,
    to: '/ledger',
    action: 'เปิดแยกประเภททั่วไป',
  },
  {
    no: '05',
    title: 'ตรวจงบทดลองและเทียบบัญชีคุม',
    desc: 'เปิดหน้า "ลูกหนี้รายตัว / เจ้าหนี้รายตัว" เพื่อดูยอดบัญชีย่อยเทียบกับบัญชีคุม (102 / 201) และเปิด "งบทดลอง" เพื่อตรวจว่ายอดรวมเดบิต = เครดิต พร้อมแถบสถานะสีเขียว/แดง',
    icon: Scale,
    to: '/trial',
    action: 'เปิดหน้างบทดลอง',
  },
  {
    no: '06',
    title: 'ทดสอบรายการผิด พิมพ์ A4 และส่งออกไฟล์',
    desc: 'ไปที่ "ข้อมูลและการทดสอบ" เพื่อเปิด "โหมดทดสอบ" ลองเพิ่มรายการไม่สมดุล (Dr 1,000 ≠ Cr 900) ดูแถบเตือน W-01 ตามใบงานข้อ 5.6 รวมถึงสั่งพิมพ์ PDF A4 และส่งออก Excel / JSON',
    icon: FlaskConical,
    to: '/settings',
    action: 'เปิดโหมดทดสอบ/ตั้งค่า',
  },
]

const BOOK_GUIDE: { book: Book; rule: string; examples: string; notHere: string }[] = [
  {
    book: 'purchase',
    rule: 'ซื้อสินค้าเพื่อขายเป็นเงินเชื่อเท่านั้น',
    examples: 'ซื้อสินค้าเชื่อเงื่อนไข 2/10, n/30 จากเจ้าหนี้การค้า',
    notHere: 'ซื้อเงินสด (ลงจ่ายเงิน) · ซื้ออุปกรณ์เป็นเงินเชื่อ (ลงทั่วไป)',
  },
  {
    book: 'sales',
    rule: 'ขายสินค้าเป็นเงินเชื่อเท่านั้น',
    examples: 'ขายสินค้าเชื่อเงื่อนไข 2/10 หรือ 1/10 ให้ลูกหนี้การค้า',
    notHere: 'ขายเงินสด (ลงรับเงิน) · รับคืนสินค้า (ลงทั่วไป)',
  },
  {
    book: 'receipt',
    rule: 'ทุกรายการที่มีการรับเงินสด',
    examples: 'เจ้าของนำเงินสดมาลงทุน · ขายสด · รับชำระหนี้ (มี/ไม่มีส่วนลดจ่าย)',
    notHere: 'ขายสินค้าเป็นเงินเชื่อ (ลงสมุดขาย)',
  },
  {
    book: 'payment',
    rule: 'ทุกรายการที่มีการจ่ายเงินสด',
    examples: 'จ่ายชำระหนี้ (มี/ไม่มีส่วนลดรับ) · ซื้อสินค้าสด · จ่ายค่าเช่า/เงินเดือน/ค่าไฟ',
    notHere: 'ซื้อสินค้าเป็นเงินเชื่อ (ลงสมุดซื้อ)',
  },
  {
    book: 'general',
    rule: 'รายการที่บันทึกในสมุดเฉพาะ 4 เล่มไม่ได้',
    examples: 'ส่งคืนสินค้า · รับคืนสินค้า · ซื้อชั้นวางสินค้าเป็นเงินเชื่อ · ถอนสินค้าไปใช้ส่วนตัว',
    notHere: 'รายการที่มีเงินสดเข้า-ออก (ระบบเตือน V-05)',
  },
]

const CHECK_CODES = [
  { code: 'V-01', kind: 'ตรวจก่อนบันทึก', tone: 'danger' as const, desc: 'ยอดเดบิตไม่เท่ากับเครดิต (ระบบไม่ให้บันทึกในโหมดปกติ)' },
  { code: 'V-02', kind: 'ตรวจก่อนบันทึก', tone: 'danger' as const, desc: 'ไม่ระบุวันที่ หรือวันที่อยู่นอกงวดบัญชีที่ตั้งไว้' },
  { code: 'V-03', kind: 'ตรวจก่อนบันทึก', tone: 'danger' as const, desc: 'จำนวนเงินติดลบ หรือเป็นศูนย์ทั้งรายการ' },
  { code: 'V-04', kind: 'ตรวจก่อนบันทึก', tone: 'danger' as const, desc: 'ใช้บัญชีคุม 102/201 โดยไม่เลือกชื่อลูกหนี้หรือเจ้าหนี้' },
  { code: 'V-05', kind: 'ตรวจก่อนบันทึก', tone: 'warning' as const, desc: 'บันทึกบัญชีเงินสด (101) ในสมุดรายวันทั่วไป' },
  { code: 'W-01', kind: 'แจ้งเตือนงบทดลอง', tone: 'danger' as const, desc: 'งบทดลองไม่สมดุล แสดงผลต่างและชี้รายการที่ไม่สมดุล' },
  { code: 'W-02 / W-03', kind: 'แจ้งเตือนบัญชีคุม', tone: 'warning' as const, desc: 'ยอดรวมบัญชีย่อยลูกหนี้/เจ้าหนี้ ไม่ตรงกับบัญชีคุม 102/201' },
  { code: 'W-04', kind: 'แจ้งเตือนงบทดลอง', tone: 'warning' as const, desc: 'บัญชีมียอดคงเหลือผิดด้านจากยอดปกติ' },
]

const SHORTCUTS = [
  { keys: ['Ctrl', 'K'], label: 'เปิดหน้าต่างค้นหาหน้าและคำสั่งด่วนจากทุกหน้า' },
  { keys: ['N'], label: 'เปิดแผงบันทึกรายการใหม่ในสมุดรายวันปัจจุบัน' },
  { keys: ['Ctrl', 'Enter'], label: 'บันทึกและผ่านรายการขณะอยู่ในฟอร์มบันทึก' },
  { keys: ['Esc'], label: 'ปิดแผงบันทึกหรือหน้าต่างป๊อปอัป' },
]

export function GuidePage() {
  const navigate = useNavigate()
  const loadSample = useBooks((s) => s.loadSample)

  const handleLoadAndGo = () => {
    loadSample()
    toast.success('โหลดรายการค้าตัวอย่าง 20 รายการแล้ว', {
      description: 'พร้อมดูผลในหน้าแดชบอร์ด สมุด 5 เล่ม และงบทดลอง',
    })
    navigate('/dashboard')
  }

  return (
    <>
      <PageHeader
        eyebrow={<><HelpCircle className="size-3.5 text-primary" /> คู่มือการใช้งานระบบ</>}
        title={
          <span className="tracking-[-0.025em]">
            วิธีใช้งานระบบบัญชี <span className="text-primary">ไอลีน</span>
          </span>
        }
        description="คู่มือครบทุกขั้นตอน ตั้งแต่เริ่มต้นโหลดข้อมูล เลือกสมุดรายวัน 5 เล่ม ตรวจการผ่านรายการ ทดสอบรายการผิด จนถึงพิมพ์ A4 และส่งออก Excel"
        actions={
          <>
            <Button variant="outline" className="rounded-full" onClick={() => navigate('/dashboard')}>
              กลับหน้าแดชบอร์ด
            </Button>
            <Button className="rounded-full" onClick={handleLoadAndGo}>
              <Database /> โหลดตัวอย่าง 20 รายการ
            </Button>
          </>
        }
      />

      {/* Quick Start Banner */}
      <div className="relative mb-6 overflow-hidden rounded-3xl bg-[#16161d] p-6 text-[#f4f2fa] shadow-md ring-1 ring-[#d6b48a]/22 sm:p-7">
        <div className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-[#7c8cc5] opacity-20 blur-3xl" />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-[#d6b48a]/30 bg-white/[0.05] px-3 py-1 text-[12px] text-[#e8e5f2]">
              <Sparkles className="size-3.5 text-[#d6b48a]" /> เริ่มต้นได้ใน 1 คลิก (สำหรับผู้ตรวจและนักศึกษา)
            </div>
            <h2 className="text-[19px] font-medium tracking-tight text-white sm:text-[22px]">
              กดปุ่ม <span className="text-[#d6b48a]">"โหลดตัวอย่าง"</span> เพื่อเติมรายการค้าสมมติครบ 20 รายการทันที
            </h2>
            <p className="mt-1 text-[13.5px] text-[#cbc7d6]">
              ข้อมูลทั้งหมดเก็บในเบราว์เซอร์เครื่องนี้เท่านั้น (localStorage) ไม่มีข้อมูลจริงของบุคคลหรือกิจการใด และลบหรือรีเซ็ตได้ทุกเมื่อ
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2.5">
            <button type="button" onClick={handleLoadAndGo} className="aileen-pill bg-white text-[#16161d] hover:bg-[#f7f5fc]">
              โหลดตัวอย่างเลย
              <span className="aileen-pill-dot" aria-hidden="true">
                <svg viewBox="0 0 12 12" fill="none">
                  <path d="M4.5 2.5 8 6l-3.5 3.5" stroke="#16161d" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* 6-Step Complete Workflow */}
      <Card className="mb-6 overflow-hidden bg-card/94 backdrop-blur-xs">
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2"><BookText className="size-4 text-primary" /> ขั้นตอนการใช้งานครบวงจร (6 ขั้นตอน)</CardTitle>
            <CardDescription>เรียงตามลำดับวงจรบัญชีของระบบสมุดรายวันเฉพาะ และเกณฑ์ใบงาน AC101</CardDescription>
          </div>
        </CardHeader>
        <div className="grid grid-cols-1 divide-y divide-border md:grid-cols-2 md:divide-y-0 xl:grid-cols-3">
          {STEPS.map((st, idx) => (
            <div
              key={st.no}
              className={`flex flex-col justify-between p-5 sm:p-6 ${
                idx < 4 ? 'md:border-b md:border-border' : ''
              } ${idx < 3 ? 'xl:border-b' : 'xl:border-b-0'} ${idx % 2 === 0 ? 'md:border-r md:border-border xl:border-r-0' : ''} ${
                idx % 3 !== 2 ? 'xl:border-r xl:border-border' : ''
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-0.5 font-mono text-[12px] font-semibold text-primary">
                    STEP {st.no}
                  </span>
                  <span className="grid size-8 place-items-center rounded-full border border-border bg-background text-primary">
                    <st.icon className="size-4" />
                  </span>
                </div>
                <h3 className="mt-3.5 text-[15px] font-semibold text-foreground">{st.title}</h3>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted-foreground">{st.desc}</p>
              </div>
              <Link
                to={st.to}
                className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-primary underline-offset-4 hover:underline"
              >
                {st.action} <ArrowRight className="size-3.5" />
              </Link>
            </div>
          ))}
        </div>
      </Card>

      {/* 5-Journal Selection Matrix */}
      <Card className="mb-6 overflow-hidden bg-card/94 backdrop-blur-xs">
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2"><BookOpen className="size-4 text-primary" /> วิธีเลือกสมุดรายวันทั้ง 5 เล่มให้ถูกต้อง</CardTitle>
            <CardDescription>หลักการจำแนกรายการค้าเพื่อป้องกันการบันทึกผิดเล่ม (คลิกชื่อสมุดเพื่อเปิดใช้งานได้ทันที)</CardDescription>
          </div>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="ledger">
            <thead>
              <tr>
                <th className="w-44">สมุดรายวัน</th>
                <th>เงื่อนไขที่บันทึกในเล่มนี้</th>
                <th>ตัวอย่างรายการค้า</th>
                <th>รายการที่ห้ามลงเล่มนี้</th>
              </tr>
            </thead>
            <tbody>
              {BOOK_ORDER.map((b) => {
                const row = BOOK_GUIDE.find((x) => x.book === b)!
                const meta = BOOKS[b]
                return (
                  <tr key={b}>
                    <td className="whitespace-nowrap">
                      <Link to={`/journal/${b}`} className="inline-flex items-center gap-2 font-medium text-foreground hover:text-primary hover:underline">
                        <BookDot book={b} />
                        <span>{meta.name}</span>
                        <span className="font-mono text-[11.5px] text-muted-foreground">({meta.abbr}.)</span>
                      </Link>
                    </td>
                    <td className="font-medium text-foreground">{row.rule}</td>
                    <td className="text-muted-foreground">{row.examples}</td>
                    <td className="text-[13px] text-muted-foreground">{row.notHere}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Validation & Warnings + Shortcuts & Features */}
      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="min-w-0 bg-card/94 backdrop-blur-xs">
          <CardHeader>
            <div>
              <CardTitle className="flex items-center gap-2"><ShieldCheck className="size-4 text-primary" /> รหัสตรวจสอบและแจ้งเตือนอัตโนมัติ (V / W)</CardTitle>
              <CardDescription>ระบบตรวจความถูกต้องทั้งก่อนบันทึกและในหน้างบทดลอง</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-2.5">
            {CHECK_CODES.map((c) => (
              <div key={c.code} className="flex items-start gap-3 rounded-xl border border-border bg-background/60 px-3.5 py-2.5">
                <Badge tone={c.tone} className="mt-0.5 shrink-0 font-mono">{c.code}</Badge>
                <div className="min-w-0 flex-1 text-[13px]">
                  <span className="font-medium text-foreground">{c.desc}</span>
                  <div className="text-[11.5px] text-muted-foreground">{c.kind}</div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="flex min-w-0 flex-col gap-6">
          <Card className="bg-card/94 backdrop-blur-xs">
            <CardHeader>
              <div>
                <CardTitle className="flex items-center gap-2"><Keyboard className="size-4 text-primary" /> คีย์ลัดสำหรับใช้งานบนคอมพิวเตอร์</CardTitle>
                <CardDescription>ช่วยบันทึกรายการและสลับหน้าได้รวดเร็วขึ้น</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="flex flex-col gap-2.5">
              {SHORTCUTS.map((s) => (
                <div key={s.label} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background/60 px-3.5 py-2.5 text-[13px]">
                  <span className="text-foreground">{s.label}</span>
                  <span className="flex shrink-0 items-center gap-1">
                    {s.keys.map((k, i) => (
                      <span key={k} className="inline-flex items-center gap-1">
                        {i > 0 && <span className="text-[11px] text-muted-foreground">+</span>}
                        <Kbd>{k}</Kbd>
                      </span>
                    ))}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="bg-card/94 backdrop-blur-xs">
            <CardHeader>
              <div>
                <CardTitle className="flex items-center gap-2"><CheckCircle2 className="size-4 text-success" /> เครื่องมือเสริมในระบบ</CardTitle>
                <CardDescription>รองรับการส่งงาน การนำเสนอ และการใช้งานทุกอุปกรณ์</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-border bg-background/60 p-3.5">
                <div className="flex items-center gap-2 text-[13.5px] font-semibold text-foreground"><Printer className="size-4 text-primary" /> พิมพ์เอกสาร A4 / PDF</div>
                <p className="mt-1 text-[12.5px] text-muted-foreground">บังคับธีมสว่างขาว-ดำคมชัดอัตโนมัติ พร้อมจัดแนวตั้ง (งบทดลอง) และแนวนอน (สมุดรับ/จ่าย)</p>
              </div>
              <div className="rounded-xl border border-border bg-background/60 p-3.5">
                <div className="flex items-center gap-2 text-[13.5px] font-semibold text-foreground"><FileSpreadsheet className="size-4 text-primary" /> ส่งออก Excel & JSON</div>
                <p className="mt-1 text-[12.5px] text-muted-foreground">ดาวน์โหลดไฟล์ Excel ครบทุกสมุดและงบทดลอง หรือสำรองข้อมูลเป็น JSON ย้ายข้ามเครื่องได้</p>
              </div>
              <div className="rounded-xl border border-border bg-background/60 p-3.5">
                <div className="flex items-center gap-2 text-[13.5px] font-semibold text-foreground"><Moon className="size-4 text-primary" /> รองรับ 2 ธีม (สว่าง / มืด)</div>
                <p className="mt-1 text-[12.5px] text-muted-foreground">กดปุ่มพระจันทร์/พระอาทิตย์มุมขวาบนเพื่อสลับธีมตามความสบายตาได้ทุกหน้า</p>
              </div>
              <div className="rounded-xl border border-border bg-background/60 p-3.5">
                <div className="flex items-center gap-2 text-[13.5px] font-semibold text-foreground"><Smartphone className="size-4 text-primary" /> ใช้งานบนมือถือ & แท็บเล็ต</div>
                <p className="mt-1 text-[12.5px] text-muted-foreground">มีแถบเมนูด้านล่าง (Bottom Nav) และสลับมุมมอง "การ์ด / ตาราง" ในหน้าสมุดรายวันได้</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Footer quick links */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card/90 px-5 py-4 text-[13px]">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Users className="size-4 text-primary" />
          <span>พร้อมใช้งานแล้ว? ลองดูการผ่านรายการหรือเปิดงบทดลองได้เลย</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" className="rounded-full" onClick={() => navigate('/sub/debtor')}>ลูกหนี้รายตัว</Button>
          <Button size="sm" variant="outline" className="rounded-full" onClick={() => navigate('/trial')}>งบทดลอง</Button>
          <Button size="sm" className="rounded-full" onClick={() => navigate('/dashboard')}>ไปหน้าแดชบอร์ด <ArrowRight /></Button>
        </div>
      </div>
    </>
  )
}
