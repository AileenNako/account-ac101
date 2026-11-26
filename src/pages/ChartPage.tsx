import { ListTree, Lock, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { PageHeader, useConfirm } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/controls'
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Badge, Card, Field, Input, useFieldId } from '@/components/ui/primitives'
import { ACCOUNT_TYPE_LABEL, SYSTEM_ACCOUNTS, type Account, type Party, type PartyKind } from '@/lib/accounting'
import { useBooks } from '@/store/useBooks'

const selectCls =
  'h-10 w-full rounded-lg border border-border-strong bg-card px-3 text-[16px] shadow-xs outline-none focus:border-primary focus:ring-3 focus:ring-primary/15 sm:h-9 sm:text-sm'

function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useFieldId(props.id)
  return <select {...props} id={id} className={selectCls} />
}

function AccountDialog({ value, onClose }: { value: { acc: Account; original?: string } | null; onClose: () => void }) {
  const accounts = useBooks((s) => s.accounts)
  const upsert = useBooks((s) => s.upsertAccount)
  const [form, setForm] = useState<Account | null>(null)
  const f = form ?? value?.acc
  const isSystem = !!value?.original && SYSTEM_ACCOUNTS.includes(value.original)
  if (!value || !f) return null
  const dup = f.code !== value.original && accounts.some((a) => a.code === f.code)
  const valid = /^\d{3,4}$/.test(f.code) && f.name.trim() && !dup
  const set = (p: Partial<Account>) => setForm({ ...f, ...p })
  return (
    <Dialog open onOpenChange={(o) => { if (!o) { setForm(null); onClose() } }}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader><DialogTitle>{value.original ? 'แก้ไขบัญชี' : 'เพิ่มบัญชีใหม่'}</DialogTitle></DialogHeader>
        <DialogBody className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="เลขที่บัญชี" hint={dup ? <span className="text-danger">เลขที่นี้มีอยู่แล้ว</span> : isSystem ? 'บัญชีระบบ แก้ไขเลขที่ไม่ได้' : '3–4 หลัก'}>
            <Input value={f.code} disabled={isSystem} onChange={(e) => set({ code: e.target.value.trim() })} />
          </Field>
          <Field label="ชื่อบัญชี">
            <Input value={f.name} onChange={(e) => set({ name: e.target.value })} />
          </Field>
          <Field label="หมวดบัญชี">
            <Select value={f.type} disabled={isSystem} onChange={(e) => set({ type: e.target.value as Account['type'] })}>
              {Object.entries(ACCOUNT_TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </Field>
          <Field label="ยอดปกติ">
            <Select value={f.normal} disabled={isSystem} onChange={(e) => set({ normal: e.target.value as Account['normal'] })}>
              <option value="dr">เดบิต</option>
              <option value="cr">เครดิต</option>
            </Select>
          </Field>
          <Field label="หมายเหตุ" className="sm:col-span-2">
            <Input value={f.note ?? ''} onChange={(e) => set({ note: e.target.value || undefined })} />
          </Field>
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={() => { setForm(null); onClose() }}>ยกเลิก</Button>
          <Button disabled={!valid} onClick={() => { upsert({ ...f, name: f.name.trim() }, value.original); toast.success('บันทึกผังบัญชีแล้ว'); setForm(null); onClose() }}>บันทึก</Button>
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
  const valid = f.id.trim() && f.name.trim() && !dup
  const set = (p: Partial<Party>) => setForm({ ...f, ...p })
  const label = f.kind === 'debtor' ? 'ลูกหนี้' : 'เจ้าหนี้'
  return (
    <Dialog open onOpenChange={(o) => { if (!o) { setForm(null); onClose() } }}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader><DialogTitle>{value.original ? `แก้ไข${label}` : `เพิ่ม${label}`}</DialogTitle></DialogHeader>
        <DialogBody className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="รหัส" hint={dup ? <span className="text-danger">รหัสนี้มีอยู่แล้ว</span> : undefined}>
            <Input value={f.id} disabled={!!value.original} onChange={(e) => set({ id: e.target.value.trim() })} />
          </Field>
          <Field label="เงื่อนไขการค้า">
            <Input value={f.terms} onChange={(e) => set({ terms: e.target.value })} placeholder="2/10, n/30" />
          </Field>
          <Field label={`ชื่อ${label} (ข้อมูลสมมติเท่านั้น)`} className="sm:col-span-2">
            <Input value={f.name} onChange={(e) => set({ name: e.target.value })} />
          </Field>
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={() => { setForm(null); onClose() }}>ยกเลิก</Button>
          <Button disabled={!valid} onClick={() => { upsert({ ...f, name: f.name.trim() }, value.original); toast.success(`บันทึก${label}แล้ว`); setForm(null); onClose() }}>บันทึก</Button>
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
  const [tab, setTab] = useState('accounts')
  const confirm = useConfirm()

  const usage = (code: string) => entries.filter((e) => e.lines.some((l) => l.account === code)).length
  const partyUsage = (id: string) => entries.filter((e) => e.lines.some((l) => l.partyId === id)).length

  const partyTable = (kind: PartyKind) => {
    const list = parties.filter((p) => p.kind === kind)
    return (
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="ledger">
          <thead>
            <tr>
              <th className="w-28">รหัส</th>
              <th>ชื่อ{kind === 'debtor' ? 'ลูกหนี้' : 'เจ้าหนี้'}</th>
              <th>เงื่อนไข</th>
              <th className="num">จำนวนรายการ</th>
              <th className="w-24" />
            </tr>
          </thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.id}>
                <td className="font-mono text-[13px]">{p.id}</td>
                <td>{p.name}</td>
                <td className="text-muted-foreground">{p.terms}</td>
                <td className="num">{partyUsage(p.id)}</td>
                <td className="py-1 text-right">
                  <Button size="icon-sm" variant="ghost" aria-label="แก้ไข" onClick={() => setPartyDlg({ party: p, original: p.id })}><Pencil /></Button>
                  <Button size="icon-sm" variant="ghost" aria-label="ลบ" disabled={partyUsage(p.id) > 0}
                    title={partyUsage(p.id) ? 'มีรายการใช้งานอยู่ ลบไม่ได้' : 'ลบ'}
                    onClick={() => confirm.ask({ title: `ลบ ${p.name}?`, danger: true, confirmText: 'ลบ', onConfirm: () => deleteParty(p.id) })}>
                    <Trash2 />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </Card>
    )
  }

  return (
    <>
      <PageHeader
        eyebrow={<><ListTree className="size-3.5" /> ข้อมูลหลัก</>}
        title="ผังบัญชีและทะเบียน"
        description="ผังบัญชีสำหรับร้านค้าปลีกซื้อมาขายไป ระบบสินค้าคงเหลือแบบสิ้นงวด และทะเบียนลูกหนี้/เจ้าหนี้ (ข้อมูลสมมติ)"
        actions={
          <Button
            onClick={() =>
              tab === 'accounts'
                ? setAccDlg({ acc: { code: '', name: '', type: 'expense', normal: 'dr' } })
                : setPartyDlg({ party: { id: tab === 'debtor' ? `ลน-${String(parties.filter((p) => p.kind === 'debtor').length + 1).padStart(2, '0')}` : `จน-${String(parties.filter((p) => p.kind === 'creditor').length + 1).padStart(2, '0')}`, name: '', terms: '2/10, n/30', kind: tab as PartyKind } })
            }
          >
            <Plus /> {tab === 'accounts' ? 'เพิ่มบัญชี' : tab === 'debtor' ? 'เพิ่มลูกหนี้' : 'เพิ่มเจ้าหนี้'}
          </Button>
        }
      />

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="no-scrollbar mb-5 max-w-full overflow-x-auto">
          <TabsTrigger value="accounts">ผังบัญชี <Badge>{accounts.length}</Badge></TabsTrigger>
          <TabsTrigger value="debtor">ลูกหนี้ <Badge>{parties.filter((p) => p.kind === 'debtor').length}</Badge></TabsTrigger>
          <TabsTrigger value="creditor">เจ้าหนี้ <Badge>{parties.filter((p) => p.kind === 'creditor').length}</Badge></TabsTrigger>
        </TabsList>

        <TabsContent value="accounts">
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="ledger no-stripe">
              <thead>
                <tr>
                  <th className="w-28">เลขที่</th>
                  <th>ชื่อบัญชี</th>
                  <th>ยอดปกติ</th>
                  <th>หมายเหตุ</th>
                  <th className="num">ใช้ในรายการ</th>
                  <th className="w-24" />
                </tr>
              </thead>
              {(Object.keys(ACCOUNT_TYPE_LABEL) as Account['type'][]).map((t) => {
                const list = accounts.filter((a) => a.type === t)
                if (!list.length) return null
                return (
                  <tbody key={t}>
                    <tr>
                      <td colSpan={6} className="bg-muted/50! text-[12.5px] font-semibold text-muted-foreground">
                        {t === 'asset' ? '1' : t === 'liability' ? '2' : t === 'equity' ? '3' : t === 'revenue' ? '4' : '5'} · {ACCOUNT_TYPE_LABEL[t]}
                      </td>
                    </tr>
                    {list.map((a) => {
                      const sys = SYSTEM_ACCOUNTS.includes(a.code)
                      const used = usage(a.code)
                      return (
                        <tr key={a.code}>
                          <td className="font-mono text-[13px]">{a.code}</td>
                          <td>
                            {a.name}
                            {sys && <Lock className="ml-2 inline size-3 text-muted-foreground" aria-label="บัญชีระบบ" />}
                          </td>
                          <td><Badge tone={a.normal === 'dr' ? 'primary' : 'gold'}>{a.normal === 'dr' ? 'เดบิต' : 'เครดิต'}</Badge></td>
                          <td className="text-[13px] text-muted-foreground">{a.note}</td>
                          <td className="num">{used || ''}</td>
                          <td className="py-1 text-right">
                            <Button size="icon-sm" variant="ghost" aria-label="แก้ไข" onClick={() => setAccDlg({ acc: a, original: a.code })}><Pencil /></Button>
                            <Button size="icon-sm" variant="ghost" aria-label="ลบ" disabled={sys || used > 0}
                              title={sys ? 'บัญชีระบบ ลบไม่ได้' : used ? 'มีรายการใช้งานอยู่ ลบไม่ได้' : 'ลบ'}
                              onClick={() => confirm.ask({ title: `ลบบัญชี ${a.code} ${a.name}?`, danger: true, confirmText: 'ลบ', onConfirm: () => deleteAccount(a.code) })}>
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
          </Card>
          <p className="mt-3 flex items-center gap-1.5 text-[12.5px] text-muted-foreground">
            <Lock className="size-3" /> บัญชีระบบใช้เป็นช่องเฉพาะของสมุดรายวัน (เงินสด ลูกหนี้ เจ้าหนี้ ขาย ซื้อ ส่วนลด) จึงลบหรือเปลี่ยนเลขที่ไม่ได้
          </p>
        </TabsContent>
        <TabsContent value="debtor">{partyTable('debtor')}</TabsContent>
        <TabsContent value="creditor">{partyTable('creditor')}</TabsContent>
      </Tabs>

      <AccountDialog value={accDlg} onClose={() => setAccDlg(null)} />
      <PartyDialog value={partyDlg} onClose={() => setPartyDlg(null)} />
      {confirm.node}
    </>
  )
}
