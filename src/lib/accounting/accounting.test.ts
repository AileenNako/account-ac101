import { describe, expect, it } from 'vitest'
import { entryToForm, formToEntry } from './builders'
import { ACC, DEFAULT_ACCOUNTS, DEFAULT_COMPANY, DEFAULT_PARTIES } from './chart'
import { balanceOf, buildGeneralLedger, buildSubLedger, traceEntry } from './posting'
import { SAMPLE_ENTRIES } from './sample'
import { buildTrialBalance, collectWarnings, reconcile } from './trialBalance'
import { validateEntry } from './validate'
import type { Entry } from './types'

const B = (baht: number) => Math.round(baht * 100)
const gl = buildGeneralLedger(SAMPLE_ENTRIES, DEFAULT_ACCOUNTS)
const ctx = {
  accounts: DEFAULT_ACCOUNTS,
  parties: DEFAULT_PARTIES,
  periodStart: DEFAULT_COMPANY.periodStart,
  periodEnd: DEFAULT_COMPANY.periodEnd,
  testMode: false,
}

describe('รายการค้าตัวอย่าง (หมวด 9)', () => {
  it('มี 20 รายการ ครบทั้ง 5 เล่ม', () => {
    const count = (b: Entry['book']) => SAMPLE_ENTRIES.filter((e) => e.book === b).length
    expect(SAMPLE_ENTRIES).toHaveLength(20)
    expect([count('purchase'), count('sales'), count('receipt'), count('payment'), count('general')]).toEqual([3, 3, 4, 6, 4])
  })

  it('ทุกรายการผ่านการตรวจสอบ', () => {
    for (const e of SAMPLE_ENTRIES) expect(validateEntry(e, ctx).errors, e.id).toEqual([])
  })
})

describe('งบทดลอง (หมวด 9.5)', () => {
  const tb = buildTrialBalance(gl, DEFAULT_ACCOUNTS)
  it('สมดุลที่ 254,060.00', () => {
    expect(tb.totalDr).toBe(B(254060))
    expect(tb.totalCr).toBe(B(254060))
    expect(tb.balanced).toBe(true)
  })
  it('ยอดคงเหลือรายบัญชีตรงตามที่คาดหวัง', () => {
    const expected: Record<string, number> = {
      '101': 141860, '102': 15000, '103': 1200, '111': 12000,
      '201': -28000, '202': -12000, '301': -150000, '302': 800,
      '401': -61500, '402': 1000, '403': 500, '501': 63200,
      '502': -2000, '503': -560, '511': 8000, '512': 9000, '513': 1500,
    }
    for (const [code, baht] of Object.entries(expected)) expect(balanceOf(gl[code]), code).toBe(B(baht))
    expect(tb.rows.some((r) => r.wrongSide)).toBe(false)
  })
})

describe('การผ่านรายการ (หมวด 5)', () => {
  it('ช่องเฉพาะของสมุดรับเงินผ่านเป็นยอดรวมสิ้นเดือน', () => {
    const cashTotals = gl[ACC.CASH].filter((p) => p.kind === 'total')
    expect(cashTotals).toHaveLength(2)
    expect(cashTotals.find((p) => p.book === 'receipt')).toMatchObject({ dr: B(195000), date: '2026-11-30', ref: 'ร.1' })
    expect(cashTotals.find((p) => p.book === 'payment')).toMatchObject({ cr: B(53140), ref: 'จ.1' })
  })
  it('ช่องบัญชีอื่น ๆ ผ่านรายตัว', () => {
    expect(gl['301']).toHaveLength(1)
    expect(gl['301'][0]).toMatchObject({ kind: 'line', cr: B(150000), description: 'เงินสด', date: '2026-11-01' })
  })
  it('บัญชีย่อยตรงกับบัญชีคุม (หมวด 9.4)', () => {
    const ar = reconcile(gl, SAMPLE_ENTRIES, DEFAULT_PARTIES, 'debtor')
    const ap = reconcile(gl, SAMPLE_ENTRIES, DEFAULT_PARTIES, 'creditor')
    expect(ar).toMatchObject({ control: B(15000), subTotal: B(15000), ok: true })
    expect(ap).toMatchObject({ control: B(28000), subTotal: B(28000), ok: true })
    const sub = buildSubLedger(SAMPLE_ENTRIES, 'creditor')
    expect(-balanceOf(sub['จน-01'])).toBe(B(10000))
    expect(-balanceOf(sub['จน-02'])).toBe(B(18000))
  })
})

describe('การตรวจสอบก่อนบันทึก (หมวด 6.3)', () => {
  const unbalanced: Omit<Entry, 'id' | 'createdAt'> = {
    book: 'general', date: '2026-11-15', docNo: 'T-01', memo: 'ทดสอบ',
    lines: [
      { account: '511', dr: B(1000), cr: 0, column: 'general' },
      { account: '202', dr: 0, cr: B(900), column: 'general' },
    ],
  }
  it('V-01 ไม่ให้บันทึกรายการไม่สมดุล', () => {
    const r = validateEntry(unbalanced, ctx)
    expect(r.ok).toBe(false)
    expect(r.errors[0]).toMatchObject({ code: 'V-01', message: expect.stringContaining('100.00') })
  })
  it('โหมดทดสอบยอมให้บันทึก และงบทดลองแจ้งผลต่าง', () => {
    const r = validateEntry(unbalanced, { ...ctx, testMode: true })
    expect(r.ok).toBe(true)
    expect(r.warnings[0].code).toBe('V-01')
    const entries = [...SAMPLE_ENTRIES, { ...unbalanced, id: 't', createdAt: 99, isTest: true }]
    const tb = buildTrialBalance(buildGeneralLedger(entries, DEFAULT_ACCOUNTS), DEFAULT_ACCOUNTS)
    expect(tb.balanced).toBe(false)
    expect(tb.diff).toBe(B(100))
  })
  it('V-04 ต้องระบุชื่อลูกหนี้', () => {
    const r = validateEntry({ ...unbalanced, lines: [
      { account: '402', dr: B(100), cr: 0, column: 'general' },
      { account: '102', dr: 0, cr: B(100), column: 'general' },
    ] }, ctx)
    expect(r.errors.map((e) => e.code)).toContain('V-04')
  })
  it('V-05 ห้ามใช้เงินสดในสมุดทั่วไป', () => {
    const r = validateEntry({ ...unbalanced, lines: [
      { account: '511', dr: B(100), cr: 0, column: 'general' },
      { account: '101', dr: 0, cr: B(100), column: 'general' },
    ] }, ctx)
    expect(r.errors.map((e) => e.code)).toContain('V-05')
  })
  it('V-02 และ V-03 ตรวจวันที่นอกงวดและจำนวนเงินติดลบ', () => {
    const r = validateEntry({
      book: 'purchase', date: '2026-12-01', docNo: 'P-9', memo: '',
      lines: [
        { account: ACC.PURCHASE, dr: -100, cr: 0, column: 'purchase' },
        { account: ACC.AP, dr: 0, cr: -100, column: 'ap', partyId: 'จน-01' },
      ],
    }, ctx)
    expect(r.errors.map((e) => e.code)).toEqual(expect.arrayContaining(['V-02', 'V-03']))
  })
})

describe('เครื่องมือประกอบ (Form, Trace, Warnings)', () => {
  it('แปลง Entry <-> Form ครบทั้ง 20 รายการโดยข้อมูลไม่เพี้ยน', () => {
    for (const e of SAMPLE_ENTRIES) {
      const rebuilt = formToEntry(entryToForm(e))
      expect(rebuilt.lines, e.id).toEqual(e.lines)
    }
  })

  it('traceEntry แยกรายตัว vs ยอดรวมสิ้นเดือนถูกต้อง', () => {
    const e13 = SAMPLE_ENTRIES[12] // รายการรับชำระหนี้จาก ลน-01 (สมุดรับเงิน)
    const steps = traceEntry(e13, DEFAULT_ACCOUNTS, DEFAULT_PARTIES)
    expect(steps).toHaveLength(3)
    expect(steps.every((s) => s.mode === 'total')).toBe(true)
    expect(steps.find((s) => s.account === ACC.AR)?.party?.id).toBe('ลน-01')

    const e1 = SAMPLE_ENTRIES[0] // ลงทุนเงินสด (ช่องบัญชีอื่น ๆ)
    const s1 = traceEntry(e1, DEFAULT_ACCOUNTS, DEFAULT_PARTIES)
    expect(s1.find((s) => s.account === ACC.CASH)?.mode).toBe('total')
    expect(s1.find((s) => s.account === '301')?.mode).toBe('individual')
  })

  it('collectWarnings แจ้ง OK เมื่อสมดุล และ W-01..W-04 เมื่อผิดปกติ', () => {
    const tb = buildTrialBalance(gl, DEFAULT_ACCOUNTS)
    const ar = reconcile(gl, SAMPLE_ENTRIES, DEFAULT_PARTIES, 'debtor')
    const ap = reconcile(gl, SAMPLE_ENTRIES, DEFAULT_PARTIES, 'creditor')
    expect(collectWarnings(tb, ar, ap)[0].code).toBe('OK')

    // รายการที่ทำให้งบไม่สมดุล (W-01) และบัญชีคุมไม่ตรงบัญชีย่อย (W-02)
    const broken: Entry = {
      id: 'bad', createdAt: 999, book: 'general', date: '2026-11-30', docNo: 'X', memo: 'bad',
      lines: [
        { account: ACC.AR, dr: B(100), cr: 0, column: 'general' }, // ไม่มี partyId
        { account: ACC.SALES, dr: 0, cr: B(50), column: 'general' },
      ],
    }
    const entries2 = [...SAMPLE_ENTRIES, broken]
    const gl2 = buildGeneralLedger(entries2, DEFAULT_ACCOUNTS)
    const w = collectWarnings(
      buildTrialBalance(gl2, DEFAULT_ACCOUNTS),
      reconcile(gl2, entries2, DEFAULT_PARTIES, 'debtor'),
      reconcile(gl2, entries2, DEFAULT_PARTIES, 'creditor'),
    )
    expect(w.map((x) => x.code)).toEqual(expect.arrayContaining(['W-01', 'W-02']))
  })
})
