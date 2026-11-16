import { emptyForm, formToEntry, type EntryForm } from './builders'
import type { Entry } from './types'

/**
 * รายการค้าตัวอย่าง 20 รายการ (DESIGN.md หมวด 9) — ข้อมูลสมมติทั้งหมด
 * หมายเหตุ: ชุดรายการนี้ AI เป็นผู้เสนอ ต้องเปิดเผยในแบบบันทึกการใช้ AI
 */

type Partial2 = Partial<EntryForm> & Pick<EntryForm, 'book' | 'date'>

const make = (no: number, p: Partial2): Entry => {
  const f = { ...emptyForm(p.book, p.date), ...p }
  return { ...formToEntry(f), id: `sample-${String(no).padStart(2, '0')}`, createdAt: no }
}

const gl = (account: string, dr: string, cr: string, partyId = '') => ({ account, dr, cr, partyId })

export const SAMPLE_ENTRIES: Entry[] = [
  make(1, { book: 'receipt', date: '2026-11-01', docNo: 'RV-001', memo: 'เจ้าของนำเงินสดมาลงทุน', cash: '150000', others: [{ account: '301', amount: '150000' }] }),
  make(2, { book: 'payment', date: '2026-11-02', docNo: 'PV-001', memo: 'จ่ายค่าเช่าร้านเดือนพฤศจิกายน', cash: '8000', others: [{ account: '511', amount: '8000' }] }),
  make(3, { book: 'general', date: '2026-11-03', docNo: 'JV-001', memo: 'ซื้อชั้นวางสินค้าเป็นเงินเชื่อจาก หจก.เฟอร์นิเจอร์สมมติ', lines: [gl('111', '12000', ''), gl('202', '', '12000')] }),
  make(4, { book: 'purchase', date: '2026-11-04', docNo: 'INV-P001', partyId: 'จน-01', terms: '2/10, n/30', amount: '30000', memo: 'ซื้อสินค้าเชื่อ' }),
  make(5, { book: 'payment', date: '2026-11-05', docNo: 'PV-002', memo: 'ซื้อสินค้าเป็นเงินสด', purchase: '6000', cash: '6000' }),
  make(6, { book: 'purchase', date: '2026-11-06', docNo: 'INV-P002', partyId: 'จน-02', terms: '2/10, n/30', amount: '18000', memo: 'ซื้อสินค้าเชื่อ' }),
  make(7, { book: 'general', date: '2026-11-07', docNo: 'DN-001', memo: 'ส่งคืนสินค้าชำรุดให้ บจ.สมมติเปเปอร์', lines: [gl('201', '2000', '', 'จน-01'), gl('502', '', '2000')] }),
  make(8, { book: 'sales', date: '2026-11-08', docNo: 'INV-S001', partyId: 'ลน-01', terms: '2/10, n/30', amount: '25000', memo: 'ขายสินค้าเชื่อ' }),
  make(9, { book: 'receipt', date: '2026-11-09', docNo: 'RV-002', memo: 'ขายสินค้าเป็นเงินสด', cash: '9500', sales: '9500' }),
  make(10, { book: 'sales', date: '2026-11-10', docNo: 'INV-S002', partyId: 'ลน-02', terms: '1/10, n/30', amount: '12000', memo: 'ขายสินค้าเชื่อ' }),
  make(11, { book: 'general', date: '2026-11-11', docNo: 'CN-001', memo: 'รับคืนสินค้าจากร้านถ่ายเอกสารตัวอย่าง', lines: [gl('402', '1000', ''), gl('102', '', '1000', 'ลน-02')] }),
  make(12, { book: 'payment', date: '2026-11-13', docNo: 'PV-003', memo: 'จ่ายชำระหนี้ บจ.สมมติเปเปอร์ ได้ส่วนลด 2%', partyId: 'จน-01', ap: '28000', discount: '560', cash: '27440' }),
  make(13, { book: 'receipt', date: '2026-11-17', docNo: 'RV-003', memo: 'รับชำระหนี้จากโรงเรียนสมมติวิทยา ให้ส่วนลด 2%', partyId: 'ลน-01', cash: '24500', discount: '500', ar: '25000' }),
  make(14, { book: 'purchase', date: '2026-11-20', docNo: 'INV-P003', partyId: 'จน-01', terms: '2/10, n/30', amount: '10000', memo: 'ซื้อสินค้าเชื่อ' }),
  make(15, { book: 'sales', date: '2026-11-22', docNo: 'INV-S003', partyId: 'ลน-01', terms: '2/10, n/30', amount: '15000', memo: 'ขายสินค้าเชื่อ' }),
  make(16, { book: 'payment', date: '2026-11-25', docNo: 'PV-004', memo: 'ซื้อวัสดุสำนักงานเป็นเงินสด', cash: '1200', others: [{ account: '103', amount: '1200' }] }),
  make(17, { book: 'general', date: '2026-11-27', docNo: 'JV-002', memo: 'เจ้าของนำสินค้าไปใช้ส่วนตัว ราคาทุน', lines: [gl('302', '800', ''), gl('501', '', '800')] }),
  make(18, { book: 'receipt', date: '2026-11-28', docNo: 'RV-004', memo: 'รับชำระหนี้จากร้านถ่ายเอกสารตัวอย่าง (พ้นระยะส่วนลด)', partyId: 'ลน-02', cash: '11000', ar: '11000' }),
  make(19, { book: 'payment', date: '2026-11-30', docNo: 'PV-005', memo: 'จ่ายเงินเดือนพนักงาน', cash: '9000', others: [{ account: '512', amount: '9000' }] }),
  make(20, { book: 'payment', date: '2026-11-30', docNo: 'PV-006', memo: 'จ่ายค่าไฟฟ้า', cash: '1500', others: [{ account: '513', amount: '1500' }] }),
]
