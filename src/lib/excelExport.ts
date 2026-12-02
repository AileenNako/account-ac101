import type { Alignment, Border, Borders, Cell, CellValue, Fill, Font, Worksheet } from 'exceljs'
import {
  ACC,
  ACCOUNT_TYPE_LABEL,
  BOOKS,
  BOOK_ORDER,
  accountName,
  buildGeneralLedger,
  buildSubLedger,
  buildTrialBalance,
  lastDayOfMonth,
  monthKey,
  reconcile,
  sortEntries,
  type Account,
  type Column,
  type Entry,
  type Posting,
} from '@/lib/accounting'
import { dateLong, dateShort, monthLong } from '@/lib/format'
import type { BooksData } from '@/store/useBooks'

/**
 * ตัวสร้างไฟล์ Excel (.xlsx) รูปแบบเอกสารบัญชีไทยอย่างเป็นทางการ
 * - จัดฟอนต์ Tahoma ชัดเจนทั้ง Windows / macOS / iOS / Google Sheets
 * - ใช้สูตร Excel จริง (=SUM, =IF, =ABS, =SUMIF, ยอดคงเหลือสะสม) พร้อมผลลัพธ์แคชสำหรับ Protected View
 * - แสดงสมุดรายวันเฉพาะ 5 เล่มตรงตามรูปแบบช่องเฉพาะ, แยกประเภทแบบตัว T, บัญชีย่อยพร้อมตารางเทียบคุม และผังบัญชี
 * - ตั้งค่าหน้ากระดาษ A4 (แนวตั้ง/แนวนอน) พร้อมหัว-ท้ายกระดาษสำหรับสั่งพิมพ์จาก Excel ได้ทันที
 */

const FONT_NAME = 'Tahoma'
const NUM_FMT = '#,##0.00_)'
const NUM_FMT_DASH = '#,##0.00_);(#,##0.00);"-"_)'

const COLORS = {
  ink: 'FF0F172A',
  inkSoft: 'FF334155',
  muted: 'FF64748B',
  navy: 'FF1E3A5F',
  primary: 'FF1D4ED8',
  primarySoft: 'FFEFF6FF',
  gold: 'FF92400E',
  goldSoft: 'FFFFFBEB',
  headerBg: 'FFEEF2F7',
  subHeaderBg: 'FFF8FAFC',
  zebraBg: 'FFFAFBFD',
  totalBg: 'FFF8FAFC',
  borderLight: 'FFE2E8F0',
  borderMed: 'FF94A3B8',
  borderDark: 'FF0F172A',
  okBg: 'FFECFDF5',
  okText: 'FF065F46',
  okBorder: 'FF10B981',
  errBg: 'FFFEF2F2',
  errText: 'FF991B1B',
  errBorder: 'FFEF4444',
  warnBg: 'FFFFFBEB',
  warnText: 'FF92400E',
  warnBorder: 'FFF59E0B',
} as const

const TAB_COLORS: Record<string, string> = {
  trial: 'FF1D4ED8',
  purchase: 'FF5468B8',
  sales: 'FF1F8A7B',
  receipt: 'FF228757',
  payment: 'FFC4644A',
  general: 'FF8666BA',
  ledger: 'FF334155',
  debtor: 'FF0369A1',
  creditor: 'FF9A3412',
  chart: 'FF475569',
}

const GROUP_CREDIT =
  'จัดทำโดยกลุ่มที่ 4 A1 · นายเตชินท์ จันทร์ชูวงษ์ 2610211100016 · นายวิวิธชัย สินสอน 2610211100003 · วิชา AC101 การบัญชีเบื้องต้น'

const baht = (satang: number) => Math.round(satang) / 100
const entryColSatang = (e: Entry, c: Column) => e.lines.filter((l) => l.column === c).reduce((s, l) => s + (l.dr || l.cr), 0)
const listColSatang = (list: Entry[], c: Column) => list.reduce((s, e) => s + entryColSatang(e, c), 0)

function byMonth(entries: Entry[]): [string, Entry[]][] {
  const map = new Map<string, Entry[]>()
  for (const e of entries) {
    const k = monthKey(e.date)
    const arr = map.get(k)
    if (arr) arr.push(e)
    else map.set(k, [e])
  }
  return [...map.entries()]
}

function colLetter(colIndex1Based: number): string {
  let n = colIndex1Based
  let out = ''
  while (n > 0) {
    const rem = (n - 1) % 26
    out = String.fromCharCode(65 + rem) + out
    n = Math.floor((n - 1) / 26)
  }
  return out
}

const font = (opts: Partial<Font> = {}): Partial<Font> => ({
  name: FONT_NAME,
  size: 10,
  color: { argb: COLORS.ink },
  ...opts,
})

const fill = (argb: string): Fill => ({
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb },
})

const thinBorder = (argb: string = COLORS.borderLight): Partial<Border> => ({ style: 'thin', color: { argb } })
const medBorder = (argb: string = COLORS.borderDark): Partial<Border> => ({ style: 'medium', color: { argb } })
const doubleBorder = (argb: string = COLORS.borderDark): Partial<Border> => ({ style: 'double', color: { argb } })

const align = (
  horizontal: Alignment['horizontal'] = 'left',
  vertical: Alignment['vertical'] = 'middle',
  extra: Partial<Alignment> = {},
): Partial<Alignment> => ({
  horizontal,
  vertical,
  ...extra,
})

function setFormula(cell: Cell, formula: string, result: number | string) {
  cell.value = { formula, result } as CellValue
}

function setupSheet(
  ws: Worksheet,
  opts: {
    tabColor: string
    colWidths: number[]
    orientation: 'portrait' | 'landscape'
    fitToHeight?: number
    freezeRow?: number
    printTitleRows?: string
    companyName?: string
  },
) {
  ws.properties.tabColor = { argb: opts.tabColor }
  ws.properties.defaultRowHeight = 20
  ws.columns = opts.colWidths.map((width) => ({ width }))
  ws.views = [
    {
      showGridLines: false,
      ...(opts.freezeRow ? { state: 'frozen' as const, ySplit: opts.freezeRow } : {}),
    },
  ]
  ws.pageSetup = {
    paperSize: 9, // A4
    orientation: opts.orientation,
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: opts.fitToHeight ?? 0,
    horizontalCentered: true,
    margins: {
      left: 0.45,
      right: 0.45,
      top: 0.5,
      bottom: 0.55,
      header: 0.25,
      footer: 0.25,
    },
    ...(opts.printTitleRows ? { printTitlesRow: opts.printTitleRows } : {}),
  }
  ws.headerFooter = {
    oddFooter: `&L&8${opts.companyName ? `${opts.companyName} · ` : ''}วิชา AC101 การบัญชีเบื้องต้น (กลุ่มที่ 4 A1)&R&8หน้า &P / &N`,
  }
}

/** หัวเอกสารบัญชีไทยมาตรฐาน 3 บรรทัด (ผสานกึ่งกลางตลอดความกว้างตาราง) */
function addDocHeader(ws: Worksheet, colCount: number, companyName: string, docTitle: string, subtitle: string) {
  const lastCol = colLetter(colCount)
  ws.mergeCells(`A1:${lastCol}1`)
  ws.mergeCells(`A2:${lastCol}2`)
  ws.mergeCells(`A3:${lastCol}3`)

  const r1 = ws.getRow(1)
  r1.height = 28
  const c1 = ws.getCell('A1')
  c1.value = companyName
  c1.font = font({ size: 15, bold: true, color: { argb: COLORS.navy } })
  c1.alignment = align('center', 'middle')

  const r2 = ws.getRow(2)
  r2.height = 23
  const c2 = ws.getCell('A2')
  c2.value = docTitle
  c2.font = font({ size: 12, bold: true, color: { argb: COLORS.ink } })
  c2.alignment = align('center', 'middle')

  const r3 = ws.getRow(3)
  r3.height = 19
  const c3 = ws.getCell('A3')
  c3.value = subtitle
  c3.font = font({ size: 10, color: { argb: COLORS.muted } })
  c3.alignment = align('center', 'middle')

  ws.getRow(4).height = 10
}

function styleTableHeaderCell(
  cell: Cell,
  opts: {
    horizontal?: Alignment['horizontal']
    color?: string
    bg?: string
    top?: Partial<Border>
    bottom?: Partial<Border>
    left?: Partial<Border>
    right?: Partial<Border>
    wrapText?: boolean
  } = {},
) {
  cell.font = font({ bold: true, size: 10, color: { argb: opts.color ?? COLORS.ink } })
  cell.fill = fill(opts.bg ?? COLORS.headerBg)
  cell.alignment = align(opts.horizontal ?? 'left', 'middle', { wrapText: opts.wrapText ?? true })
  const b: Partial<Borders> = {
    top: opts.top ?? medBorder(COLORS.navy),
    bottom: opts.bottom ?? medBorder(COLORS.navy),
  }
  if (opts.left) b.left = opts.left
  if (opts.right) b.right = opts.right
  cell.border = b
}

function addEmptyRow(ws: Worksheet, rowIdx: number, colCount: number, message: string) {
  ws.mergeCells(`A${rowIdx}:${colLetter(colCount)}${rowIdx}`)
  const row = ws.getRow(rowIdx)
  row.height = 28
  const cell = ws.getCell(`A${rowIdx}`)
  cell.value = message
  cell.font = font({ italic: true, color: { argb: COLORS.muted } })
  cell.alignment = align('center', 'middle')
  for (let c = 1; c <= colCount; c++) {
    ws.getCell(rowIdx, c).border = { bottom: thinBorder(COLORS.borderLight) }
  }
}

function addCreditRow(ws: Worksheet, rowIdx: number, colCount: number, note?: string) {
  const lastCol = colLetter(colCount)
  if (note) {
    ws.mergeCells(`A${rowIdx}:${lastCol}${rowIdx}`)
    const rn = ws.getRow(rowIdx)
    rn.height = 18
    const cn = ws.getCell(`A${rowIdx}`)
    cn.value = note
    cn.font = font({ size: 8.5, italic: true, color: { argb: COLORS.muted } })
    cn.alignment = align('left', 'middle')
    rowIdx++
  }
  ws.mergeCells(`A${rowIdx}:${lastCol}${rowIdx}`)
  const rc = ws.getRow(rowIdx)
  rc.height = 18
  const cc = ws.getCell(`A${rowIdx}`)
  cc.value = GROUP_CREDIT
  cc.font = font({ size: 8.5, color: { argb: COLORS.muted } })
  cc.alignment = align('center', 'middle')
}

export async function buildExcelBuffer(data: BooksData): Promise<ArrayBuffer> {
  const mod = await import('exceljs')
  const ExcelJS = ((mod as unknown as { default?: typeof import('exceljs') }).default ?? mod) as typeof import('exceljs')
  const { accounts, parties, entries, company } = data

  const wb = new ExcelJS.Workbook()
  wb.creator = 'กลุ่มที่ 4 A1 — ระบบบัญชีร้านไอลีนเครื่องเขียน (AC101)'
  wb.lastModifiedBy = company.name
  wb.created = new Date()
  wb.modified = new Date()
  wb.calcProperties.fullCalcOnLoad = true

  const gl = buildGeneralLedger(entries, accounts)
  const tb = buildTrialBalance(gl, accounts)
  const ar = reconcile(gl, entries, parties, 'debtor')
  const ap = reconcile(gl, entries, parties, 'creditor')
  const periodMonth = monthLong(company.periodStart)
  const partyName = (id?: string) => parties.find((p) => p.id === id)?.name ?? ''

  // แถวช่วงข้อมูลงบทดลอง (ส่งต่อให้ชีตบัญชีย่อยใช้สูตร SUMIF อ้างอิงบัญชีคุมได้จริง)
  const tbStartRow = 6
  const tbEndRow = tb.rows.length > 0 ? tbStartRow + tb.rows.length - 1 : tbStartRow
  let tbWsRef: Worksheet | null = null
  let tbArCheckRow = 0
  let tbApCheckRow = 0

  // =========================================================================
  // 1. งบทดลอง (Trial Balance)
  // =========================================================================
  {
    const ws = wb.addWorksheet('งบทดลอง')
    tbWsRef = ws
    setupSheet(ws, {
      tabColor: TAB_COLORS.trial,
      colWidths: [14, 38, 19, 19],
      orientation: 'portrait',
      fitToHeight: 1,
      freezeRow: 5,
      printTitleRows: '1:5',
      companyName: company.name,
    })
    addDocHeader(ws, 4, company.name, 'งบทดลอง', `ณ วันที่ ${dateLong(company.periodEnd)}`)

    const headerRow = ws.getRow(5)
    headerRow.height = 25
    const tbHeaders: { text: string; h: Alignment['horizontal']; color?: string }[] = [
      { text: 'เลขที่บัญชี', h: 'center' },
      { text: 'ชื่อบัญชี', h: 'left' },
      { text: 'เดบิต (บาท)', h: 'right', color: COLORS.primary },
      { text: 'เครดิต (บาท)', h: 'right', color: COLORS.gold },
    ]
    tbHeaders.forEach((h, i) => {
      const cell = headerRow.getCell(i + 1)
      cell.value = h.text
      styleTableHeaderCell(cell, { horizontal: h.h, color: h.color })
    })

    let r = tbStartRow
    if (tb.rows.length === 0) {
      addEmptyRow(ws, r, 4, 'ยังไม่มียอดคงเหลือ — บันทึกรายการในสมุดรายวันหรือโหลดรายการค้าตัวอย่าง')
      r++
    } else {
      tb.rows.forEach((item, idx) => {
        const row = ws.getRow(r)
        row.height = 21
        const rowBg = idx % 2 === 1 ? fill(COLORS.zebraBg) : undefined

        const cCode = row.getCell(1)
        cCode.value = item.code
        cCode.font = font({ size: 10, color: { argb: COLORS.inkSoft } })
        cCode.alignment = align('center')

        const cName = row.getCell(2)
        cName.value = item.wrongSide ? `${item.name}  [⚠ ผิดด้าน W-04]` : item.name
        cName.font = font({ size: 10, color: { argb: item.wrongSide ? COLORS.warnText : COLORS.ink } })
        cName.alignment = align('left')

        const cDr = row.getCell(3)
        if (item.dr) {
          cDr.value = baht(item.dr)
          cDr.numFmt = NUM_FMT
        }
        cDr.font = font({ size: 10 })
        cDr.alignment = align('right')

        const cCr = row.getCell(4)
        if (item.cr) {
          cCr.value = baht(item.cr)
          cCr.numFmt = NUM_FMT
        }
        cCr.font = font({ size: 10 })
        cCr.alignment = align('right')

        for (let c = 1; c <= 4; c++) {
          const cell = row.getCell(c)
          if (rowBg) cell.fill = rowBg
          cell.border = { bottom: thinBorder(COLORS.borderLight) }
        }
        r++
      })

      // แถวรวมพร้อมสูตร SUM จริงและขีดเส้นคู่ล่างตามมาตรฐานบัญชี
      const totalRow = r
      const tr = ws.getRow(totalRow)
      tr.height = 26
      tr.getCell(1).fill = fill(COLORS.totalBg)
      tr.getCell(2).value = 'รวม'
      tr.getCell(2).font = font({ bold: true, size: 10.5 })
      tr.getCell(2).alignment = align('center')
      tr.getCell(2).fill = fill(COLORS.totalBg)

      const totDrCell = tr.getCell(3)
      setFormula(totDrCell, `SUM(C${tbStartRow}:C${tbEndRow})`, baht(tb.totalDr))
      totDrCell.numFmt = NUM_FMT
      totDrCell.font = font({ bold: true, size: 10.5, color: { argb: tb.balanced ? COLORS.ink : COLORS.errText } })
      totDrCell.alignment = align('right')
      totDrCell.fill = fill(COLORS.totalBg)
      totDrCell.border = { top: thinBorder(COLORS.borderDark), bottom: doubleBorder(COLORS.borderDark) }

      const totCrCell = tr.getCell(4)
      setFormula(totCrCell, `SUM(D${tbStartRow}:D${tbEndRow})`, baht(tb.totalCr))
      totCrCell.numFmt = NUM_FMT
      totCrCell.font = font({ bold: true, size: 10.5, color: { argb: tb.balanced ? COLORS.ink : COLORS.errText } })
      totCrCell.alignment = align('right')
      totCrCell.fill = fill(COLORS.totalBg)
      totCrCell.border = { top: thinBorder(COLORS.borderDark), bottom: doubleBorder(COLORS.borderDark) }
      r++

      // แถวผลต่างกรณีไม่สมดุล (โหมดทดสอบ W-01)
      if (!tb.balanced) {
        const diffRow = ws.getRow(r)
        diffRow.height = 23
        diffRow.getCell(2).value = 'ผลต่าง (W-01: งบทดลองไม่สมดุล)'
        diffRow.getCell(2).font = font({ bold: true, color: { argb: COLORS.errText } })
        diffRow.getCell(2).alignment = align('center')
        ws.mergeCells(`C${r}:D${r}`)
        const dCell = diffRow.getCell(3)
        setFormula(dCell, `ABS(C${totalRow}-D${totalRow})`, baht(Math.abs(tb.diff)))
        dCell.numFmt = NUM_FMT
        dCell.font = font({ bold: true, color: { argb: COLORS.errText } })
        dCell.alignment = align('right')
        for (let c = 1; c <= 4; c++) {
          diffRow.getCell(c).fill = fill(COLORS.errBg)
          diffRow.getCell(c).border = { bottom: thinBorder(COLORS.errBorder) }
        }
        r++
      }

      // กล่องตรวจสอบความถูกต้องอัตโนมัติ (ใช้สูตร Excel จริง)
      r++ // เว้น 1 บรรทัด
      const boxTitleRow = ws.getRow(r)
      boxTitleRow.height = 22
      ws.mergeCells(`A${r}:D${r}`)
      boxTitleRow.getCell(1).value = 'สรุปผลการตรวจสอบความถูกต้องของบัญชี (คำนวณอัตโนมัติด้วยสูตร Excel)'
      boxTitleRow.getCell(1).font = font({ bold: true, size: 9.5, color: { argb: COLORS.navy } })
      boxTitleRow.getCell(1).fill = fill(COLORS.headerBg)
      boxTitleRow.getCell(1).alignment = align('left', 'middle', { indent: 1 })
      for (let c = 1; c <= 4; c++) {
        boxTitleRow.getCell(c).border = {
          top: thinBorder(COLORS.borderMed),
          bottom: thinBorder(COLORS.borderLight),
          left: c === 1 ? thinBorder(COLORS.borderMed) : undefined,
          right: c === 4 ? thinBorder(COLORS.borderMed) : undefined,
        }
      }
      r++

      // แถวตรวจ 1: ความสมดุลงบทดลอง
      const chk1 = ws.getRow(r)
      chk1.height = 22
      ws.mergeCells(`A${r}:B${r}`)
      chk1.getCell(1).value = '1. ตรวจความสมดุลงบทดลอง (ยอดรวมเดบิต = ยอดรวมเครดิต)'
      chk1.getCell(1).font = font({ size: 9.5 })
      chk1.getCell(1).alignment = align('left', 'middle', { indent: 1 })
      const chk1Status = chk1.getCell(3)
      setFormula(
        chk1Status,
        `IF(ROUND(C${totalRow}-D${totalRow},2)=0,"✓ สมดุล","✗ ไม่สมดุล (W-01)")`,
        tb.balanced ? '✓ สมดุล' : '✗ ไม่สมดุล (W-01)',
      )
      chk1Status.font = font({ bold: true, size: 9.5, color: { argb: tb.balanced ? COLORS.okText : COLORS.errText } })
      chk1Status.alignment = align('center')
      const chk1Diff = chk1.getCell(4)
      setFormula(chk1Diff, `ABS(C${totalRow}-D${totalRow})`, baht(Math.abs(tb.diff)))
      chk1Diff.numFmt = '"ผลต่าง "#,##0.00'
      chk1Diff.font = font({ size: 9.5, color: { argb: tb.balanced ? COLORS.okText : COLORS.errText } })
      chk1Diff.alignment = align('right')
      for (let c = 1; c <= 4; c++) {
        chk1.getCell(c).fill = fill(tb.balanced ? COLORS.okBg : COLORS.errBg)
        chk1.getCell(c).border = {
          bottom: thinBorder(COLORS.borderLight),
          left: c === 1 ? thinBorder(COLORS.borderMed) : undefined,
          right: c === 4 ? thinBorder(COLORS.borderMed) : undefined,
        }
      }
      r++

      // แถวตรวจ 2: บัญชีย่อยลูกหนี้ vs บัญชีคุม 102 (ผูกสูตรข้ามชีตหลังสร้างชีตบัญชีย่อย)
      tbArCheckRow = r
      const chk2 = ws.getRow(r)
      chk2.height = 21
      ws.mergeCells(`A${r}:B${r}`)
      chk2.getCell(1).value = `2. เทียบบัญชีย่อยลูกหนี้กับบัญชีคุม ${ACC.AR} (ลูกหนี้การค้า)`
      chk2.getCell(1).font = font({ size: 9.5 })
      chk2.getCell(1).alignment = align('left', 'middle', { indent: 1 })
      chk2.getCell(3).value = ar.ok ? '✓ ตรงกัน' : '⚠ ไม่ตรงกัน (W-02)'
      chk2.getCell(3).font = font({ bold: true, size: 9.5, color: { argb: ar.ok ? COLORS.okText : COLORS.warnText } })
      chk2.getCell(3).alignment = align('center')
      chk2.getCell(4).value = baht(ar.subTotal)
      chk2.getCell(4).numFmt = NUM_FMT
      chk2.getCell(4).font = font({ size: 9.5, color: { argb: ar.ok ? COLORS.okText : COLORS.warnText } })
      chk2.getCell(4).alignment = align('right')
      for (let c = 1; c <= 4; c++) {
        chk2.getCell(c).fill = fill(ar.ok ? COLORS.okBg : COLORS.warnBg)
        chk2.getCell(c).border = {
          bottom: thinBorder(COLORS.borderLight),
          left: c === 1 ? thinBorder(COLORS.borderMed) : undefined,
          right: c === 4 ? thinBorder(COLORS.borderMed) : undefined,
        }
      }
      r++

      // แถวตรวจ 3: บัญชีย่อยเจ้าหนี้ vs บัญชีคุม 201 (ผูกสูตรข้ามชีตหลังสร้างชีตบัญชีย่อย)
      tbApCheckRow = r
      const chk3 = ws.getRow(r)
      chk3.height = 21
      ws.mergeCells(`A${r}:B${r}`)
      chk3.getCell(1).value = `3. เทียบบัญชีย่อยเจ้าหนี้กับบัญชีคุม ${ACC.AP} (เจ้าหนี้การค้า)`
      chk3.getCell(1).font = font({ size: 9.5 })
      chk3.getCell(1).alignment = align('left', 'middle', { indent: 1 })
      chk3.getCell(3).value = ap.ok ? '✓ ตรงกัน' : '⚠ ไม่ตรงกัน (W-03)'
      chk3.getCell(3).font = font({ bold: true, size: 9.5, color: { argb: ap.ok ? COLORS.okText : COLORS.warnText } })
      chk3.getCell(3).alignment = align('center')
      chk3.getCell(4).value = baht(ap.subTotal)
      chk3.getCell(4).numFmt = NUM_FMT
      chk3.getCell(4).font = font({ size: 9.5, color: { argb: ap.ok ? COLORS.okText : COLORS.warnText } })
      chk3.getCell(4).alignment = align('right')
      for (let c = 1; c <= 4; c++) {
        chk3.getCell(c).fill = fill(ap.ok ? COLORS.okBg : COLORS.warnBg)
        chk3.getCell(c).border = {
          bottom: thinBorder(COLORS.borderMed),
          left: c === 1 ? thinBorder(COLORS.borderMed) : undefined,
          right: c === 4 ? thinBorder(COLORS.borderMed) : undefined,
        }
      }
      r++
    }

    r++
    addCreditRow(ws, r, 4, `ระบบบัญชีสินค้าแบบสิ้นงวด (Periodic Inventory) · กิจการสมมติไม่มี VAT · ข้อมูล ณ ${dateLong(company.periodEnd)}`)
  }

  // =========================================================================
  // 2. สมุดรายวันซื้อ & สมุดรายวันขาย (Purchase / Sales Journals)
  // =========================================================================
  for (const book of ['purchase', 'sales'] as const) {
    const meta = BOOKS[book]
    const isPurchase = book === 'purchase'
    const cKey: Column = isPurchase ? 'ap' : 'ar'
    const bookEntries = sortEntries(entries.filter((e) => e.book === book))
    const ws = wb.addWorksheet(meta.name.replace('สมุดรายวัน', 'สมุด'))

    setupSheet(ws, {
      tabColor: TAB_COLORS[book],
      colWidths: [14, 18, 36, 15, 11, 18],
      orientation: 'portrait',
      fitToHeight: 1,
      freezeRow: 5,
      printTitleRows: '1:5',
      companyName: company.name,
    })
    addDocHeader(ws, 6, company.name, `${meta.name} (หน้า ${meta.abbr}.1)`, `ประจำเดือน ${periodMonth}`)

    const hr = ws.getRow(5)
    hr.height = 25
    const headers: { text: string; h: Alignment['horizontal'] }[] = [
      { text: 'วันที่', h: 'center' },
      { text: 'เลขที่ใบกำกับสินค้า', h: 'center' },
      { text: isPurchase ? 'ชื่อเจ้าหนี้' : 'ชื่อลูกหนี้', h: 'left' },
      { text: 'เงื่อนไข', h: 'center' },
      { text: 'หน้าบัญชี', h: 'center' },
      { text: 'จำนวนเงิน (บาท)', h: 'right' },
    ]
    headers.forEach((h, i) => {
      const cell = hr.getCell(i + 1)
      cell.value = h.text
      styleTableHeaderCell(cell, { horizontal: h.h })
    })

    let r = 6
    if (bookEntries.length === 0) {
      addEmptyRow(ws, r, 6, `ยังไม่มีรายการใน${meta.name}`)
      r++
    } else {
      for (const [ym, list] of byMonth(bookEntries)) {
        const startRow = r
        list.forEach((e, idx) => {
          const line = e.lines.find((l) => l.column === cKey)
          const amt = entryColSatang(e, cKey)
          const row = ws.getRow(r)
          row.height = 21
          const rowBg = idx % 2 === 1 ? fill(COLORS.zebraBg) : undefined

          row.getCell(1).value = dateShort(e.date)
          row.getCell(1).alignment = align('center')

          row.getCell(2).value = e.docNo
          row.getCell(2).alignment = align('center')

          row.getCell(3).value = partyName(line?.partyId) + (e.isTest ? ' [รายการทดสอบ]' : '')
          row.getCell(3).alignment = align('left')

          row.getCell(4).value = e.terms ?? ''
          row.getCell(4).alignment = align('center')
          row.getCell(4).font = font({ color: { argb: COLORS.muted } })

          row.getCell(5).value = line?.partyId ? '✓' : ''
          row.getCell(5).alignment = align('center')
          row.getCell(5).font = font({ bold: true, color: { argb: COLORS.okText } })

          row.getCell(6).value = baht(amt)
          row.getCell(6).numFmt = NUM_FMT
          row.getCell(6).alignment = align('right')

          for (let c = 1; c <= 6; c++) {
            const cell = row.getCell(c)
            if (c !== 4 && c !== 5) cell.font = font()
            if (rowBg) cell.fill = rowBg
            cell.border = { bottom: thinBorder(COLORS.borderLight) }
          }
          r++
        })
        const endRow = r - 1

        // แถวรวมประจำเดือน + สูตร SUM
        const tot = ws.getRow(r)
        tot.height = 25
        ws.mergeCells(`A${r}:E${r}`)
        tot.getCell(1).value = `รวม ${dateShort(lastDayOfMonth(ym))}   (เดบิต ${isPurchase ? 'ซื้อ' : 'ลูกหนี้การค้า'} / เครดิต ${isPurchase ? 'เจ้าหนี้การค้า' : 'ขาย'})`
        tot.getCell(1).font = font({ bold: true, size: 10 })
        tot.getCell(1).alignment = align('left', 'middle', { indent: 1 })
        tot.getCell(1).fill = fill(COLORS.totalBg)

        const totCell = tot.getCell(6)
        setFormula(totCell, `SUM(F${startRow}:F${endRow})`, baht(listColSatang(list, cKey)))
        totCell.numFmt = NUM_FMT
        totCell.font = font({ bold: true, size: 10.5 })
        totCell.alignment = align('right')
        totCell.fill = fill(COLORS.totalBg)
        totCell.border = { top: thinBorder(COLORS.borderDark), bottom: doubleBorder(COLORS.borderDark) }
        r++

        // แถวเลขที่บัญชีที่ผ่านรายการ
        const refRow = ws.getRow(r)
        refRow.height = 18
        refRow.getCell(6).value = isPurchase ? `(${ACC.PURCHASE}) / (${ACC.AP})` : `(${ACC.AR}) / (${ACC.SALES})`
        refRow.getCell(6).font = font({ size: 9, color: { argb: COLORS.muted } })
        refRow.getCell(6).alignment = align('right')
        r++
      }
    }
    r++
    addCreditRow(ws, r, 6)
  }

  // =========================================================================
  // 3. สมุดรายวันรับเงิน & สมุดรายวันจ่ายเงิน (Multi-Column Cash Journals)
  // =========================================================================
  for (const book of ['receipt', 'payment'] as const) {
    const meta = BOOKS[book]
    const isR = book === 'receipt'
    const bookEntries = sortEntries(entries.filter((e) => e.book === book))
    const ws = wb.addWorksheet(meta.name.replace('สมุดรายวัน', 'สมุด'))

    // คอลัมน์ทั้งหมด 11 คอลัมน์ตรงตามตารางจริง:
    // รับเงิน:  [1:วันที่, 2:เลขที่, 3:รายการ, 4:หน้าบัญชี] | Dr:[5:เงินสด, 6:ส่วนลดจ่าย] | Cr:[7:ลูกหนี้การค้า, 8:ขาย, 9:ชื่อบัญชี, 10:เลขที่, 11:จำนวนเงิน]
    // จ่ายเงิน: [1:วันที่, 2:เลขที่, 3:รายการ, 4:หน้าบัญชี] | Dr:[5:เจ้าหนี้การค้า, 6:ซื้อ, 7:ชื่อบัญชี, 8:เลขที่, 9:จำนวนเงิน] | Cr:[10:ส่วนลดรับ, 11:เงินสด]
    const colWidths = isR
      ? [13, 11, 30, 8, 14, 13, 14, 13, 24, 9, 14]
      : [13, 11, 30, 8, 14, 13, 24, 9, 14, 13, 14]

    setupSheet(ws, {
      tabColor: TAB_COLORS[book],
      colWidths,
      orientation: 'landscape',
      fitToHeight: 1,
      freezeRow: 6,
      printTitleRows: '1:6',
      companyName: company.name,
    })
    addDocHeader(ws, 11, company.name, `${meta.name} (หน้า ${meta.abbr}.1)`, `ประจำเดือน ${periodMonth}`)

    // หัวตาราง 2 ชั้น (แถว 5 และแถว 6)
    const r5 = ws.getRow(5)
    const r6 = ws.getRow(6)
    r5.height = 22
    r6.height = 24

    // ผสานคอลัมน์ 1..4 แนวตั้ง
    const baseCols: { col: number; text: string; h: Alignment['horizontal'] }[] = [
      { col: 1, text: 'วันที่', h: 'center' },
      { col: 2, text: 'เลขที่', h: 'center' },
      { col: 3, text: 'รายการ', h: 'left' },
      { col: 4, text: 'หน้า', h: 'center' },
    ]
    for (const bc of baseCols) {
      const L = colLetter(bc.col)
      ws.mergeCells(`${L}5:${L}6`)
      r5.getCell(bc.col).value = bc.text
      styleTableHeaderCell(r5.getCell(bc.col), { horizontal: bc.h, bottom: undefined })
      styleTableHeaderCell(r6.getCell(bc.col), { horizontal: bc.h, top: undefined })
    }

    // กลุ่มเดบิต / เครดิต
    const drRange = isR ? 'E5:F5' : 'E5:I5'
    const crRange = isR ? 'G5:K5' : 'J5:K5'
    const drStartCol = 5
    const drEndCol = isR ? 6 : 9
    const crStartCol = isR ? 7 : 10
    const crEndCol = 11

    ws.mergeCells(drRange)
    r5.getCell(drStartCol).value = 'เดบิต'
    for (let c = drStartCol; c <= drEndCol; c++) {
      styleTableHeaderCell(r5.getCell(c), {
        horizontal: 'center',
        color: COLORS.primary,
        bg: COLORS.primarySoft,
        bottom: thinBorder(COLORS.borderMed),
        left: c === drStartCol ? medBorder(COLORS.borderMed) : undefined,
      })
    }

    ws.mergeCells(crRange)
    r5.getCell(crStartCol).value = 'เครดิต'
    for (let c = crStartCol; c <= crEndCol; c++) {
      styleTableHeaderCell(r5.getCell(c), {
        horizontal: 'center',
        color: COLORS.gold,
        bg: COLORS.goldSoft,
        bottom: thinBorder(COLORS.borderMed),
        left: c === crStartCol ? medBorder(COLORS.borderMed) : undefined,
      })
    }

    const subCols: { col: number; text: string; h: Alignment['horizontal']; vline?: boolean }[] = isR
      ? [
          { col: 5, text: 'เงินสด', h: 'right', vline: true },
          { col: 6, text: 'ส่วนลดจ่าย', h: 'right' },
          { col: 7, text: 'ลูกหนี้การค้า', h: 'right', vline: true },
          { col: 8, text: 'ขาย', h: 'right' },
          { col: 9, text: 'ชื่อบัญชีอื่น', h: 'left', vline: true },
          { col: 10, text: 'เลขที่', h: 'center' },
          { col: 11, text: 'จำนวนเงิน', h: 'right' },
        ]
      : [
          { col: 5, text: 'เจ้าหนี้การค้า', h: 'right', vline: true },
          { col: 6, text: 'ซื้อ', h: 'right' },
          { col: 7, text: 'ชื่อบัญชีอื่น', h: 'left', vline: true },
          { col: 8, text: 'เลขที่', h: 'center' },
          { col: 9, text: 'จำนวนเงิน', h: 'right' },
          { col: 10, text: 'ส่วนลดรับ', h: 'right', vline: true },
          { col: 11, text: 'เงินสด', h: 'right' },
        ]

    for (const sc of subCols) {
      r6.getCell(sc.col).value = sc.text
      styleTableHeaderCell(r6.getCell(sc.col), {
        horizontal: sc.h,
        top: thinBorder(COLORS.borderMed),
        left: sc.vline ? medBorder(COLORS.borderMed) : undefined,
      })
    }

    const vlineCols = isR ? new Set([5, 7, 9]) : new Set([5, 7, 10])
    const numCols = isR
      ? [
          { col: 5, c: 'cash' as Column, code: `(${ACC.CASH})` },
          { col: 6, c: 'discAllowed' as Column, code: `(${ACC.DISC_ALLOWED})` },
          { col: 7, c: 'ar' as Column, code: `(${ACC.AR})` },
          { col: 8, c: 'sales' as Column, code: `(${ACC.SALES})` },
          { col: 11, c: 'other' as Column, code: '(✗)' },
        ]
      : [
          { col: 5, c: 'ap' as Column, code: `(${ACC.AP})` },
          { col: 6, c: 'purchase' as Column, code: `(${ACC.PURCHASE})` },
          { col: 9, c: 'other' as Column, code: '(✗)' },
          { col: 10, c: 'discReceived' as Column, code: `(${ACC.DISC_RECEIVED})` },
          { col: 11, c: 'cash' as Column, code: `(${ACC.CASH})` },
        ]
    const otherNameCol = isR ? 9 : 7
    const otherCodeCol = isR ? 10 : 8
    const otherAmtCol = isR ? 11 : 9

    let r = 7
    if (bookEntries.length === 0) {
      addEmptyRow(ws, r, 11, `ยังไม่มีรายการใน${meta.name}`)
      r++
    } else {
      for (const [ym, list] of byMonth(bookEntries)) {
        const startRow = r
        list.forEach((e, eIdx) => {
          const pl = e.lines.find((l) => l.partyId)
          const others = e.lines.filter((l) => l.column === 'other')
          const lineCount = Math.max(1, others.length)
          const rowBg = eIdx % 2 === 1 ? fill(COLORS.zebraBg) : undefined

          for (let li = 0; li < lineCount; li++) {
            const row = ws.getRow(r)
            const isFirst = li === 0
            const isLast = li === lineCount - 1
            const descText = pl
              ? e.memo
                ? `${partyName(pl.partyId)} — ${e.memo}`
                : partyName(pl.partyId)
              : e.memo

            row.height = isFirst && descText.length > 34 ? 30 : 21

            if (isFirst) {
              row.getCell(1).value = dateShort(e.date)
              row.getCell(1).alignment = align('center')
              row.getCell(2).value = e.docNo
              row.getCell(2).alignment = align('center')
              row.getCell(3).value = descText + (e.isTest ? ' [ทดสอบ]' : '')
              row.getCell(3).alignment = align('left', 'middle', { wrapText: true })
              row.getCell(4).value = pl ? '✓' : ''
              row.getCell(4).alignment = align('center')
              row.getCell(4).font = font({ bold: true, color: { argb: COLORS.okText } })

              for (const nc of numCols) {
                if (nc.c === 'other') continue
                const val = entryColSatang(e, nc.c)
                if (val) {
                  row.getCell(nc.col).value = baht(val)
                  row.getCell(nc.col).numFmt = NUM_FMT
                }
                row.getCell(nc.col).alignment = align('right')
              }
            }

            const o = others[li]
            if (o) {
              row.getCell(otherNameCol).value = accountName(accounts, o.account)
              row.getCell(otherNameCol).alignment = align('left', 'middle', { wrapText: true })
              row.getCell(otherCodeCol).value = o.account
              row.getCell(otherCodeCol).alignment = align('center')
              row.getCell(otherCodeCol).font = font({ size: 9.5, color: { argb: COLORS.muted } })
              const oAmt = o.dr || o.cr
              if (oAmt) {
                row.getCell(otherAmtCol).value = baht(oAmt)
                row.getCell(otherAmtCol).numFmt = NUM_FMT
              }
              row.getCell(otherAmtCol).alignment = align('right')
            }

            for (let c = 1; c <= 11; c++) {
              const cell = row.getCell(c)
              if (c !== 4 && c !== otherCodeCol) cell.font = font({ size: 9.5 })
              if (rowBg) cell.fill = rowBg
              cell.border = {
                bottom: isLast ? thinBorder(COLORS.borderLight) : undefined,
                left: vlineCols.has(c) ? thinBorder(COLORS.borderMed) : undefined,
              }
            }
            r++
          }
        })
        const endRow = r - 1

        // แถวรวมประจำเดือนด้วยสูตร SUM ทุกคอลัมน์ตัวเลข + ขีดเส้นคู่
        const totRowIdx = r
        const tot = ws.getRow(totRowIdx)
        tot.height = 25
        ws.mergeCells(`A${totRowIdx}:D${totRowIdx}`)
        tot.getCell(1).value = `รวม ${dateShort(lastDayOfMonth(ym))}`
        tot.getCell(1).font = font({ bold: true, size: 10 })
        tot.getCell(1).alignment = align('left', 'middle', { indent: 1 })

        for (let c = 1; c <= 11; c++) {
          tot.getCell(c).fill = fill(COLORS.totalBg)
          tot.getCell(c).border = {
            top: thinBorder(COLORS.borderDark),
            bottom: doubleBorder(COLORS.borderDark),
            left: vlineCols.has(c) ? thinBorder(COLORS.borderMed) : undefined,
          }
        }
        for (const nc of numCols) {
          const L = colLetter(nc.col)
          const cell = tot.getCell(nc.col)
          setFormula(cell, `SUM(${L}${startRow}:${L}${endRow})`, baht(listColSatang(list, nc.c)))
          cell.numFmt = NUM_FMT_DASH
          cell.font = font({ bold: true, size: 10 })
          cell.alignment = align('right')
        }
        r++

        // แถวเลขที่บัญชีที่ผ่านรายการ (101) (403) ...
        const refRow = ws.getRow(r)
        refRow.height = 18
        for (const nc of numCols) {
          refRow.getCell(nc.col).value = nc.code
          refRow.getCell(nc.col).font = font({ size: 9, color: { argb: COLORS.muted } })
          refRow.getCell(nc.col).alignment = align('right')
        }
        r++

        // แถวตรวจยอดรวมแนวนอน (Cross-foot: ผลรวมเดบิต = ผลรวมเครดิต)
        const drTotSatang = isR
          ? listColSatang(list, 'cash') + listColSatang(list, 'discAllowed')
          : listColSatang(list, 'ap') + listColSatang(list, 'purchase') + listColSatang(list, 'other')
        const crTotSatang = isR
          ? listColSatang(list, 'ar') + listColSatang(list, 'sales') + listColSatang(list, 'other')
          : listColSatang(list, 'discReceived') + listColSatang(list, 'cash')
        const drFormula = isR ? `E${totRowIdx}+F${totRowIdx}` : `E${totRowIdx}+F${totRowIdx}+I${totRowIdx}`
        const crFormula = isR ? `G${totRowIdx}+H${totRowIdx}+K${totRowIdx}` : `J${totRowIdx}+K${totRowIdx}`
        const crossOk = drTotSatang === crTotSatang

        const cf = ws.getRow(r)
        cf.height = 20
        ws.mergeCells(`A${r}:D${r}`)
        cf.getCell(1).value = 'ตรวจยอดรวมเดบิต = เครดิต (Cross-foot)'
        cf.getCell(1).font = font({ size: 9, italic: true, color: { argb: COLORS.muted } })
        cf.getCell(1).alignment = align('left', 'middle', { indent: 1 })
        ws.mergeCells(`E${r}:F${r}`)
        setFormula(cf.getCell(5), drFormula, baht(drTotSatang))
        cf.getCell(5).numFmt = '"รวมเดบิต "#,##0.00'
        cf.getCell(5).font = font({ size: 9, bold: true, color: { argb: COLORS.primary } })
        cf.getCell(5).alignment = align('right')
        ws.mergeCells(`G${r}:I${r}`)
        setFormula(cf.getCell(7), crFormula, baht(crTotSatang))
        cf.getCell(7).numFmt = '"รวมเครดิต "#,##0.00'
        cf.getCell(7).font = font({ size: 9, bold: true, color: { argb: COLORS.gold } })
        cf.getCell(7).alignment = align('right')
        ws.mergeCells(`J${r}:K${r}`)
        setFormula(
          cf.getCell(10),
          `IF(ROUND((${drFormula})-(${crFormula}),2)=0,"✓ สมดุล","✗ ไม่สมดุล")`,
          crossOk ? '✓ สมดุล' : '✗ ไม่สมดุล',
        )
        cf.getCell(10).font = font({ size: 9, bold: true, color: { argb: crossOk ? COLORS.okText : COLORS.errText } })
        cf.getCell(10).alignment = align('center')
        for (let c = 1; c <= 11; c++) {
          cf.getCell(c).fill = fill(crossOk ? COLORS.okBg : COLORS.errBg)
          cf.getCell(c).border = { top: thinBorder(COLORS.borderLight), bottom: thinBorder(COLORS.borderLight) }
        }
        r++
      }
    }
    r++
    addCreditRow(ws, r, 11)
  }

  // =========================================================================
  // 4. สมุดรายวันทั่วไป (General Journal)
  // =========================================================================
  {
    const meta = BOOKS.general
    const bookEntries = sortEntries(entries.filter((e) => e.book === 'general'))
    const ws = wb.addWorksheet(meta.name.replace('สมุดรายวัน', 'สมุด'))

    setupSheet(ws, {
      tabColor: TAB_COLORS.general,
      colWidths: [14, 52, 14, 17, 17],
      orientation: 'portrait',
      fitToHeight: 1,
      freezeRow: 5,
      printTitleRows: '1:5',
      companyName: company.name,
    })
    addDocHeader(ws, 5, company.name, `${meta.name} (หน้า ${meta.abbr}.1)`, `ประจำเดือน ${periodMonth}`)

    const hr = ws.getRow(5)
    hr.height = 25
    const headers: { text: string; h: Alignment['horizontal']; color?: string }[] = [
      { text: 'วันที่', h: 'center' },
      { text: 'ชื่อบัญชีและคำอธิบาย', h: 'left' },
      { text: 'เลขที่บัญชี', h: 'center' },
      { text: 'เดบิต (บาท)', h: 'right', color: COLORS.primary },
      { text: 'เครดิต (บาท)', h: 'right', color: COLORS.gold },
    ]
    headers.forEach((h, i) => {
      hr.getCell(i + 1).value = h.text
      styleTableHeaderCell(hr.getCell(i + 1), { horizontal: h.h, color: h.color })
    })

    let r = 6
    if (bookEntries.length === 0) {
      addEmptyRow(ws, r, 5, `ยังไม่มีรายการใน${meta.name}`)
      r++
    } else {
      const startRow = r
      let grandDr = 0
      let grandCr = 0

      for (const e of bookEntries) {
        const lines = [...e.lines].sort((a, b) => (b.dr ? 1 : 0) - (a.dr ? 1 : 0))
        lines.forEach((l, li) => {
          const row = ws.getRow(r)
          row.height = 20
          if (li === 0) {
            row.getCell(1).value = dateShort(e.date)
            row.getCell(1).alignment = align('center')
          }
          const nameTxt = `${accountName(accounts, l.account)}${l.partyId ? ` – ${partyName(l.partyId)}` : ''}${li === 0 && e.isTest ? ' [รายการทดสอบ]' : ''}`
          row.getCell(2).value = nameTxt
          row.getCell(2).alignment = align('left', 'middle', { indent: l.cr ? 3 : 0 })
          row.getCell(2).font = font({ color: { argb: e.isTest ? COLORS.warnText : COLORS.ink } })

          row.getCell(3).value = `${l.account}${l.partyId ? ' / ✓' : ''}`
          row.getCell(3).alignment = align('center')
          row.getCell(3).font = font({ size: 9.5, color: { argb: COLORS.muted } })

          if (l.dr) {
            grandDr += l.dr
            row.getCell(4).value = baht(l.dr)
            row.getCell(4).numFmt = NUM_FMT
          }
          row.getCell(4).alignment = align('right')

          if (l.cr) {
            grandCr += l.cr
            row.getCell(5).value = baht(l.cr)
            row.getCell(5).numFmt = NUM_FMT
          }
          row.getCell(5).alignment = align('right')

          for (let c = 1; c <= 5; c++) {
            if (c !== 2 && c !== 3) row.getCell(c).font = font()
          }
          r++
        })

        // คำอธิบายรายการ
        const memoRow = ws.getRow(r)
        const memoText = `(${e.memo})${e.docNo ? `   [${e.docNo}]` : ''}`
        memoRow.height = memoText.length > 56 ? 30 : 21
        memoRow.getCell(2).value = memoText
        memoRow.getCell(2).font = font({ size: 9, italic: true, color: { argb: COLORS.muted } })
        memoRow.getCell(2).alignment = align('left', 'middle', { wrapText: true })
        for (let c = 1; c <= 5; c++) {
          memoRow.getCell(c).border = { bottom: thinBorder(COLORS.borderLight) }
        }
        r++
      }
      const endRow = r - 1

      // รวมสมุดรายวันทั่วไป
      const tot = ws.getRow(r)
      tot.height = 25
      ws.mergeCells(`A${r}:C${r}`)
      tot.getCell(1).value = 'รวมสมุดรายวันทั่วไป'
      tot.getCell(1).font = font({ bold: true })
      tot.getCell(1).alignment = align('center')
      tot.getCell(1).fill = fill(COLORS.totalBg)

      const dCell = tot.getCell(4)
      setFormula(dCell, `SUM(D${startRow}:D${endRow})`, baht(grandDr))
      dCell.numFmt = NUM_FMT
      dCell.font = font({ bold: true, color: { argb: grandDr === grandCr ? COLORS.ink : COLORS.errText } })
      dCell.alignment = align('right')
      dCell.fill = fill(COLORS.totalBg)
      dCell.border = { top: thinBorder(COLORS.borderDark), bottom: doubleBorder(COLORS.borderDark) }

      const cCell = tot.getCell(5)
      setFormula(cCell, `SUM(E${startRow}:E${endRow})`, baht(grandCr))
      cCell.numFmt = NUM_FMT
      cCell.font = font({ bold: true, color: { argb: grandDr === grandCr ? COLORS.ink : COLORS.errText } })
      cCell.alignment = align('right')
      cCell.fill = fill(COLORS.totalBg)
      cCell.border = { top: thinBorder(COLORS.borderDark), bottom: doubleBorder(COLORS.borderDark) }
      r++
    }
    r++
    addCreditRow(ws, r, 5)
  }

  // =========================================================================
  // 5. บัญชีแยกประเภททั่วไป (General Ledger — รูปแบบตัว T ตามตำราไทย 8 คอลัมน์)
  // =========================================================================
  {
    const ws = wb.addWorksheet('แยกประเภททั่วไป')
    setupSheet(ws, {
      tabColor: TAB_COLORS.ledger,
      colWidths: [13, 25, 8, 16, 13, 25, 8, 16],
      orientation: 'landscape',
      fitToHeight: 0,
      printTitleRows: '1:3',
      companyName: company.name,
    })
    addDocHeader(ws, 8, company.name, 'บัญชีแยกประเภททั่วไป (แบบตัว T)', `ประจำเดือน ${periodMonth}`)

    const activeCodes = Object.keys(gl).sort()
    let r = 5
    // คุมการตัดหน้ากระดาษ A4 แนวนอนไม่ให้ผ่ากลางบัญชีตัว T
    // พื้นที่สูงใช้งานต่อหน้า A4 แนวนอนหลังหักขอบบน-ล่างและหัวเอกสารซ้ำ ~410 pt
    const MAX_PAGE_PT = 395
    let usedPagePt = 0

    if (activeCodes.length === 0) {
      addEmptyRow(ws, r, 8, 'ยังไม่มีบัญชีที่มีการเคลื่อนไหว')
      r++
    } else {
      for (const code of activeCodes) {
        const postings = gl[code]
        const acc = accounts.find((a) => a.code === code)
        const title = acc?.name ?? `(ไม่พบบัญชี ${code})`
        const drs = postings.filter((p) => p.dr > 0)
        const crs = postings.filter((p) => p.cr > 0)
        const totalDr = drs.reduce((s, p) => s + p.dr, 0)
        const totalCr = crs.reduce((s, p) => s + p.cr, 0)
        const bal = totalDr - totalCr
        const needBalancing = drs.length > 0 && crs.length > 0
        const lastDate = postings.reduce((m, p) => (p.date > m ? p.date : m), '')
        const wrongSide = bal !== 0 && acc && (bal > 0 ? 'dr' : 'cr') !== acc.normal

        type TRow = { p?: Posting; carry?: number }
        const left: TRow[] = drs.map((p) => ({ p }))
        const right: TRow[] = crs.map((p) => ({ p }))
        if (needBalancing && bal !== 0) (bal > 0 ? right : left).push({ carry: Math.abs(bal) })
        const lineCount = Math.max(left.length, right.length)
        const grand = needBalancing ? Math.max(totalDr, totalCr) : null
        const hasTotal = grand !== null || drs.length > 1 || crs.length > 1
        const blockPt = 23 + 22 + lineCount * 20 + (hasTotal ? 24 : 0) + 12

        if (usedPagePt > 0 && usedPagePt + blockPt > MAX_PAGE_PT) {
          ws.getRow(r - 1).addPageBreak()
          usedPagePt = 0
        }
        usedPagePt += blockPt

        // แถบชื่อบัญชี + เลขที่ + คงเหลือ
        const banner = ws.getRow(r)
        banner.height = 23
        ws.mergeCells(`A${r}:D${r}`)
        ws.mergeCells(`E${r}:F${r}`)
        ws.mergeCells(`G${r}:H${r}`)

        banner.getCell(1).value = title
        banner.getCell(1).font = font({ bold: true, size: 11, color: { argb: COLORS.navy } })
        banner.getCell(1).alignment = align('left', 'middle', { indent: 1 })
        banner.getCell(1).fill = fill(COLORS.subHeaderBg)

        banner.getCell(5).value = `เลขที่บัญชี ${code}`
        banner.getCell(5).font = font({ bold: true, size: 10, color: { argb: COLORS.inkSoft } })
        banner.getCell(5).alignment = align('right', 'middle')
        banner.getCell(5).fill = fill(COLORS.subHeaderBg)

        const balText =
          bal === 0
            ? 'คงเหลือ 0.00'
            : `คงเหลือ ${baht(Math.abs(bal)).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${bal > 0 ? 'Dr' : 'Cr'}`
        banner.getCell(7).value = balText
        banner.getCell(7).font = font({
          bold: true,
          size: 9.5,
          color: { argb: wrongSide ? COLORS.warnText : COLORS.primary },
        })
        banner.getCell(7).alignment = align('center', 'middle')
        banner.getCell(7).fill = fill(wrongSide ? COLORS.warnBg : COLORS.primarySoft)

        for (let c = 1; c <= 8; c++) {
          banner.getCell(c).border = {
            top: thinBorder(COLORS.borderMed),
            left: c === 1 ? thinBorder(COLORS.borderMed) : undefined,
            right: c === 8 ? thinBorder(COLORS.borderMed) : undefined,
          }
        }
        r++

        // หัวตารางตัว T
        const hr = ws.getRow(r)
        hr.height = 22
        const tHeads: { text: string; h: Alignment['horizontal']; color?: string; divider?: boolean }[] = [
          { text: 'วัน เดือน ปี', h: 'center' },
          { text: 'รายการ', h: 'left' },
          { text: 'หน้า', h: 'center' },
          { text: 'เดบิต', h: 'right', color: COLORS.primary },
          { text: 'วัน เดือน ปี', h: 'center', divider: true },
          { text: 'รายการ', h: 'left' },
          { text: 'หน้า', h: 'center' },
          { text: 'เครดิต', h: 'right', color: COLORS.gold },
        ]
        tHeads.forEach((h, i) => {
          const cell = hr.getCell(i + 1)
          cell.value = h.text
          styleTableHeaderCell(cell, {
            horizontal: h.h,
            color: h.color,
            top: medBorder(COLORS.navy),
            bottom: medBorder(COLORS.navy),
            left: h.divider ? medBorder(COLORS.ink) : i === 0 ? thinBorder(COLORS.borderMed) : undefined,
            right: i === 7 ? thinBorder(COLORS.borderMed) : undefined,
          })
        })
        r++

        const dataStart = r
        const drItemEnd = drs.length > 0 ? dataStart + drs.length - 1 : dataStart
        const crItemEnd = crs.length > 0 ? dataStart + crs.length - 1 : dataStart

        for (let i = 0; i < lineCount; i++) {
          const row = ws.getRow(r)
          row.height = 20
          const L = left[i]
          const R = right[i]
          const isLastData = i === lineCount - 1 && grand === null && !(drs.length > 1 || crs.length > 1)

          const fillSide = (item: TRow | undefined, colOffset: number, side: 'dr' | 'cr') => {
            if (!item) return
            if (item.carry !== undefined) {
              row.getCell(colOffset + 1).value = dateShort(lastDate)
              row.getCell(colOffset + 1).alignment = align('center')
              row.getCell(colOffset + 2).value = 'ยอดยกไป'
              row.getCell(colOffset + 2).font = font({ bold: true, italic: true, color: { argb: COLORS.inkSoft } })
              row.getCell(colOffset + 3).value = '✓'
              row.getCell(colOffset + 3).alignment = align('center')
              row.getCell(colOffset + 3).font = font({ color: { argb: COLORS.muted } })
              const carryFormula =
                side === 'cr'
                  ? `SUM(D${dataStart}:D${drItemEnd})-SUM(H${dataStart}:H${crItemEnd})`
                  : `SUM(H${dataStart}:H${crItemEnd})-SUM(D${dataStart}:D${drItemEnd})`
              setFormula(row.getCell(colOffset + 4), carryFormula, baht(item.carry))
              row.getCell(colOffset + 4).numFmt = NUM_FMT
              row.getCell(colOffset + 4).font = font({ bold: true, color: { argb: COLORS.inkSoft } })
              row.getCell(colOffset + 4).alignment = align('right')
            } else if (item.p) {
              row.getCell(colOffset + 1).value = dateShort(item.p.date)
              row.getCell(colOffset + 1).alignment = align('center')
              row.getCell(colOffset + 2).value = item.p.description
              row.getCell(colOffset + 2).alignment = align('left', 'middle', { wrapText: true })
              row.getCell(colOffset + 3).value = item.p.ref
              row.getCell(colOffset + 3).alignment = align('center')
              row.getCell(colOffset + 3).font = font({ size: 9.5, color: { argb: COLORS.primary } })
              row.getCell(colOffset + 4).value = baht(side === 'dr' ? item.p.dr : item.p.cr)
              row.getCell(colOffset + 4).numFmt = NUM_FMT
              row.getCell(colOffset + 4).alignment = align('right')
            }
          }

          fillSide(L, 0, 'dr')
          fillSide(R, 4, 'cr')

          for (let c = 1; c <= 8; c++) {
            const cell = row.getCell(c)
            if (!cell.font?.name) cell.font = font({ size: 9.5 })
            cell.border = {
              bottom: isLastData ? thinBorder(COLORS.borderMed) : thinBorder(COLORS.borderLight),
              left: c === 5 ? medBorder(COLORS.ink) : c === 1 ? thinBorder(COLORS.borderMed) : undefined,
              right: c === 8 ? thinBorder(COLORS.borderMed) : undefined,
            }
          }
          r++
        }
        const dataEnd = r - 1

        // แถวรวมตัว T พร้อมสูตร SUM และขีดเส้นคู่
        if (grand !== null || drs.length > 1 || crs.length > 1) {
          const tot = ws.getRow(r)
          tot.height = 24
          for (let c = 1; c <= 8; c++) {
            tot.getCell(c).fill = fill(COLORS.totalBg)
            tot.getCell(c).border = {
              bottom: thinBorder(COLORS.borderMed),
              left: c === 5 ? medBorder(COLORS.ink) : c === 1 ? thinBorder(COLORS.borderMed) : undefined,
              right: c === 8 ? thinBorder(COLORS.borderMed) : undefined,
            }
          }
          if (grand !== null || drs.length > 1) {
            const dTot = tot.getCell(4)
            setFormula(dTot, `SUM(D${dataStart}:D${dataEnd})`, baht(grand ?? totalDr))
            dTot.numFmt = NUM_FMT
            dTot.font = font({ bold: true, size: 10 })
            dTot.alignment = align('right')
            dTot.border = { top: thinBorder(COLORS.borderDark), bottom: doubleBorder(COLORS.borderDark) }
          }
          if (grand !== null || crs.length > 1) {
            const cTot = tot.getCell(8)
            setFormula(cTot, `SUM(H${dataStart}:H${dataEnd})`, baht(grand ?? totalCr))
            cTot.numFmt = NUM_FMT
            cTot.font = font({ bold: true, size: 10 })
            cTot.alignment = align('right')
            cTot.border = {
              top: thinBorder(COLORS.borderDark),
              bottom: doubleBorder(COLORS.borderDark),
              right: thinBorder(COLORS.borderMed),
            }
          }
          r++
        }

        // เว้น 1 บรรทัดก่อนบัญชีถัดไป
        ws.getRow(r).height = 12
        r++
      }
    }
    addCreditRow(ws, r, 8)
  }

  // =========================================================================
  // 6 & 7. บัญชีย่อยลูกหนี้ และ บัญชีย่อยเจ้าหนี้ + ตารางเทียบบัญชีคุมด้วยสูตรจริง
  // =========================================================================
  const addSubLedgerSheet = (kind: 'debtor' | 'creditor', sheetTitle: string, docTitle: string, rec: typeof ar) => {
    const isAR = kind === 'debtor'
    const controlCode = isAR ? ACC.AR : ACC.AP
    const label = isAR ? 'ลูกหนี้' : 'เจ้าหนี้'
    const sub = buildSubLedger(entries, kind)
    const sign = isAR ? 1 : -1

    const ws = wb.addWorksheet(sheetTitle)
    setupSheet(ws, {
      tabColor: TAB_COLORS[kind],
      colWidths: [14, 43, 11, 15, 15, 17],
      orientation: 'portrait',
      fitToHeight: 0,
      printTitleRows: '1:3',
      companyName: company.name,
    })
    addDocHeader(ws, 6, company.name, docTitle, `ประจำเดือน ${periodMonth} · บัญชีคุม ${controlCode} ${isAR ? 'ลูกหนี้การค้า' : 'เจ้าหนี้การค้า'}`)

    let r = 5
    const partyFinalBalCell = new Map<string, string>()

    for (const { party } of rec.parties) {
      const list = sub[party.id] ?? []

      // หัวรายตัว
      const pHead = ws.getRow(r)
      pHead.height = 23
      ws.mergeCells(`A${r}:D${r}`)
      ws.mergeCells(`E${r}:F${r}`)
      pHead.getCell(1).value = party.name
      pHead.getCell(1).font = font({ bold: true, size: 10.5, color: { argb: COLORS.navy } })
      pHead.getCell(1).alignment = align('left', 'middle', { indent: 1 })
      pHead.getCell(5).value = `รหัส ${party.id} · เงื่อนไข ${party.terms}`
      pHead.getCell(5).font = font({ size: 9.5, color: { argb: COLORS.muted } })
      pHead.getCell(5).alignment = align('right', 'middle')
      for (let c = 1; c <= 6; c++) {
        pHead.getCell(c).fill = fill(COLORS.subHeaderBg)
        pHead.getCell(c).border = {
          top: thinBorder(COLORS.borderMed),
          left: c === 1 ? thinBorder(COLORS.borderMed) : undefined,
          right: c === 6 ? thinBorder(COLORS.borderMed) : undefined,
        }
      }
      r++

      // หัวตาราง 3 ช่อง
      const hr = ws.getRow(r)
      hr.height = 22
      const heads: { text: string; h: Alignment['horizontal'] }[] = [
        { text: 'วัน เดือน ปี', h: 'center' },
        { text: 'รายการ', h: 'left' },
        { text: 'หน้าบัญชี', h: 'center' },
        { text: 'เดบิต', h: 'right' },
        { text: 'เครดิต', h: 'right' },
        { text: `คงเหลือ (${isAR ? 'Dr' : 'Cr'})`, h: 'right' },
      ]
      heads.forEach((h, i) => {
        hr.getCell(i + 1).value = h.text
        styleTableHeaderCell(hr.getCell(i + 1), {
          horizontal: h.h,
          left: i === 0 ? thinBorder(COLORS.borderMed) : undefined,
          right: i === 5 ? thinBorder(COLORS.borderMed) : undefined,
        })
      })
      r++

      if (list.length === 0) {
        const empty = ws.getRow(r)
        empty.height = 21
        ws.mergeCells(`A${r}:E${r}`)
        empty.getCell(1).value = '(ไม่มีรายการเคลื่อนไหวในงวดนี้)'
        empty.getCell(1).font = font({ italic: true, color: { argb: COLORS.muted } })
        empty.getCell(1).alignment = align('center')
        empty.getCell(6).value = 0
        empty.getCell(6).numFmt = NUM_FMT
        empty.getCell(6).alignment = align('right')
        for (let c = 1; c <= 6; c++) {
          empty.getCell(c).border = {
            bottom: thinBorder(COLORS.borderMed),
            left: c === 1 ? thinBorder(COLORS.borderMed) : undefined,
            right: c === 6 ? thinBorder(COLORS.borderMed) : undefined,
          }
        }
        partyFinalBalCell.set(party.id, `F${r}`)
        r++
      } else {
        let running = 0
        list.forEach((p, idx) => {
          running += sign * (p.dr - p.cr)
          const row = ws.getRow(r)
          row.height = p.description.length > 44 ? 30 : 21
          const isLast = idx === list.length - 1

          row.getCell(1).value = dateShort(p.date)
          row.getCell(1).alignment = align('center')
          row.getCell(2).value = p.description
          row.getCell(2).alignment = align('left', 'middle', { wrapText: true })
          row.getCell(3).value = p.ref
          row.getCell(3).alignment = align('center')
          row.getCell(3).font = font({ size: 9.5, color: { argb: COLORS.primary } })

          if (p.dr) {
            row.getCell(4).value = baht(p.dr)
            row.getCell(4).numFmt = NUM_FMT
          }
          row.getCell(4).alignment = align('right')

          if (p.cr) {
            row.getCell(5).value = baht(p.cr)
            row.getCell(5).numFmt = NUM_FMT
          }
          row.getCell(5).alignment = align('right')

          const balCell = row.getCell(6)
          const balFormula =
            idx === 0
              ? isAR
                ? `D${r}-E${r}`
                : `E${r}-D${r}`
              : isAR
                ? `F${r - 1}+D${r}-E${r}`
                : `F${r - 1}+E${r}-D${r}`
          setFormula(balCell, balFormula, baht(running))
          balCell.numFmt = NUM_FMT
          balCell.font = font({ bold: isLast })
          balCell.alignment = align('right')

          for (let c = 1; c <= 6; c++) {
            if (c !== 3 && c !== 6) row.getCell(c).font = font({ size: 9.5 })
            row.getCell(c).border = {
              bottom: isLast ? thinBorder(COLORS.borderMed) : thinBorder(COLORS.borderLight),
              left: c === 1 ? thinBorder(COLORS.borderMed) : undefined,
              right: c === 6 ? thinBorder(COLORS.borderMed) : undefined,
            }
          }
          partyFinalBalCell.set(party.id, `F${r}`)
          r++
        })
      }

      ws.getRow(r).height = 12
      r++
    }

    // ตารางเทียบบัญชีย่อยกับบัญชีคุม
    const recTitle = ws.getRow(r)
    recTitle.height = 24
    ws.mergeCells(`A${r}:F${r}`)
    recTitle.getCell(1).value = `ตารางเทียบบัญชีย่อย${label}กับบัญชีคุม (${controlCode} ${isAR ? 'ลูกหนี้การค้า' : 'เจ้าหนี้การค้า'})`
    recTitle.getCell(1).font = font({ bold: true, size: 10.5, color: { argb: COLORS.navy } })
    recTitle.getCell(1).fill = fill(COLORS.headerBg)
    recTitle.getCell(1).alignment = align('left', 'middle', { indent: 1 })
    for (let c = 1; c <= 6; c++) {
      recTitle.getCell(c).border = {
        top: medBorder(COLORS.navy),
        bottom: thinBorder(COLORS.borderMed),
        left: c === 1 ? thinBorder(COLORS.borderMed) : undefined,
        right: c === 6 ? thinBorder(COLORS.borderMed) : undefined,
      }
    }
    r++

    const recStart = r
    for (const { party, balance } of rec.parties) {
      const row = ws.getRow(r)
      row.height = 20
      row.getCell(1).value = party.id
      row.getCell(1).alignment = align('center')
      row.getCell(1).font = font({ size: 9.5, color: { argb: COLORS.muted } })
      ws.mergeCells(`B${r}:E${r}`)
      row.getCell(2).value = party.name
      row.getCell(2).font = font({ size: 10 })
      const balRef = partyFinalBalCell.get(party.id)
      if (balRef) {
        setFormula(row.getCell(6), balRef, baht(balance))
      } else {
        row.getCell(6).value = baht(balance)
      }
      row.getCell(6).numFmt = NUM_FMT
      row.getCell(6).font = font({ size: 10 })
      row.getCell(6).alignment = align('right')
      for (let c = 1; c <= 6; c++) {
        row.getCell(c).border = {
          bottom: thinBorder(COLORS.borderLight),
          left: c === 1 ? thinBorder(COLORS.borderMed) : undefined,
          right: c === 6 ? thinBorder(COLORS.borderMed) : undefined,
        }
      }
      r++
    }
    const recEnd = r - 1

    // รวมบัญชีย่อย
    const subTotRowIdx = r
    const subTotRow = ws.getRow(subTotRowIdx)
    subTotRow.height = 24
    ws.mergeCells(`A${subTotRowIdx}:E${subTotRowIdx}`)
    subTotRow.getCell(1).value = `รวมบัญชีย่อย${label}`
    subTotRow.getCell(1).font = font({ bold: true })
    subTotRow.getCell(1).alignment = align('left', 'middle', { indent: 1 })
    const subTotCell = subTotRow.getCell(6)
    if (rec.parties.length > 0) {
      setFormula(subTotCell, `SUM(F${recStart}:F${recEnd})`, baht(rec.subTotal))
    } else {
      subTotCell.value = 0
    }
    subTotCell.numFmt = NUM_FMT
    subTotCell.font = font({ bold: true })
    subTotCell.alignment = align('right')
    for (let c = 1; c <= 6; c++) {
      subTotRow.getCell(c).fill = fill(COLORS.totalBg)
      subTotRow.getCell(c).border = {
        top: thinBorder(COLORS.borderDark),
        bottom: doubleBorder(COLORS.borderDark),
        left: c === 1 ? thinBorder(COLORS.borderMed) : undefined,
        right: c === 6 ? thinBorder(COLORS.borderMed) : undefined,
      }
    }
    r++

    // บัญชีคุม (เชื่อมสูตร SUMIF ดึงจากชีต 'งบทดลอง' โดยตรง)
    const ctrlRowIdx = r
    const ctrlRow = ws.getRow(ctrlRowIdx)
    ctrlRow.height = 22
    ws.mergeCells(`A${ctrlRowIdx}:E${ctrlRowIdx}`)
    ctrlRow.getCell(1).value = `ยอดคงเหลือบัญชีคุม ${controlCode} (${isAR ? 'ลูกหนี้การค้า' : 'เจ้าหนี้การค้า'}) จากงบทดลอง`
    ctrlRow.getCell(1).font = font({ color: { argb: COLORS.inkSoft } })
    ctrlRow.getCell(1).alignment = align('left', 'middle', { indent: 1 })
    const ctrlCell = ctrlRow.getCell(6)
    if (tb.rows.length > 0) {
      const drSum = `SUMIF('งบทดลอง'!$A$${tbStartRow}:$A$${tbEndRow},"${controlCode}",'งบทดลอง'!$C$${tbStartRow}:$C$${tbEndRow})`
      const crSum = `SUMIF('งบทดลอง'!$A$${tbStartRow}:$A$${tbEndRow},"${controlCode}",'งบทดลอง'!$D$${tbStartRow}:$D$${tbEndRow})`
      setFormula(ctrlCell, isAR ? `${drSum}-${crSum}` : `${crSum}-${drSum}`, baht(rec.control))
    } else {
      ctrlCell.value = baht(rec.control)
    }
    ctrlCell.numFmt = NUM_FMT
    ctrlCell.font = font({ bold: true, color: { argb: COLORS.inkSoft } })
    ctrlCell.alignment = align('right')
    for (let c = 1; c <= 6; c++) {
      ctrlRow.getCell(c).border = {
        bottom: thinBorder(COLORS.borderLight),
        left: c === 1 ? thinBorder(COLORS.borderMed) : undefined,
        right: c === 6 ? thinBorder(COLORS.borderMed) : undefined,
      }
    }
    r++

    // แถวสถานะตรงกัน/ไม่ตรงกัน (สูตร IF จริง)
    const statRowIdx = r
    const statRow = ws.getRow(statRowIdx)
    statRow.height = 24
    ws.mergeCells(`A${statRowIdx}:D${statRowIdx}`)
    statRow.getCell(1).value = 'ผลการตรวจสอบความถูกต้อง'
    statRow.getCell(1).font = font({ bold: true, color: { argb: rec.ok ? COLORS.okText : COLORS.warnText } })
    statRow.getCell(1).alignment = align('left', 'middle', { indent: 1 })

    const statLabel = statRow.getCell(5)
    setFormula(
      statLabel,
      `IF(ROUND(F${subTotRowIdx}-F${ctrlRowIdx},2)=0,"✓ ตรงกัน","⚠ ไม่ตรงกัน")`,
      rec.ok ? '✓ ตรงกัน' : '⚠ ไม่ตรงกัน',
    )
    statLabel.font = font({ bold: true, color: { argb: rec.ok ? COLORS.okText : COLORS.warnText } })
    statLabel.alignment = align('center')

    const statDiff = statRow.getCell(6)
    setFormula(statDiff, `ABS(F${subTotRowIdx}-F${ctrlRowIdx})`, baht(Math.abs(rec.diff)))
    statDiff.numFmt = '"ผลต่าง "#,##0.00'
    statDiff.font = font({ bold: true, color: { argb: rec.ok ? COLORS.okText : COLORS.warnText } })
    statDiff.alignment = align('right')

    for (let c = 1; c <= 6; c++) {
      statRow.getCell(c).fill = fill(rec.ok ? COLORS.okBg : COLORS.warnBg)
      statRow.getCell(c).border = {
        bottom: thinBorder(COLORS.borderMed),
        left: c === 1 ? thinBorder(COLORS.borderMed) : undefined,
        right: c === 6 ? thinBorder(COLORS.borderMed) : undefined,
      }
    }
    r += 2
    addCreditRow(ws, r, 6)
    return { subTotRowIdx, statRowIdx }
  }

  const arRefs = addSubLedgerSheet('debtor', 'บัญชีย่อยลูกหนี้', 'บัญชีแยกประเภทย่อยลูกหนี้', ar)
  const apRefs = addSubLedgerSheet('creditor', 'บัญชีย่อยเจ้าหนี้', 'บัญชีแยกประเภทย่อยเจ้าหนี้', ap)

  // ผูกสูตรตรวจสอบบัญชีคุมบนชีต 'งบทดลอง' ให้ดึงผลสดจากชีตบัญชีย่อยทั้งสองเล่ม
  if (tbWsRef && tbArCheckRow > 0 && tbApCheckRow > 0) {
    setFormula(tbWsRef.getCell(tbArCheckRow, 3), `'บัญชีย่อยลูกหนี้'!E${arRefs.statRowIdx}`, ar.ok ? '✓ ตรงกัน' : '⚠ ไม่ตรงกัน')
    setFormula(tbWsRef.getCell(tbArCheckRow, 4), `'บัญชีย่อยลูกหนี้'!F${arRefs.subTotRowIdx}`, baht(ar.subTotal))
    setFormula(tbWsRef.getCell(tbApCheckRow, 3), `'บัญชีย่อยเจ้าหนี้'!E${apRefs.statRowIdx}`, ap.ok ? '✓ ตรงกัน' : '⚠ ไม่ตรงกัน')
    setFormula(tbWsRef.getCell(tbApCheckRow, 4), `'บัญชีย่อยเจ้าหนี้'!F${apRefs.subTotRowIdx}`, baht(ap.subTotal))
  }

  // =========================================================================
  // 8. ผังบัญชี (Chart of Accounts — เอกสารอ้างอิงหมวด 1–5)
  // =========================================================================
  {
    const ws = wb.addWorksheet('ผังบัญชี')
    setupSheet(ws, {
      tabColor: TAB_COLORS.chart,
      colWidths: [14, 34, 20, 14, 28],
      orientation: 'portrait',
      fitToHeight: 1,
      freezeRow: 5,
      printTitleRows: '1:5',
      companyName: company.name,
    })
    addDocHeader(ws, 5, company.name, 'ผังบัญชี (Chart of Accounts)', `หมวด 1–5 · ระบบบัญชีสินค้าแบบสิ้นงวด (Periodic Inventory)`)

    const hr = ws.getRow(5)
    hr.height = 24
    const heads: { text: string; h: Alignment['horizontal'] }[] = [
      { text: 'เลขที่บัญชี', h: 'center' },
      { text: 'ชื่อบัญชี', h: 'left' },
      { text: 'หมวดบัญชี', h: 'center' },
      { text: 'ยอดปกติ', h: 'center' },
      { text: 'หมายเหตุ', h: 'left' },
    ]
    heads.forEach((h, i) => {
      hr.getCell(i + 1).value = h.text
      styleTableHeaderCell(hr.getCell(i + 1), { horizontal: h.h })
    })

    const sortedAccounts = [...accounts].sort((a, b) => a.code.localeCompare(b.code))
    const typeOrder: Account['type'][] = ['asset', 'liability', 'equity', 'revenue', 'expense']
    let r = 6
    let idx = 0
    for (const t of typeOrder) {
      const group = sortedAccounts.filter((a) => a.type === t)
      for (const acc of group) {
        const row = ws.getRow(r)
        row.height = 20
        const rowBg = idx % 2 === 1 ? fill(COLORS.zebraBg) : undefined

        row.getCell(1).value = acc.code
        row.getCell(1).alignment = align('center')
        row.getCell(1).font = font({ bold: true, color: { argb: COLORS.inkSoft } })

        row.getCell(2).value = acc.name
        row.getCell(2).alignment = align('left')
        row.getCell(2).font = font()

        row.getCell(3).value = ACCOUNT_TYPE_LABEL[acc.type]
        row.getCell(3).alignment = align('center')
        row.getCell(3).font = font({ size: 9.5, color: { argb: COLORS.muted } })

        row.getCell(4).value = acc.normal === 'dr' ? 'เดบิต (Dr)' : 'เครดิต (Cr)'
        row.getCell(4).alignment = align('center')
        row.getCell(4).font = font({
          size: 9.5,
          bold: true,
          color: { argb: acc.normal === 'dr' ? COLORS.primary : COLORS.gold },
        })

        row.getCell(5).value = acc.note ?? ''
        row.getCell(5).alignment = align('left')
        row.getCell(5).font = font({ size: 9.5, color: { argb: COLORS.muted } })

        for (let c = 1; c <= 5; c++) {
          if (rowBg) row.getCell(c).fill = rowBg
          row.getCell(c).border = { bottom: thinBorder(COLORS.borderLight) }
        }
        r++
        idx++
      }
    }
    r++
    addCreditRow(ws, r, 5)
  }

  // ยืนยันลำดับแท็บชัดเจน: งบทดลอง, สมุด 5 เล่ม, แยกประเภททั่วไป, บัญชีย่อย 2 เล่ม, ผังบัญชี
  // (BOOK_ORDER ถูกใช้งานครบทั้ง 5 เล่มด้านบน)
  void BOOK_ORDER

  const out = await wb.xlsx.writeBuffer()
  if (out instanceof ArrayBuffer) return out
  const bytes = new Uint8Array(out)
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
}
