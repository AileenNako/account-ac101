import { AlertTriangle, FileSpreadsheet, Loader2, Printer, Scale } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { DocHeader, EmptyState, PageHeader, PrintDocFooter, WarningList } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/primitives'
import { useLedger } from '@/hooks/useLedger'
import { exportExcel } from '@/lib/export'
import { money, moneyBlank } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useBooks } from '@/store/useBooks'

export function TrialBalancePage() {
  const { tb, warnings } = useLedger()
  const state = useBooks()
  const [exporting, setExporting] = useState(false)

  const handleExportExcel = async () => {
    if (exporting) return
    setExporting(true)
    try {
      const filename = await exportExcel(state)
      toast.success('ส่งออกไฟล์ Excel เรียบร้อยแล้ว', {
        description: `${filename} — ครบ 10 ชีต พร้อมสูตรคำนวณและจัดหน้ากระดาษ A4`,
      })
    } catch {
      toast.error('ส่งออกไฟล์ Excel ไม่สำเร็จ', { description: 'ลองใหม่อีกครั้ง' })
    } finally {
      setExporting(false)
    }
  }

  return (
    <>
      <PageHeader
        eyebrow={<><Scale className="size-3.5" /> รายงาน</>}
        title="งบทดลอง"
        description="จัดทำจากยอดคงเหลือของบัญชีแยกประเภททั่วไป และตรวจความสมดุลโดยอัตโนมัติ"
        actions={
          <>
            <Button variant="outline" disabled={exporting} onClick={handleExportExcel}>
              {exporting ? <Loader2 className="animate-spin" /> : <FileSpreadsheet />}
              {exporting ? 'กำลังสร้าง Excel...' : 'ส่งออก Excel'}
            </Button>
            <Button onClick={() => window.print()}><Printer /> พิมพ์ / PDF</Button>
          </>
        }
      />

      {tb.rows.length > 0 && <WarningList warnings={warnings} className="no-print mb-6" />}

      <Card className="print-plain print-trial mx-auto max-w-4xl px-3.5 py-6 sm:px-10 sm:py-10">
        <DocHeader title="งบทดลอง" className="mb-6 print:mb-4 sm:mb-8" />
        {tb.rows.length === 0 ? (
          <EmptyState icon={Scale} title="ยังไม่มียอดคงเหลือ" description="บันทึกรายการในสมุดรายวันหรือโหลดรายการค้าตัวอย่างเพื่อจัดทำงบทดลอง" />
        ) : (
          <div className="overflow-x-auto">
            <table className="ledger doc-title text-[14px] sm:text-[15px]">
              <thead>
                <tr>
                  <th className="w-16 text-center sm:w-28">เลขที่</th>
                  <th>ชื่อบัญชี</th>
                  <th className="num w-24 sm:w-44">เดบิต</th>
                  <th className="num w-24 sm:w-44">เครดิต</th>
                </tr>
              </thead>
            <tbody>
              {tb.rows.map((r) => (
                <tr key={r.code}>
                  <td className="text-center font-mono text-[13px]">{r.code}</td>
                  <td>
                    <Link to={`/ledger/${r.code}`} className="hover:text-primary hover:underline">{r.name}</Link>
                    {r.wrongSide && (
                      <span className="ml-2 inline-flex items-center gap-1 text-[12px] text-warning" title="ยอดคงเหลือผิดด้านจากยอดปกติ (W-04)">
                        <AlertTriangle className="size-3.5" /> ผิดด้าน
                      </span>
                    )}
                  </td>
                  <td className="num">{moneyBlank(r.dr)}</td>
                  <td className="num">{moneyBlank(r.cr)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td />
                <td className="text-center">รวม</td>
                <td className={cn('num', !tb.balanced && 'text-danger')}><div className="grand py-1">{money(tb.totalDr)}</div></td>
                <td className={cn('num', !tb.balanced && 'text-danger')}><div className="grand py-1">{money(tb.totalCr)}</div></td>
              </tr>
              {!tb.balanced && (
                <tr>
                  <td />
                  <td className="text-center text-danger">ผลต่าง</td>
                  <td colSpan={2} className="num text-danger">{money(Math.abs(tb.diff))}</td>
                </tr>
              )}
            </tfoot>
          </table>
          </div>
        )}
      </Card>
      {tb.rows.length > 0 && (
        <PrintDocFooter
          note={
            tb.balanced
              ? `สถานะงบทดลอง: ✓ สมดุล (ยอดรวมเดบิต = เครดิต = ${money(tb.totalDr)} บาท)`
              : `คำเตือน W-01: ✗ งบทดลองไม่สมดุล — ผลต่าง ${money(Math.abs(tb.diff))} บาท`
          }
        />
      )}
    </>
  )
}
