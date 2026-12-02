import { Building2, Download, FileJson, FileSpreadsheet, FlaskConical, Loader2, ShieldAlert, Trash2, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Banner, PageHeader, useConfirm } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/controls'
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Field, Input } from '@/components/ui/primitives'
import { exportExcel, exportJSON, readJSON } from '@/lib/export'
import { dateShort, toSatang } from '@/lib/format'
import { useBooks } from '@/store/useBooks'

export function SettingsPage() {
  const state = useBooks()
  const { company, testMode, entries } = state
  const [draft, setDraft] = useState(company)
  const [exportingExcel, setExportingExcel] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const confirm = useConfirm()
  const navigate = useNavigate()
  const testCount = entries.filter((e) => e.isTest).length
  const validPeriod = draft.periodStart && draft.periodEnd && draft.periodStart <= draft.periodEnd

  const addUnbalanced = () => {
    state.addEntry({
      book: 'general',
      date: company.periodEnd,
      docNo: 'TEST-01',
      memo: 'ทดสอบระบบ: บันทึกเดบิตไม่เท่ากับเครดิต',
      isTest: true,
      lines: [
        { account: '513', dr: toSatang('1000'), cr: 0, column: 'general' },
        { account: '202', dr: 0, cr: toSatang('900'), column: 'general' },
      ],
    })
    toast.warning('เพิ่มรายการทดสอบที่ไม่สมดุลแล้ว', { description: 'เดบิต 1,000.00 / เครดิต 900.00 — ดูผลที่หน้างบทดลอง' })
    navigate('/trial')
  }

  return (
    <>
      <PageHeader title="ข้อมูลและการทดสอบ" description="ตั้งค่ากิจการ ทดสอบระบบ และสำรองข้อมูล — ข้อมูลทั้งหมดเก็บไว้ในเบราว์เซอร์ของเครื่องนี้เท่านั้น" />

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle className="flex items-center gap-2"><Building2 className="size-4 text-primary" /> ข้อมูลกิจการ</CardTitle>
              <CardDescription>ใช้แสดงในหัวเอกสาร งบทดลอง และการพิมพ์</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="ชื่อกิจการ (สมมติ)" className="sm:col-span-2">
              <Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </Field>
            <Field label="ชื่อเจ้าของ (สมมติ)" className="sm:col-span-2">
              <Input value={draft.owner} onChange={(e) => setDraft({ ...draft, owner: e.target.value })} />
            </Field>
            <Field label="วันเริ่มงวด" hint={draft.periodStart ? `พ.ศ. ${dateShort(draft.periodStart)}` : undefined}>
              <Input type="date" value={draft.periodStart} onChange={(e) => setDraft({ ...draft, periodStart: e.target.value })} />
            </Field>
            <Field label="วันสิ้นงวด" hint={draft.periodEnd ? `พ.ศ. ${dateShort(draft.periodEnd)}` : undefined}>
              <Input type="date" value={draft.periodEnd} onChange={(e) => setDraft({ ...draft, periodEnd: e.target.value })} />
            </Field>
            <div className="flex justify-end sm:col-span-2">
              <Button disabled={!validPeriod || !draft.name.trim()} onClick={() => { state.setCompany(draft); toast.success('บันทึกข้อมูลกิจการแล้ว') }}>บันทึก</Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle className="flex items-center gap-2"><FlaskConical className="size-4 text-warning" /> โหมดทดสอบ</CardTitle>
              <CardDescription>ใช้ทดสอบตามใบงานข้อ 5.6 — ลองบันทึกรายการผิดเพื่อดูการแจ้งเตือน</CardDescription>
            </div>
            <Switch checked={testMode} onCheckedChange={(v) => { state.setTestMode(v); toast(v ? 'เปิดโหมดทดสอบแล้ว' : 'ปิดโหมดทดสอบแล้ว') }} aria-label="โหมดทดสอบ" />
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <ul className="list-disc space-y-1 pl-5 text-[13.5px] text-muted-foreground">
              <li><b className="text-foreground">ปิด (ค่าเริ่มต้น):</b> ระบบไม่ให้บันทึกรายการที่เดบิตไม่เท่ากับเครดิต (V-01)</li>
              <li><b className="text-foreground">เปิด:</b> บันทึกได้ แต่รายการจะมีป้าย "รายการทดสอบ" และงบทดลองจะแจ้งเตือนไม่สมดุล (W-01)</li>
            </ul>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" disabled={!testMode} onClick={addUnbalanced}>
                <ShieldAlert /> เพิ่มรายการไม่สมดุลตัวอย่าง
              </Button>
              <Button variant="outline" disabled={!testCount} onClick={() => { state.removeTestEntries(); toast.success(`ลบรายการทดสอบ ${testCount} รายการแล้ว`) }}>
                <Trash2 /> ลบรายการทดสอบ ({testCount})
              </Button>
            </div>
            {!testMode && <p className="text-[12.5px] text-muted-foreground">เปิดโหมดทดสอบก่อน จึงจะเพิ่มรายการไม่สมดุลได้</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle className="flex items-center gap-2"><Download className="size-4 text-primary" /> สำรองและส่งออกข้อมูล</CardTitle>
              <CardDescription>ย้ายข้อมูลข้ามเครื่อง หรือแนบตารางประกอบรายงาน</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => exportJSON(state)}><FileJson /> ส่งออก JSON</Button>
            <Button variant="outline" onClick={() => fileRef.current?.click()}><Upload /> นำเข้า JSON</Button>
            <Button
              variant="outline"
              disabled={exportingExcel}
              onClick={async () => {
                if (exportingExcel) return
                setExportingExcel(true)
                try {
                  const filename = await exportExcel(state)
                  toast.success('ส่งออกไฟล์ Excel เรียบร้อยแล้ว', {
                    description: `${filename} — ครบ 10 ชีต พร้อมสูตรคำนวณและจัดหน้ากระดาษ A4`,
                  })
                } catch {
                  toast.error('ส่งออกไฟล์ Excel ไม่สำเร็จ')
                } finally {
                  setExportingExcel(false)
                }
              }}
            >
              {exportingExcel ? <Loader2 className="animate-spin" /> : <FileSpreadsheet />}
              {exportingExcel ? 'กำลังสร้าง Excel...' : 'ส่งออก Excel'}
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (!file) return
                try {
                  const data = await readJSON(file)
                  confirm.ask({
                    title: 'นำเข้าข้อมูล?',
                    description: `ไฟล์มี ${data.entries.length} รายการ ข้อมูลปัจจุบันจะถูกแทนที่ทั้งหมด`,
                    confirmText: 'นำเข้า',
                    onConfirm: () => { state.importData(data); setDraft(data.company); toast.success('นำเข้าข้อมูลแล้ว') },
                  })
                } catch (err) {
                  toast.error('นำเข้าไม่สำเร็จ', { description: (err as Error).message })
                }
              }}
            />
          </CardContent>
        </Card>

        <Card className="border-danger/25">
          <CardHeader>
            <div>
              <CardTitle className="flex items-center gap-2 text-danger"><Trash2 className="size-4" /> ล้างข้อมูล</CardTitle>
              <CardDescription>ไม่สามารถกู้คืนได้ ควรส่งออก JSON ไว้ก่อน</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button variant="outline" disabled={!entries.length}
              onClick={() => confirm.ask({ title: 'ลบรายการทั้งหมด?', description: `รายการ ${entries.length} รายการจะถูกลบ ผังบัญชีและทะเบียนยังอยู่`, confirmText: 'ลบรายการทั้งหมด', danger: true, requireText: 'ยืนยัน', onConfirm: () => { state.clearEntries(); toast.success('ลบรายการทั้งหมดแล้ว') } })}>
              ลบรายการทั้งหมด
            </Button>
            <Button variant="destructive"
              onClick={() => confirm.ask({ title: 'รีเซ็ตระบบทั้งหมด?', description: 'ข้อมูลกิจการ ผังบัญชี ทะเบียน และรายการจะกลับเป็นค่าเริ่มต้น', confirmText: 'รีเซ็ต', danger: true, requireText: 'ยืนยัน', onConfirm: () => { state.resetAll(); toast.success('รีเซ็ตระบบแล้ว') } })}>
              รีเซ็ตทั้งหมด
            </Button>
          </CardContent>
        </Card>
      </div>

      <Banner level="info" className="mt-6" title="การปกป้องข้อมูลและการใช้ AI">
        ระบบนี้ใช้ข้อมูลสมมติเท่านั้น ห้ามบันทึกชื่อหรือข้อมูลทางการเงินของบุคคลหรือกิจการจริง ข้อมูลไม่ถูกส่งออกนอกเบราว์เซอร์ ·
        ระบบพัฒนาโดยใช้ AI ช่วย ผู้จัดทำได้ตรวจสอบความถูกต้องทางบัญชีและเปิดเผยการใช้ AI ในแบบบันทึกการใช้ AI
      </Banner>
      {confirm.node}
    </>
  )
}
