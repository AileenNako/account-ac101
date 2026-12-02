import * as Tooltip from '@radix-ui/react-tooltip'
import { Command } from 'cmdk'
import {
  ArrowDownLeft,
  ArrowUpRight,
  BookOpen,
  ChevronRight,
  Database,
  FlaskConical,
  HelpCircle,
  LayoutDashboard,
  ListTree,
  Menu,
  Moon,
  NotebookPen,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Printer,
  Scale,
  Search,
  Settings2,
  ShoppingCart,
  Store,
  Sun,
  Truck,
  Users,
  X,
} from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState, type ComponentType, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { BookDot } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Kbd } from '@/components/ui/primitives'
import { useLedger } from '@/hooks/useLedger'
import { BOOKS, BOOK_ORDER, type Book } from '@/lib/accounting'
import { monthLong } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useBooks } from '@/store/useBooks'

interface NavItem {
  to: string
  label: string
  icon: ComponentType<{ className?: string }>
  dot?: Book
  count?: number
}

const BOOK_ICON: Record<Book, ComponentType<{ className?: string }>> = {
  purchase: ShoppingCart,
  sales: Store,
  receipt: ArrowDownLeft,
  payment: ArrowUpRight,
  general: NotebookPen,
}

function useNav(): { title?: string; items: NavItem[] }[] {
  const entries = useBooks((s) => s.entries)
  return [
    {
      items: [
        { to: '/dashboard', label: 'ภาพรวม', icon: LayoutDashboard },
        { to: '/chart', label: 'ผังบัญชีและทะเบียน', icon: ListTree },
      ],
    },
    {
      title: 'สมุดรายวัน 5 เล่ม',
      items: BOOK_ORDER.map((b) => ({
        to: `/journal/${b}`,
        label: BOOKS[b].name,
        icon: BOOK_ICON[b],
        dot: b,
        count: entries.filter((e) => e.book === b).length,
      })),
    },
    {
      title: 'บัญชีแยกประเภท',
      items: [
        { to: '/ledger', label: 'แยกประเภททั่วไป', icon: BookOpen },
        { to: '/sub/debtor', label: 'ลูกหนี้รายตัว', icon: Users },
        { to: '/sub/creditor', label: 'เจ้าหนี้รายตัว', icon: Truck },
      ],
    },
    {
      title: 'รายงานและระบบ',
      items: [
        { to: '/trial', label: 'งบทดลอง', icon: Scale },
        { to: '/guide', label: 'วิธีใช้งาน', icon: HelpCircle },
        { to: '/settings', label: 'ข้อมูลและการทดสอบ', icon: Settings2 },
      ],
    },
  ]
}

function pageTitleOf(pathname: string): string {
  if (pathname === '/' || pathname === '/dashboard') return 'ภาพรวม'
  if (pathname === '/chart') return 'ผังบัญชีและทะเบียน'
  if (pathname.startsWith('/journal/')) {
    const b = pathname.split('/')[2] as Book
    return BOOKS[b]?.name ?? 'สมุดรายวัน'
  }
  if (pathname.startsWith('/ledger')) return 'บัญชีแยกประเภททั่วไป'
  if (pathname === '/sub/debtor') return 'บัญชีแยกประเภทย่อยลูกหนี้'
  if (pathname === '/sub/creditor') return 'บัญชีแยกประเภทย่อยเจ้าหนี้'
  if (pathname === '/trial') return 'งบทดลอง'
  if (pathname === '/guide') return 'วิธีใช้งาน'
  if (pathname === '/settings') return 'ข้อมูลและการทดสอบ'
  return 'ระบบบัญชี'
}

function BrandMark({ size = 'md', alt = '' }: { size?: 'sm' | 'md' | 'lg'; alt?: string }) {
  return (
    <img
      src={`${import.meta.env.BASE_URL}aileen-logo.png`}
      alt={alt}
      className={cn(
        'shrink-0 bg-[#16161d] object-cover ring-1 ring-[#d6b48a]/45 shadow-xs',
        size === 'sm' ? 'size-8 rounded-xl' : size === 'lg' ? 'size-12 rounded-2xl' : 'size-10 rounded-xl',
      )}
    />
  )
}

function RailTooltip({ label, badge, children }: { label: ReactNode; badge?: ReactNode; children: ReactNode }) {
  return (
    <Tooltip.Root delayDuration={120}>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          side="right"
          sideOffset={10}
          className="anim-pop z-50 flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5 text-[13px] font-medium text-foreground shadow-lg"
        >
          <span>{label}</span>
          {badge !== undefined && <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">{badge}</span>}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}

function Sidebar({ collapsed, onToggle, onNavigate }: { collapsed: boolean; onToggle?: () => void; onNavigate?: () => void }) {
  const { pathname } = useLocation()
  const groups = useNav()
  const company = useBooks((s) => s.company)
  const testMode = useBooks((s) => s.testMode)
  const isItemActive = (to: string) => (to === '/dashboard' ? pathname === '/dashboard' : pathname === to || pathname.startsWith(`${to}/`))

  const brand = (
    <Link
      to="/"
      title="กลับหน้าแรก"
      className={cn('flex items-center gap-3 pb-3.5 pt-4 transition-opacity hover:opacity-90', collapsed ? 'justify-center px-2' : 'px-4')}
    >
      <BrandMark alt={collapsed ? company.name : ''} />
      {!collapsed && (
        <div className="min-w-0">
          <div className="truncate text-[14.5px] font-semibold tracking-tight text-white">{company.name}</div>
          <div className="text-[11px] text-sidebar-muted">ระบบบัญชีสมุดรายวันเฉพาะ</div>
        </div>
      )}
    </Link>
  )

  return (
    <div
      className="flex h-full flex-col border-r border-white/[0.08] bg-sidebar text-sidebar-foreground"
      style={{ ['--border' as string]: 'rgba(255,255,255,0.08)' }}
    >
      {collapsed ? <RailTooltip label={`${company.name} · งวด ${monthLong(company.periodStart)}`}>{brand}</RailTooltip> : brand}

      <nav className={cn('no-scrollbar flex-1 overflow-y-auto pb-2 pt-1.5', collapsed ? 'px-2.5' : 'px-3')}>
        {groups.map((g, gi) => (
          <div key={gi} className={cn(gi > 0 && (collapsed ? 'mt-3 border-t border-white/10 pt-3' : 'mt-3'))}>
            {!collapsed && g.title && (
              <div className="px-3 pb-1 text-[10.5px] font-semibold uppercase tracking-wider text-sidebar-muted/90">{g.title}</div>
            )}
            <div className={cn('flex flex-col gap-0.5', collapsed && 'items-center gap-1.5')}>
              {g.items.map((it) => {
                const isActive = isItemActive(it.to)
                const link = (
                  <NavLink
                    key={it.to}
                    to={it.to}
                    end={it.to === '/dashboard'}
                    onClick={onNavigate}
                    className={cn(
                      'group relative flex items-center border-0 border-transparent outline-none transition-colors focus-visible:ring-2 focus-visible:ring-gold/60',
                      collapsed ? 'size-10 justify-center rounded-xl' : 'w-full gap-2.5 rounded-lg px-3 py-1.5 text-[13.5px]',
                      isActive ? 'bg-sidebar-active font-medium text-white shadow-xs ring-1 ring-white/10' : 'hover:bg-white/[0.07] hover:text-white',
                    )}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="nav-active"
                        className={cn('absolute left-0 w-[3px] rounded-r bg-gold', collapsed ? 'inset-y-2' : 'inset-y-1.5')}
                      />
                    )}
                    {it.dot ? (
                      collapsed ? (
                        <span className="relative grid size-5 place-items-center">
                          <it.icon className={cn('size-[18px]', isActive ? 'text-gold' : 'text-sidebar-muted group-hover:text-sidebar-foreground')} />
                          <span className="absolute -bottom-0.5 -right-0.5 size-2 rounded-full ring-2 ring-sidebar" style={{ background: BOOKS[it.dot].color }} />
                        </span>
                      ) : (
                        <BookDot book={it.dot} className="mx-1 size-2 shrink-0 ring-2 ring-white/15" />
                      )
                    ) : (
                      <it.icon className={cn('size-[17px] shrink-0', isActive ? 'text-gold' : 'text-sidebar-muted group-hover:text-sidebar-foreground')} />
                    )}
                    {!collapsed && <span className="flex-1 truncate">{it.label}</span>}
                    {!collapsed && it.count !== undefined && (
                      <span
                        className={cn(
                          'min-w-6 rounded-md px-1.5 text-center text-[11px] font-medium',
                          isActive ? 'bg-white/15 text-white' : 'bg-white/[0.06] text-sidebar-muted',
                        )}
                      >
                        {it.count}
                      </span>
                    )}
                    {collapsed && it.count !== undefined && it.count > 0 && (
                      <span className="absolute -right-1 -top-1 grid min-w-4 place-items-center rounded-full bg-white/15 px-1 text-[10px] font-semibold leading-4 text-white">
                        {it.count}
                      </span>
                    )}
                  </NavLink>
                )
                return collapsed ? (
                  <RailTooltip key={it.to} label={it.label} badge={it.count !== undefined ? `${it.count} รายการ` : undefined}>
                    {link}
                  </RailTooltip>
                ) : (
                  link
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className={cn('border-t border-white/10 p-3', collapsed && 'flex flex-col items-center gap-2 p-2.5')}>
        {!collapsed ? (
          <div className="mb-2 rounded-xl border border-[#d6b48a]/20 bg-gradient-to-br from-white/[0.04] to-[#7c8cc5]/[0.06] p-3">
            <div className="text-[11px] text-sidebar-muted">งวดบัญชี</div>
            <div className="text-[13px] font-medium text-white">{monthLong(company.periodStart)}</div>
            <div className="mt-1.5 flex items-center gap-1.5 text-[11.5px]">
              {testMode ? (
                <span className="flex items-center gap-1.5 text-[#eab668]">
                  <FlaskConical className="size-3.5" /> โหมดทดสอบเปิดอยู่
                </span>
              ) : (
                <span className="text-sidebar-muted">ข้อมูลสมมติ · AC101</span>
              )}
            </div>
          </div>
        ) : (
          testMode && (
            <RailTooltip label="โหมดทดสอบเปิดอยู่">
              <NavLink to="/settings" className="grid size-9 place-items-center rounded-lg bg-[#eab668]/15 text-[#eab668]">
                <FlaskConical className="size-4" />
              </NavLink>
            </RailTooltip>
          )
        )}

        {onToggle && (
          collapsed ? (
            <RailTooltip label="ขยายแถบเมนู">
              <button
                onClick={onToggle}
                aria-label="ขยายแถบเมนู"
                className="grid size-10 place-items-center rounded-xl text-sidebar-muted transition hover:bg-white/10 hover:text-white"
              >
                <PanelLeftOpen className="size-[18px]" />
              </button>
            </RailTooltip>
          ) : (
            <button
              onClick={onToggle}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-1.5 text-[12.5px] text-sidebar-muted transition hover:bg-white/10 hover:text-white"
            >
              <PanelLeftClose className="size-4" />
              <span>ย่อแถบเมนู</span>
            </button>
          )
        )}
      </div>
    </div>
  )
}

function CommandMenu({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const navigate = useNavigate()
  const groups = useNav()
  const loadSample = useBooks((s) => s.loadSample)
  const theme = useBooks((s) => s.theme)
  const setTheme = useBooks((s) => s.setTheme)
  const run = (fn: () => void) => {
    onOpenChange(false)
    setTimeout(fn, 50)
  }
  const item = 'flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-[14px] data-[selected=true]:bg-primary-soft data-[selected=true]:text-primary [&_svg]:size-4 [&_svg]:text-muted-foreground'
  const heading = '[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:text-[11.5px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-muted-foreground'
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent hideClose className="top-[10dvh] max-h-[78dvh] max-w-xl translate-y-0" aria-describedby={undefined}>
          <DialogTitle className="sr-only">ค้นหาคำสั่ง</DialogTitle>
          <Command className="flex min-h-0 flex-1 flex-col">
            <div className="flex shrink-0 items-center gap-3 border-b border-border px-4">
              <Search className="size-4 text-muted-foreground" />
              <Command.Input autoFocus placeholder="ค้นหาหน้า หรือคำสั่ง..." className="h-13 w-full bg-transparent py-4 text-[16px] outline-none placeholder:text-muted-foreground/70 sm:text-[15px]" />
              <Kbd className="hidden sm:inline-flex">Esc</Kbd>
            </div>
          <Command.List className={cn('min-h-0 flex-1 overflow-y-auto p-2', heading)}>
            <Command.Empty className="py-10 text-center text-[13px] text-muted-foreground">ไม่พบคำสั่ง</Command.Empty>
            <Command.Group heading="บันทึกรายการใหม่">
              {BOOK_ORDER.map((b) => (
                <Command.Item key={b} value={`บันทึก ใหม่ ${BOOKS[b].name}`} className={item} onSelect={() => run(() => navigate(`/journal/${b}?new=1`))}>
                  <Plus /> บันทึกรายการใน{BOOKS[b].name}
                  <BookDot book={b} className="ml-auto" />
                </Command.Item>
              ))}
            </Command.Group>
            <Command.Group heading="ไปที่หน้า">
              {groups.flatMap((g) => g.items).map((it) => (
                <Command.Item key={it.to} value={`ไปที่ ${it.label}`} className={item} onSelect={() => run(() => navigate(it.to))}>
                  <it.icon />
                  {it.label}
                </Command.Item>
              ))}
            </Command.Group>
            <Command.Group heading="คำสั่ง">
              <Command.Item value="โหลดตัวอย่าง รายการค้า" className={item} onSelect={() => run(() => { loadSample(); toast.success('โหลดรายการค้าตัวอย่าง 20 รายการแล้ว') })}>
                <Database /> โหลดรายการค้าตัวอย่าง
              </Command.Item>
              <Command.Item value="สลับ โหมดมืด สว่าง theme" className={item} onSelect={() => run(() => setTheme(theme === 'dark' ? 'light' : 'dark'))}>
                {theme === 'dark' ? <Sun /> : <Moon />} สลับเป็นโหมด{theme === 'dark' ? 'สว่าง' : 'มืด'}
              </Command.Item>
              <Command.Item value="พิมพ์ หน้านี้ print" className={item} onSelect={() => run(() => window.print())}>
                <Printer /> พิมพ์หน้านี้
              </Command.Item>
            </Command.Group>
          </Command.List>
        </Command>
      </DialogContent>
    </Dialog>
  )
}

function StatusPill() {
  const { healthy, tb, warnings } = useLedger()
  const entries = useBooks((s) => s.entries)
  const navigate = useNavigate()
  if (!entries.length) return null
  const err = !tb.balanced
  return (
    <button
      onClick={() => navigate('/trial')}
      title={healthy ? 'งบทดลองสมดุล' : err ? 'งบทดลองไม่สมดุล' : `มีคำเตือน ${warnings.length} รายการ`}
      className={cn(
        'flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-2.5 py-1 text-[12px] font-medium transition-colors sm:px-3 sm:text-[12.5px]',
        healthy ? 'border-success/25 bg-success-soft text-success' : err ? 'border-danger/25 bg-danger-soft text-danger' : 'border-warning/25 bg-warning-soft text-warning',
      )}
    >
      <span className="relative flex size-2">
        {!healthy && <span className="absolute inline-flex size-full animate-ping rounded-full bg-current opacity-60" />}
        <span className="relative inline-flex size-2 rounded-full bg-current" />
      </span>
      <span className="hidden sm:inline">{healthy ? 'งบทดลองสมดุล' : err ? 'งบทดลองไม่สมดุล' : `คำเตือน ${warnings.length}`}</span>
      <span className="sm:hidden">{healthy ? 'สมดุล' : err ? 'ไม่สมดุล' : `เตือน ${warnings.length}`}</span>
    </button>
  )
}

/** แถบเมนูด้านล่างสำหรับมือถือ (lg:hidden) */
function MobileBottomNav({ onOpenMenu }: { onOpenMenu: () => void }) {
  const { pathname } = useLocation()
  const isJournal = pathname.startsWith('/journal')
  const isLedger = pathname.startsWith('/ledger')

  const tabCls = (active: boolean) =>
    cn(
      'flex flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium transition-colors',
      active ? 'text-primary [&_svg]:rounded-full [&_svg]:bg-primary-soft [&_svg]:px-2 [&_svg]:py-0.5 [&_svg]:w-10 [&_svg]:h-6' : 'text-muted-foreground hover:text-foreground',
    )

  return (
    <nav
      aria-label="เมนูหลักมือถือ"
      className="no-print fixed inset-x-0 bottom-0 z-30 flex items-stretch border-t border-border bg-card/95 backdrop-blur-md lg:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <NavLink to="/dashboard" end className={({ isActive }) => tabCls(isActive)}>
        <LayoutDashboard className="size-5" />
        <span>ภาพรวม</span>
      </NavLink>
      <NavLink to="/journal/purchase" className={() => tabCls(isJournal)}>
        <NotebookPen className="size-5" />
        <span>สมุด 5 เล่ม</span>
      </NavLink>
      <NavLink to="/ledger" className={() => tabCls(isLedger)}>
        <BookOpen className="size-5" />
        <span>แยกประเภท</span>
      </NavLink>
      <NavLink to="/trial" className={({ isActive }) => tabCls(isActive)}>
        <Scale className="size-5" />
        <span>งบทดลอง</span>
      </NavLink>
      <button type="button" onClick={onOpenMenu} className={tabCls(false)}>
        <Menu className="size-5" />
        <span>เพิ่มเติม</span>
      </button>
    </nav>
  )
}

export function AppLayout() {
  const location = useLocation()
  const theme = useBooks((s) => s.theme)
  const setTheme = useBooks((s) => s.setTheme)
  const company = useBooks((s) => s.company)
  const testMode = useBooks((s) => s.testMode)
  const collapsed = useBooks((s) => s.sidebarCollapsed)
  const setCollapsed = useBooks((s) => s.setSidebarCollapsed)
  const [cmdOpen, setCmdOpen] = useState(false)
  const [mobileNav, setMobileNav] = useState(false)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCmdOpen((o) => !o)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [location.pathname])

  const pageName = pageTitleOf(location.pathname)

  return (
    <div className="app-atmo min-h-screen overflow-x-clip">
      <aside className={cn('no-print fixed inset-y-0 left-0 z-30 hidden transition-[width] duration-200 lg:block', collapsed ? 'w-[72px]' : 'w-[248px]')}>
        <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} />
      </aside>

      <AnimatePresence>
        {mobileNav && (
          <>
            <motion.div className="no-print fixed inset-0 z-40 bg-[#101016]/60 backdrop-blur-[2px] lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMobileNav(false)} />
            <motion.aside
              className="no-print fixed inset-y-0 left-0 z-50 h-[100dvh] w-[272px] max-w-[85vw] shadow-2xl lg:hidden"
              style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
              initial={{ x: -290 }}
              animate={{ x: 0 }}
              exit={{ x: -290 }}
              transition={{ type: 'spring', damping: 30, stiffness: 320 }}
            >
              <Sidebar collapsed={false} onNavigate={() => setMobileNav(false)} />
              <button className="absolute right-3 top-3.5 rounded-lg p-1.5 text-white/75 hover:bg-white/10 hover:text-white" onClick={() => setMobileNav(false)} aria-label="ปิดเมนู">
                <X className="size-4" />
              </button>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div className={cn('print-root pb-[calc(5rem+env(safe-area-inset-bottom))] transition-[padding] duration-200 lg:pb-0', collapsed ? 'lg:pl-[72px]' : 'lg:pl-[248px]')}>
        {/* Floating Pill Header — เชื่อมภาษาการออกแบบกับแถบเมนูแคปซูลหน้าแรก */}
        <div
          className="no-print sticky top-0 z-20 mx-auto max-w-[1400px] px-3 pt-3 sm:px-8 sm:pt-4"
          style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}
        >
          <header className="flex h-14 items-center gap-1.5 rounded-full border border-border/80 bg-card/92 px-2.5 shadow-[0_1px_0_rgba(22,22,29,0.04),0_12px_28px_-18px_rgba(22,22,29,0.28)] backdrop-blur-md sm:h-[58px] sm:gap-3 sm:px-5">
            <div className="flex min-w-0 flex-1 items-center gap-2 lg:hidden">
              <button
                type="button"
                onClick={() => setMobileNav(true)}
                aria-label="เปิดเมนู"
                className="grid size-9 shrink-0 place-items-center rounded-full text-foreground hover:bg-muted"
              >
                <Menu className="size-5" />
              </button>
              <Link to="/" className="shrink-0" title="กลับหน้าแรก">
                <BrandMark size="sm" />
              </Link>
              <div className="min-w-0 flex-1">
                <div className="truncate -mt-1 pt-1.5 text-[13.5px] font-semibold leading-relaxed text-foreground">{pageName}</div>
                <div className="truncate -mt-1 text-[10.5px] leading-relaxed text-muted-foreground">{company.name}</div>
              </div>
            </div>

            <div className="hidden min-w-0 items-center gap-2 text-[13px] text-muted-foreground lg:flex">
              <Link to="/" className="shrink-0 whitespace-nowrap font-medium text-foreground transition-opacity hover:opacity-65">
                {company.name}
              </Link>
              <ChevronRight className="size-3.5 shrink-0 opacity-50" />
              <span className="truncate rounded-full bg-primary-soft px-2.5 py-0.5 text-[12.5px] font-medium text-primary">{pageName}</span>
            </div>

            <div className="hidden flex-1 lg:block" />

            <button
              onClick={() => setCmdOpen(true)}
              aria-label="ค้นหาหน้าหรือคำสั่ง"
              className="hidden h-9 w-full max-w-[200px] shrink-0 items-center gap-2 rounded-full border border-border bg-background/75 px-3.5 text-[13px] text-muted-foreground transition hover:border-border-strong hover:text-foreground md:flex xl:max-w-[250px]"
            >
              <Search className="size-3.5 shrink-0" />
              <span className="flex-1 truncate text-left">ค้นหาหน้าหรือคำสั่ง...</span>
              <Kbd>Ctrl K</Kbd>
            </button>

            <Button size="icon" variant="ghost" className="shrink-0 rounded-full md:hidden" onClick={() => setCmdOpen(true)} aria-label="ค้นหาคำสั่ง">
              <Search className="size-[18px]" />
            </Button>

            <StatusPill />

            <Button
              size="icon"
              variant="outline"
              className="size-9 shrink-0 rounded-full"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label="สลับโหมดสี"
              title={theme === 'dark' ? 'สลับเป็นธีมสว่าง' : 'สลับเป็นธีมมืด'}
            >
              {theme === 'dark' ? <Sun className="size-4 text-[#d6b48a]" /> : <Moon className="size-4 text-primary" />}
            </Button>
          </header>
        </div>

        {testMode && (
          <div className="no-print mx-auto mt-3 max-w-[1400px] px-3 sm:px-8">
            <div className="flex flex-wrap items-center justify-center gap-2 rounded-full border border-warning/30 bg-warning-soft px-4 py-1.5 text-center text-[12.5px] font-medium text-warning sm:text-[13px]">
              <FlaskConical className="size-4 shrink-0" />
              <span>โหมดทดสอบเปิดอยู่ — ระบบยอมให้บันทึกรายการที่ไม่สมดุลเพื่อสาธิตการแจ้งเตือน</span>
              <NavLink to="/settings" className="underline underline-offset-2">ปิดโหมดทดสอบ</NavLink>
            </div>
          </div>
        )}

        <main className="print-main mx-auto max-w-[1400px] px-3.5 py-5 sm:px-8 sm:py-7">
          <motion.div key={location.pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, ease: [0.22, 0.7, 0.2, 1] }}>
            <Outlet />
          </motion.div>
        </main>

        <footer className="no-print mx-auto max-w-[1400px] px-4 pb-8 pt-2 sm:px-8">
          <div className="flex flex-col gap-2 border-t border-border/70 pt-4 text-[12px] text-muted-foreground md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span className="font-semibold text-foreground">จัดทำโดยกลุ่มที่ 4 A1</span>
              <span className="opacity-45">·</span>
              <span>
                นายเตชินท์ จันทร์ชูวงษ์ <span className="num text-foreground/85">2610211100016</span>
              </span>
              <span className="opacity-45">·</span>
              <span>
                นายวิวิธชัย สินสอน <span className="num text-foreground/85">2610211100003</span>
              </span>
            </div>
            <div className="text-[11.5px] text-muted-foreground/85">
              งานรายวิชา AC101 การบัญชีเบื้องต้น · ข้อมูลสมมติทั้งหมด · พัฒนาโดยใช้ AI ช่วย (เปิดเผยตามแบบบันทึกการใช้ AI)
            </div>
          </div>
        </footer>
      </div>

      <MobileBottomNav onOpenMenu={() => setMobileNav(true)} />
      <CommandMenu open={cmdOpen} onOpenChange={setCmdOpen} />
    </div>
  )
}
