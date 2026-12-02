import ExcelJS from 'exceljs'
import { describe, expect, it } from 'vitest'
import { DEFAULT_ACCOUNTS, DEFAULT_COMPANY, DEFAULT_PARTIES, SAMPLE_ENTRIES } from '@/lib/accounting'
import { buildExcelBuffer } from './excelExport'

describe('ส่งออก Excel (.xlsx) รูปแบบเอกสารบัญชีไทย', () => {
  it('สร้างครบ 10 ชีต พร้อมสูตรคำนวณจริง ขีดเส้นคู่บัญชี และตั้งค่ากระดาษ A4', async () => {
    const buf = await buildExcelBuffer({
      company: DEFAULT_COMPANY,
      accounts: DEFAULT_ACCOUNTS,
      parties: DEFAULT_PARTIES,
      entries: SAMPLE_ENTRIES,
    })
    expect(buf.byteLength).toBeGreaterThan(10_000)

    const wb = new ExcelJS.Workbook()
    await wb.xlsx.load(buf)

    expect(wb.worksheets.map((w) => w.name)).toEqual([
      'งบทดลอง',
      'สมุดซื้อ',
      'สมุดขาย',
      'สมุดรับเงิน',
      'สมุดจ่ายเงิน',
      'สมุดทั่วไป',
      'แยกประเภททั่วไป',
      'บัญชีย่อยลูกหนี้',
      'บัญชีย่อยเจ้าหนี้',
      'ผังบัญชี',
    ])

    // ตรวจชีตงบทดลอง: หัวเอกสารผสานกึ่งกลาง สูตร SUM ยอด 254,060.00 และเส้นคู่ล่าง
    const tb = wb.getWorksheet('งบทดลอง')!
    expect(tb.getCell('A1').value).toBe('ร้านไอลีนเครื่องเขียน')
    expect(tb.getCell('A2').value).toBe('งบทดลอง')
    expect(tb.getCell('C23').value).toEqual({ formula: 'SUM(C6:C22)', result: 254060 })
    expect(tb.getCell('D23').value).toEqual({ formula: 'SUM(D6:D22)', result: 254060 })
    expect(tb.getCell('C23').border?.bottom?.style).toBe('double')
    expect(tb.getCell('D23').border?.bottom?.style).toBe('double')
    expect(tb.pageSetup.paperSize).toBe(9) // A4
    expect(tb.pageSetup.orientation).toBe('portrait')

    // ตรวจสมุดรับเงินเป็นแนวนอน A4 และมีสูตรรวมหลายคอลัมน์
    const receipt = wb.getWorksheet('สมุดรับเงิน')!
    expect(receipt.pageSetup.orientation).toBe('landscape')
    expect(receipt.getCell('E5').value).toBe('เดบิต')
    expect(receipt.getCell('G5').value).toBe('เครดิต')
    expect(receipt.getCell('E11').value).toEqual({ formula: 'SUM(E7:E10)', result: 195000 })
    expect(receipt.getCell('F11').value).toEqual({ formula: 'SUM(F7:F10)', result: 500 })
    expect(receipt.getCell('G11').value).toEqual({ formula: 'SUM(G7:G10)', result: 36000 })
    expect(receipt.getCell('H11').value).toEqual({ formula: 'SUM(H7:H10)', result: 9500 })
    expect(receipt.getCell('K11').value).toEqual({ formula: 'SUM(K7:K10)', result: 150000 })

    // ตรวจแยกประเภทแบบตัว T (8 คอลัมน์ + เส้นกึ่งกลาง)
    const gl = wb.getWorksheet('แยกประเภททั่วไป')!
    expect(gl.pageSetup.orientation).toBe('landscape')
    expect(gl.getCell('A5').value).toBe('เงินสด')
    expect(gl.getCell('E6').border?.left?.style).toBe('medium')

    // ตรวจบัญชีย่อยมีสูตรเชื่อมบัญชีคุมจากงบทดลอง
    const ar = wb.getWorksheet('บัญชีย่อยลูกหนี้')!
    const hasSumIf = ar.getSheetValues().some((row) =>
      Array.isArray(row) &&
      row.some((v) => typeof v === 'object' && v !== null && 'formula' in v && String((v as { formula: string }).formula).includes("SUMIF('งบทดลอง'")),
    )
    expect(hasSumIf).toBe(true)
  })

  it('รองรับกรณีข้อมูลว่างโดยไม่เกิดสูตรผิดพลาด', async () => {
    const buf = await buildExcelBuffer({
      company: DEFAULT_COMPANY,
      accounts: DEFAULT_ACCOUNTS,
      parties: DEFAULT_PARTIES,
      entries: [],
    })
    const wb = new ExcelJS.Workbook()
    await wb.xlsx.load(buf)
    expect(wb.worksheets).toHaveLength(10)
    expect(wb.getWorksheet('งบทดลอง')!.getCell('A6').value).toContain('ยังไม่มียอดคงเหลือ')
  })

  it('แสดงแถวผลต่าง W-01 สีแดงเมื่อโหมดทดสอบมีรายการไม่สมดุล', async () => {
    const buf = await buildExcelBuffer({
      company: DEFAULT_COMPANY,
      accounts: DEFAULT_ACCOUNTS,
      parties: DEFAULT_PARTIES,
      entries: [
        ...SAMPLE_ENTRIES,
        {
          id: 'test-unbal',
          book: 'general',
          date: '2026-11-30',
          docNo: 'TEST-01',
          memo: 'ทดสอบไม่สมดุล',
          isTest: true,
          createdAt: 999,
          lines: [
            { account: '513', dr: 100000, cr: 0, column: 'general' },
            { account: '202', dr: 0, cr: 90000, column: 'general' },
          ],
        },
      ],
    })
    const wb = new ExcelJS.Workbook()
    await wb.xlsx.load(buf)
    const tb = wb.getWorksheet('งบทดลอง')!
    expect(tb.getCell('B24').value).toContain('ผลต่าง')
    expect(tb.getCell('C24').value).toEqual({ formula: 'ABS(C23-D23)', result: 100 })
  })
})
