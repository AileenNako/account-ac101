import { ArrowUpRight, ListTree, Lock, Pencil, Plus, Search, ShieldCheck, Trash2, Truck, Users, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { EmptyState, PageHeader, useConfirm } from '@/components/common'
import { Button } from '@/components/ui/button'
import { SelectMenu, type SelectMenuOption } from '@/components/ui/controls'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Badge, Card, Field, Input } from '@/components/ui/primitives'
import { ACC, ACCOUNT_TYPE_LABEL, SYSTEM_ACCOUNTS, type Account, type Party, type PartyKind } from '@/lib/accounting'
import { cn } from '@/lib/utils'
import { useBooks } from '@/store/useBooks'

const TYPE_META: Record<Account['type'], { num: string; color: string; defaultNormal: Account['normal'] }> = {
  asset: { num: '1', color: '#5468B8', defaultNormal: 'dr' },
  liability: { num: '2', color: '#C4644A', defaultNormal: 'cr' },
  equity: { num: '3', color: '#8666BA', defaultNormal: 'cr' },
  revenue: { num: '4', color: '#228757', defaultNormal: 'cr' },
  expense: { num: '5', color: '#B58D58', defaultNormal: 'dr' },
}

const ACCOUNT_TYPE_OPTIONS: SelectMenuOption<Account['type']>[] = (Object.keys(ACCOUNT_TYPE_LABEL) as Account['type'][]).map((k) => ({
  value: k,
  label: ACCOUNT_TYPE_LABEL[k],
  badge: TYPE_META[k].num,
  dot: TYPE_META[k].color,
  hint: TYPE_META[k].defaultNormal === 'dr' ? 'Dr' : 'Cr',
}))

const TERM_PRESETS = ['2/10, n/30', '1/10, n/30', 'n/30', 'เงินสด']

function AccountDialog({ value, onClose }: { value: { acc: Account; original?: string } | null; onClose: () => void }) {
  const accounts = useBooks((s) => s.accounts)
  const upsert = useBooks((s) => s.upsertAccount)
  const [form, setForm] = useState<Account | null>(null)
  const f = form ?? value?.acc
  const isSystem = !!value?.original && SYSTEM_ACCOUNTS.includes(value.original)
  if (!value || !f) return null

  const dup = f.code !== value.original && accounts.some((a) => a.code === f.code)
  const codeInvalid = f.code.length > 0 && !/^\d{3,4}$/.test(f.code)
  const valid = /^\d{3,4}$/.test(f.code) && f.name.trim().length > 0 && !dup
  const isContra = f.normal !== TYPE_META[f.type].defaultNormal

  const set = (p: Partial<Account>) => setForm({ ...f, ...p })
  const handleClose = () => {
    setForm(null)
    onClose()
  }

  return (
    <Dialog open onOpenChange={(o) => { if (!o) handleClose() }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="grid size-7 place-items-center rounded-lg bg-primary-soft text-primary">
              <ListTree className="size-4" />
            </span>
            {value.original ? 'แก้ไขบัญชี' : 'เพิ่มบัญชีใหม่'}
          </DialogTitle>
          <DialogDescription>
            {isSystem
              ? 'บัญชีระบบใช้เป็นช่องเฉพาะของสมุดรายวัน แก้ไขได้เฉพาะชื่อบัญชีและหมายเหตุ'
              : 'กำหนดเลขที่ ชื่อ หมวดบัญชี และด้านยอดปกติให้สอดคล้องกับหมวด 1–5'}
          </DialogDescription>
        </DialogHeader>

        <DialogBody className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            label="เลขที่บัญชี"
            hint={
              dup ? (
                <span className="text-danger">เลขที่บัญชีนี้มีอยู่แล้ว</span>
              ) : codeInvalid ? (
                <span className="text-danger">กรุณากรอกตัวเลข 3–4 หลัก</span>
              ) : isSystem ? (
                'บัญชีระบบ ล็อกเลขที่บัญชี'
              ) : (
                `เช่น ${TYPE_META[f.type].num}14 (ตัวเลข 3–4 หลัก)`
              )
            }
          >
            <Input
              value={f.code}
              disabled={isSystem}
              inputMode="numeric"
              placeholder={`${TYPE_META[f.type].num}14`}
              className="font-mono"
              onChange={(e) => set({ code: e.target.value.replace(/\D/g, '').slice(0, 4) })}
            />
          </Field>

          <Field label="ชื่อบัญชี">
            <Input
              value={f.name}
              placeholder="เช่น ค่าอินเทอร์เน็ต"
              onChange={(e) => set({ name: e.target.value })}
            />
          </Field>

          <Field label="หมวดบัญชี">
            <SelectMenu
              options={ACCOUNT_TYPE_OPTIONS}
              value={f.type}
              disabled={isSystem}
              onChange={(nextType) =>
                set({
                  type: nextType,
                  ...(value.original ? {} : { normal: TYPE_META[nextType].defaultNormal }),
                })
              }
            />
          </Field>

          <Field
            label="ยอดปกติ"
            hint={isContra ? <span className="text-gold">บัญชีปรับลด (Contra) — ตรงข้ามยอดปกติของหมวด</span> : undefined}
          >
            <div
              role="radiogroup"
              aria-label="ยอดปกติ"
              className={cn(
                'grid h-10 grid-cols-2 gap-1 rounded-lg border border-border-strong bg-muted/60 p-1 sm:h-9',
                isSystem && 'opacity-50',
              )}
            >
              {(
                [
                  { v: 'dr', label: 'เดบิต', abbr: 'Dr', activeCls: 'bg-card text-primary shadow-xs ring-1 ring-primary/20' },
                  { v: 'cr', label: 'เครดิต', abbr: 'Cr', activeCls: 'bg-card text-gold shadow-xs ring-1 ring-gold/25' },
                ] as const
              ).map((opt) => {
                const active = f.normal === opt.v
                return (
                  <button
                    key={opt.v}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    disabled={isSystem}
                    onClick={() => set({ normal: opt.v })}
                    className={cn(
                      'inline-flex items-center justify-center gap-1.5 rounded-md text-[13.5px] font-medium transition-all disabled:cursor-not-allowed sm:text-[13px]',
                      active ? opt.activeCls : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    <span>{opt.label}</span>
                    <span className="font-mono text-[11px] opacity-75">{opt.abbr}</span>
                  </button>
                )
              })}
            </div>
          </Field>

          <Field label="หมายเหตุ" className="sm:col-span-2">
            <Input
              value={f.note ?? ''}
              placeholder="เช่น ค่าใช้จ่ายประจำเดือน หรือ บัญชีปรับลด"
              onChange={(e) => set({ note: e.target.value || undefined })}
            />
          </Field>
        </DialogBody>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose}>ยกเลิก</Button>
          <Button
            disabled={!valid}
            onClick={() => {
              upsert({ ...f, name: f.name.trim() }, value.original)
              toast.success(value.original ? 'แก้ไขบัญชีแล้ว' : 'เพิ่มบัญชีใหม่แล้ว', { description: `${f.code} ${f.name.trim()}` })
              handleClose()
            }}
          >
            บันทึก
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function PartyDialog({ value, onClose }: { value: { party: Party; original?: string } | null; onClose: () => void }) {
  const parties = useBooks((s) => s.parties)
  const upsert = useBooks((s) => s.upsertParty)
  const [form, setForm] = useState<Party | null>(null)
  const f = form ?? value?.party
  if (!value || !f) return null

  const dup = f.id !== value.original && parties.some((p) => p.id === f.id)
  const valid = f.id.trim().length > 0 && f.name.trim().length > 0 && !dup
  const set = (p: Partial<Party>) => setForm({ ...f, ...p })
  const isDebtor = f.kind === 'debtor'
  const label = isDebtor ? 'ลูกหนี้' : 'เจ้าหนี้'
  const handleClose = () => {
    setForm(null)
    onClose()
  }

  return (
    <Dialog open onOpenChange={(o) => { if (!o) handleClose() }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="grid size-7 place-items-center rounded-lg bg-primary-soft text-primary">
              {isDebtor ? <Users className="size-4" /> : <Truck className="size-4" />}
            </span>
            {value.original ? `แก้ไข${label}` : `เพิ่ม${label}ใหม่`}
          </DialogTitle>
          <DialogDescription>
            ใช้ผ่านรายการเข้าบัญชีย่อย{label}และเทียบบัญชีคุม {isDebtor ? ACC.AR : ACC.AP} (กรอกข้อมูลสมมติเท่านั้น)
          </DialogDescription>
        </DialogHeader>

        <DialogBody className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="รหัส" hint={dup ? <span className="text-danger">รหัสนี้มีอยู่แล้ว</span> : value.original ? 'แก้ไขรหัสไม่ได้หลังสร้างแล้ว' : undefined}>
            <Input
              value={f.id}
              disabled={!!value.original}
              className="font-mono"
              placeholder={isDebtor ? 'ลน-03' : 'จน-03'}
              onChange={(e) => set({ id: e.target.value.trim() })}
            />
          </Field>

          <Field label="เงื่อนไขการค้า">
            <Input value={f.terms} onChange={(e) => set({ terms: e.target.value })} placeholder="2/10, n/30" />
            <div className="mt-1 flex flex-wrap gap-1.5">
              {TERM_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => set({ terms: preset })}
                  className={cn(
                    'rounded-md border px-2 py-0.5 text-[11.5px] transition-colors',
                    f.terms === preset
                      ? 'border-primary/40 bg-primary-soft font-medium text-primary'
                      : 'border-border bg-muted/50 text-muted-foreground hover:text-foreground',
                  )}
                >
                  {preset}
                </button>
              ))}
            </div>
          </Field>

          <Field label={`ชื่อ${label} (ข้อมูลสมมติเท่านั้น)`} className="sm:col-span-2">
            <Input
              value={f.name}
              placeholder={isDebtor ? 'เช่น โรงเรียนตัวอย่างศึกษา' : 'เช่น บริษัท ตัวอย่างเครื่องเขียน จำกัด'}
              onChange={(e) => set({ name: e.target.value })}
            />
          </Field>
        </DialogBody>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose}>ยกเลิก</Button>
          <Button
            disabled={!valid}
            onClick={() => {
              upsert({ ...f, name: f.name.trim() }, value.original)
              toast.success(`บันทึก${label}แล้ว`, { description: `${f.id} ${f.name.trim()}` })
              handleClose()
            }}
          >
            บันทึก
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function ChartPage() {
  const accounts = useBooks((s) => s.accounts)
  const parties = useBooks((s) => s.parties)
  const entries = useBooks((s) => s.entries)
  const deleteAccount = useBooks((s) => s.deleteAccount)
  const deleteParty = useBooks((s) => s.deleteParty)
  const [accDlg, setAccDlg] = useState<{ acc: Account; original?: string } | null>(null)
  const [partyDlg, setPartyDlg] = useState<{ party: Party; original?: string } | null>(null)
  const [tab, setTab] = useState<'accounts' | 'debtor' | 'creditor'>('accounts')
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState<'all' | Account['type']>('all')
  const confirm = useConfirm()

  const usage = (code: string) => entries.filter((e) => e.lines.some((l) => l.account === code)).length
  const partyUsage = (id: string) => entries.filter((e) => e.lines.some((l) => l.partyId === id)).length

  const debtors = parties.filter((p) => p.kind === 'debtor')
  const creditors = parties.filter((p) => p.kind === 'creditor')
  const systemCount = accounts.filter((a) => SYSTEM_ACCOUNTS.includes(a.code)).length

  const filteredAccounts = useMemo(() => {
    const q = query.trim().toLowerCase()
    return accounts.filter((a) => {
      if (typeFilter !== 'all' && a.type !== typeFilter) return false
      if (!q) return true
      return `${a.code} ${a.name} ${a.note ?? ''} ${ACCOUNT_TYPE_LABEL[a.type]}`.toLowerCase().includes(q)
    })
  }, [accounts, query, typeFilter])

  const openCreate = () => {
    if (tab === 'accounts') {
      const nextType = typeFilter === 'all' ? 'expense' : typeFilter
      setAccDlg({ acc: { code: '', name: '', type: nextType, normal: TYPE_META[nextType].defaultNormal } })
    } else {
      const list = tab === 'debtor' ? debtors : creditors
      const prefix = tab === 'debtor' ? 'ลน' : 'จน'
      setPartyDlg({
        party: {
          id: `${prefix}-${String(list.length + 1).padStart(2, '0')}`,
          name: '',
          terms: '2/10, n/30',
          kind: tab,
        },
      })
    }
  }

  const partyTable = (kind: PartyKind) => {
    const list = kind === 'debtor' ? debtors : creditors
    const isDebtor = kind === 'debtor'
    const label = isDebtor ? 'ลูกหนี้' : 'เจ้าหนี้'

    return (
      <Card className="overflow-hidden bg-card/94 backdrop-blur-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
          <div className="flex items-center gap-2 text-[13.5px] font-medium">
            {isDebtor ? <Users className="size-4 text-primary" /> : <Truck className="size-4 text-gold" />}
            <span>ทะเบียน{label}การค้า ({list.length} ราย)</span>
            <Badge tone="neutral">บัญชีคุม {isDebtor ? ACC.AR : ACC.AP}</Badge>
          </div>
          <Link
            to={`/sub/${kind}`}
            className="inline-flex items-center gap-1 text-[12.5px] font-medium text-primary hover:underline"
          >
            ดูบัญชีย่อย{label} <ArrowUpRight className="size-3.5" />
          </Link>
        </div>

        {list.length === 0 ? (
          <EmptyState
            icon={isDebtor ? Users : Truck}
            title={`ยังไม่มีทะเบียน${label}`}
            description={`เพิ่ม${label}ใหม่เพื่อใช้บันทึกในสมุดรายวันและผ่านรายการไปบัญชีย่อย`}
            action={<Button onClick={openCreate}><Plus /> เพิ่ม{label}</Button>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="ledger">
              <thead>
                <tr>
                  <th className="w-24 whitespace-nowrap">รหัส</th>
                  <th>ชื่อ{label}</th>
                  <th className="whitespace-nowrap">เงื่อนไข</th>
                  <th className="num whitespace-nowrap">จำนวนรายการ</th>
                  <th className="w-24" />
                </tr>
              </thead>
              <tbody>
                {list.map((p) => {
                  const used = partyUsage(p.id)
                  return (
                    <tr key={p.id}>
                      <td className="whitespace-nowrap font-mono text-[13px] text-muted-foreground">{p.id}</td>
                      <td className="font-medium text-foreground">{p.name}</td>
                      <td className="whitespace-nowrap">
                        <Badge tone="neutral">{p.terms || '-'}</Badge>
                      </td>
                      <td className="num whitespace-nowrap">
                        {used > 0 ? (
                          <Link to={`/sub/${kind}`} className="font-medium text-primary hover:underline">
                            {used}
                          </Link>
                        ) : (
                          <span className="text-muted-foreground">0</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap py-1 text-right">
                        <Button size="icon-sm" variant="ghost" aria-label="แก้ไข" onClick={() => setPartyDlg({ party: p, original: p.id })}>
                          <Pencil />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label="ลบ"
                          disabled={used > 0}
                          title={used ? 'มีรายการใช้งานอยู่ ลบไม่ได้' : 'ลบ'}
                          onClick={() => confirm.ask({ title: `ลบ ${p.name}?`, danger: true, confirmText: 'ลบ', onConfirm: () => deleteParty(p.id) })}
                        >
                          <Trash2 />
                        </Button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    )
  }

  return (
    <>
      <PageHeader
        eyebrow={<><ListTree className="size-3.5 text-primary" /> ข้อมูลหลัก</>}
        title="ผังบัญชีและทะเบียน"
        description="ผังบัญชีสำหรับร้านค้าปลีกซื้อมาขายไป ระบบสินค้าคงเหลือแบบสิ้นงวด และทะเบียนลูกหนี้/เจ้าหนี้ (ข้อมูลสมมติ)"
        actions={
          <Button onClick={openCreate}>
            <Plus /> {tab === 'accounts' ? 'เพิ่มบัญชี' : tab === 'debtor' ? 'เพิ่มลูกหนี้' : 'เพิ่มเจ้าหนี้'}
          </Button>
        }
      />

      {/* สรุปจำนวนข้อมูลหลัก 4 การ์ด (ภาษาเดียวกับหน้าสมุดรายวันและแดชบอร์ด) */}
      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <button type="button" onClick={() => setTab('accounts')} className="text-left">
          <Card className={cn('relative h-full overflow-hidden p-4 transition-colors hover:border-border-strong', tab === 'accounts' && 'border-primary/40 ring-2 ring-primary/10')}>
            <div className="absolute inset-x-0 top-0 h-[3px]" style={{ background: '#5468B8' }} />
            <div className="flex items-center justify-between text-[12.5px] text-muted-foreground">
              <span>ผังบัญชีทั้งหมด</span>
              <ListTree className="size-3.5 text-primary" />
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-[22px] font-semibold">{accounts.length}</span>
              <span className="text-[12px] text-muted-foreground">บัญชี · หมวด 1–5</span>
            </div>
          </Card>
        </button>

        <Card className="relative overflow-hidden p-4">
          <div className="absolute inset-x-0 top-0 h-[3px]" style={{ background: '#B58D58' }} />
          <div className="flex items-center justify-between text-[12.5px] text-muted-foreground">
            <span>บัญชีระบบ (ช่องเฉพาะ)</span>
            <ShieldCheck className="size-3.5 text-gold" />
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-[22px] font-semibold">{systemCount}</span>
            <span className="text-[12px] text-muted-foreground">บัญชี · ล็อกเลขที่</span>
          </div>
        </Card>

        <button type="button" onClick={() => setTab('debtor')} className="text-left">
          <Card className={cn('relative h-full overflow-hidden p-4 transition-colors hover:border-border-strong', tab === 'debtor' && 'border-primary/40 ring-2 ring-primary/10')}>
            <div className="absolute inset-x-0 top-0 h-[3px]" style={{ background: '#1F8A7B' }} />
            <div className="flex items-center justify-between text-[12.5px] text-muted-foreground">
              <span>ลูกหนี้การค้า</span>
              <Users className="size-3.5 text-[#1F8A7B]" />
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-[22px] font-semibold">{debtors.length}</span>
              <span className="text-[12px] text-muted-foreground">ราย · บัญชีคุม {ACC.AR}</span>
            </div>
          </Card>
        </button>

        <button type="button" onClick={() => setTab('creditor')} className="text-left">
          <Card className={cn('relative h-full overflow-hidden p-4 transition-colors hover:border-border-strong', tab === 'creditor' && 'border-primary/40 ring-2 ring-primary/10')}>
            <div className="absolute inset-x-0 top-0 h-[3px]" style={{ background: '#C4644A' }} />
            <div className="flex items-center justify-between text-[12.5px] text-muted-foreground">
              <span>เจ้าหนี้การค้า</span>
              <Truck className="size-3.5 text-[#C4644A]" />
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-[22px] font-semibold">{creditors.length}</span>
              <span className="text-[12px] text-muted-foreground">ราย · บัญชีคุม {ACC.AP}</span>
            </div>
          </Card>
        </button>
      </div>

      {/* แถบสลับหมวดแบบ Pill (ดีไซน์เดียวกับหน้าบัญชีย่อยและสมุดรายวัน) */}
      <div className="no-scrollbar -mx-3.5 mb-5 flex items-center overflow-x-auto px-3.5 sm:mx-0 sm:px-0">
        <div role="tablist" aria-label="หมวดข้อมูลหลัก" className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border bg-card p-1 shadow-2xs">
          {(
            [
              { key: 'accounts', label: 'ผังบัญชี', count: accounts.length, icon: ListTree },
              { key: 'debtor', label: 'ลูกหนี้', count: debtors.length, icon: Users },
              { key: 'creditor', label: 'เจ้าหนี้', count: creditors.length, icon: Truck },
            ] as const
          ).map(({ key, label, count, icon: Icon }) => {
            const active = tab === key
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(key)}
                className={cn(
                  'inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-all',
                  active ? 'bg-primary text-primary-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <Icon className="size-3.5" />
                <span>{label}</span>
                <span className={cn('rounded-full px-1.5 py-px text-[11px]', active ? 'bg-primary-foreground/18 text-primary-foreground' : 'bg-muted text-muted-foreground')}>
                  {count}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {tab === 'accounts' && (
        <>
          <Card className="overflow-hidden bg-card/94 backdrop-blur-xs">
            {/* แถบค้นหา + กรองตามหมวด 1–5 */}
            <div className="flex flex-col gap-3 border-b border-border px-3.5 py-3 sm:px-4 lg:flex-row lg:items-center">
              <div className="relative min-w-0 flex-1 lg:max-w-xs">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  id="chart-search"
                  name="chart-search"
                  aria-label="ค้นหาผังบัญชี"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="ค้นหาเลขที่ ชื่อบัญชี หรือหมายเหตุ"
                  className="h-10 w-full rounded-lg border border-border bg-card pl-9 pr-8 text-[16px] outline-none transition-colors focus:border-primary sm:h-9 sm:text-[13.5px]"
                />
                {query && (
                  <button
                    type="button"
                    aria-label="ล้างคำค้นหา"
                    onClick={() => setQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>

              <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 lg:ml-auto lg:pb-0">
                <button
                  type="button"
                  onClick={() => setTypeFilter('all')}
                  className={cn(
                    'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-medium transition-colors',
                    typeFilter === 'all'
                      ? 'border-primary bg-primary-soft text-primary'
                      : 'border-border bg-card text-muted-foreground hover:text-foreground',
                  )}
                >
                  ทั้งหมด <span className="opacity-70">{accounts.length}</span>
                </button>
                {(Object.keys(ACCOUNT_TYPE_LABEL) as Account['type'][]).map((t) => {
                  const active = typeFilter === t
                  const meta = TYPE_META[t]
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTypeFilter(t)}
                      className={cn(
                        'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-medium transition-colors',
                        active
                          ? 'border-primary bg-primary-soft text-primary'
                          : 'border-border bg-card text-muted-foreground hover:text-foreground',
                      )}
                    >
                      <span className="size-1.5 rounded-full" style={{ background: meta.color }} />
                      <span>{meta.num} {ACCOUNT_TYPE_LABEL[t]}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {filteredAccounts.length === 0 ? (
              <EmptyState
                icon={ListTree}
                title="ไม่พบบัญชีที่ค้นหา"
                description="ลองเปลี่ยนคำค้นหาหรือล้างตัวกรองหมวดบัญชี"
                action={
                  <Button variant="outline" onClick={() => { setQuery(''); setTypeFilter('all') }}>
                    แสดงบัญชีทั้งหมด
                  </Button>
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="ledger no-stripe">
                  <thead>
                    <tr>
                      <th className="w-24 whitespace-nowrap">เลขที่</th>
                      <th>ชื่อบัญชี</th>
                      <th className="whitespace-nowrap">ยอดปกติ</th>
                      <th>หมายเหตุ</th>
                      <th className="num whitespace-nowrap">ใช้ในรายการ</th>
                      <th className="w-24" />
                    </tr>
                  </thead>
                  {(Object.keys(ACCOUNT_TYPE_LABEL) as Account['type'][]).map((t) => {
                    const list = filteredAccounts.filter((a) => a.type === t)
                    if (!list.length) return null
                    const meta = TYPE_META[t]
                    return (
                      <tbody key={t}>
                        <tr>
                          <td colSpan={6} className="bg-muted/50! text-[12.5px] font-semibold text-foreground">
                            <span className="inline-flex items-center gap-2">
                              <span className="size-2 rounded-full" style={{ background: meta.color }} />
                              <span>หมวด {meta.num} · {ACCOUNT_TYPE_LABEL[t]}</span>
                              <span className="font-normal text-muted-foreground">({list.length})</span>
                            </span>
                          </td>
                        </tr>
                        {list.map((a) => {
                          const sys = SYSTEM_ACCOUNTS.includes(a.code)
                          const used = usage(a.code)
                          return (
                            <tr key={a.code}>
                              <td className="whitespace-nowrap font-mono text-[13px] font-medium text-muted-foreground">{a.code}</td>
                              <td className="font-medium text-foreground">
                                <span className="inline-flex items-center gap-1.5">
                                  <span>{a.name}</span>
                                  {sys && (
                                    <span title="บัญชีระบบ (ช่องเฉพาะของสมุดรายวัน)" className="inline-flex text-muted-foreground">
                                      <Lock className="size-3" aria-label="บัญชีระบบ" />
                                    </span>
                                  )}
                                </span>
                              </td>
                              <td className="whitespace-nowrap">
                                <Badge tone={a.normal === 'dr' ? 'primary' : 'gold'}>
                                  {a.normal === 'dr' ? 'เดบิต' : 'เครดิต'}
                                </Badge>
                              </td>
                              <td className="text-[13px] text-muted-foreground">{a.note ?? ''}</td>
                              <td className="num whitespace-nowrap">
                                {used > 0 ? (
                                  <Link
                                    to={`/ledger/${a.code}`}
                                    title={`ดูบัญชีแยกประเภท ${a.code} ${a.name}`}
                                    className="inline-flex items-center gap-0.5 font-medium text-primary hover:underline"
                                  >
                                    {used}
                                  </Link>
                                ) : (
                                  <span className="text-muted-foreground/50">—</span>
                                )}
                              </td>
                              <td className="whitespace-nowrap py-1 text-right">
                                <Button size="icon-sm" variant="ghost" aria-label="แก้ไข" onClick={() => setAccDlg({ acc: a, original: a.code })}>
                                  <Pencil />
                                </Button>
                                <Button
                                  size="icon-sm"
                                  variant="ghost"
                                  aria-label="ลบ"
                                  disabled={sys || used > 0}
                                  title={sys ? 'บัญชีระบบ ลบไม่ได้' : used ? 'มีรายการใช้งานอยู่ ลบไม่ได้' : 'ลบ'}
                                  onClick={() => confirm.ask({ title: `ลบบัญชี ${a.code} ${a.name}?`, danger: true, confirmText: 'ลบ', onConfirm: () => deleteAccount(a.code) })}
                                >
                                  <Trash2 />
                                </Button>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    )
                  })}
                </table>
              </div>
            )}
          </Card>

          <p className="mt-3 flex items-center gap-1.5 text-[12.5px] text-muted-foreground">
            <Lock className="size-3 shrink-0" />
            <span>บัญชีระบบใช้เป็นช่องเฉพาะของสมุดรายวัน (เงินสด ลูกหนี้ เจ้าหนี้ ขาย ซื้อ ส่วนลด) จึงลบหรือเปลี่ยนเลขที่ไม่ได้</span>
          </p>
        </>
      )}

      {tab === 'debtor' && partyTable('debtor')}
      {tab === 'creditor' && partyTable('creditor')}

      <AccountDialog value={accDlg} onClose={() => setAccDlg(null)} />
      <PartyDialog value={partyDlg} onClose={() => setPartyDlg(null)} />
      {confirm.node}
    </>
  )
}
