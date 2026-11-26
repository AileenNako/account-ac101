import type { Account, Book, Company, Party } from './types'

/** เลขที่บัญชีที่ระบบใช้เป็นช่องเฉพาะของสมุดรายวัน */
export const ACC = {
  CASH: '101',
  AR: '102',
  AP: '201',
  SALES: '401',
  DISC_ALLOWED: '403',
  PURCHASE: '501',
  DISC_RECEIVED: '503',
} as const

export const SYSTEM_ACCOUNTS: string[] = Object.values(ACC)

export const DEFAULT_COMPANY: Company = {
  name: 'ร้านไอลีนเครื่องเขียน',
  owner: 'นางสาวไอลีน ใจดี',
  periodStart: '2026-11-01',
  periodEnd: '2026-11-30',
}

export const DEFAULT_ACCOUNTS: Account[] = [
  { code: '101', name: 'เงินสด', type: 'asset', normal: 'dr' },
  { code: '102', name: 'ลูกหนี้การค้า', type: 'asset', normal: 'dr', note: 'บัญชีคุมลูกหนี้' },
  { code: '103', name: 'วัสดุสำนักงาน', type: 'asset', normal: 'dr' },
  { code: '111', name: 'อุปกรณ์ร้านค้า', type: 'asset', normal: 'dr' },
  { code: '201', name: 'เจ้าหนี้การค้า', type: 'liability', normal: 'cr', note: 'บัญชีคุมเจ้าหนี้' },
  { code: '202', name: 'เจ้าหนี้อื่น', type: 'liability', normal: 'cr', note: 'หนี้ที่ไม่ได้เกิดจากการซื้อสินค้า' },
  { code: '301', name: 'ทุน – นางสาวไอลีน ใจดี', type: 'equity', normal: 'cr' },
  { code: '302', name: 'ถอนใช้ส่วนตัว', type: 'equity', normal: 'dr' },
  { code: '401', name: 'ขาย', type: 'revenue', normal: 'cr' },
  { code: '402', name: 'รับคืนสินค้า', type: 'revenue', normal: 'dr', note: 'บัญชีปรับลดขาย' },
  { code: '403', name: 'ส่วนลดจ่าย', type: 'revenue', normal: 'dr', note: 'บัญชีปรับลดขาย' },
  { code: '501', name: 'ซื้อ', type: 'expense', normal: 'dr' },
  { code: '502', name: 'ส่งคืนสินค้า', type: 'expense', normal: 'cr', note: 'บัญชีปรับลดซื้อ' },
  { code: '503', name: 'ส่วนลดรับ', type: 'expense', normal: 'cr', note: 'บัญชีปรับลดซื้อ' },
  { code: '511', name: 'ค่าเช่า', type: 'expense', normal: 'dr' },
  { code: '512', name: 'เงินเดือน', type: 'expense', normal: 'dr' },
  { code: '513', name: 'ค่าไฟฟ้า', type: 'expense', normal: 'dr' },
]

export const DEFAULT_PARTIES: Party[] = [
  { id: 'ลน-01', kind: 'debtor', name: 'โรงเรียนสมมติวิทยา', terms: '2/10, n/30' },
  { id: 'ลน-02', kind: 'debtor', name: 'ร้านถ่ายเอกสารตัวอย่าง', terms: '1/10, n/30' },
  { id: 'จน-01', kind: 'creditor', name: 'บริษัท สมมติเปเปอร์ จำกัด', terms: '2/10, n/30' },
  { id: 'จน-02', kind: 'creditor', name: 'ห้างหุ้นส่วนจำกัด ตัวอย่างเครื่องเขียน', terms: '2/10, n/30' },
]

export const ACCOUNT_TYPE_LABEL: Record<Account['type'], string> = {
  asset: 'สินทรัพย์',
  liability: 'หนี้สิน',
  equity: 'ส่วนของเจ้าของ',
  revenue: 'รายได้',
  expense: 'ค่าใช้จ่าย',
}

export interface BookMeta {
  name: string
  short: string
  abbr: string
  color: string
  description: string
}

export const BOOK_ORDER: Book[] = ['purchase', 'sales', 'receipt', 'payment', 'general']

export const BOOKS: Record<Book, BookMeta> = {
  purchase: {
    name: 'สมุดรายวันซื้อ',
    short: 'ซื้อ',
    abbr: 'ซ',
    color: '#5468B8',
    description: 'บันทึกการซื้อสินค้าเพื่อขายเป็นเงินเชื่อเท่านั้น',
  },
  sales: {
    name: 'สมุดรายวันขาย',
    short: 'ขาย',
    abbr: 'ข',
    color: '#1F8A7B',
    description: 'บันทึกการขายสินค้าเป็นเงินเชื่อเท่านั้น',
  },
  receipt: {
    name: 'สมุดรายวันรับเงิน',
    short: 'รับเงิน',
    abbr: 'ร',
    color: '#228757',
    description: 'บันทึกทุกรายการที่มีการรับเงินสด',
  },
  payment: {
    name: 'สมุดรายวันจ่ายเงิน',
    short: 'จ่ายเงิน',
    abbr: 'จ',
    color: '#C4644A',
    description: 'บันทึกทุกรายการที่มีการจ่ายเงินสด',
  },
  general: {
    name: 'สมุดรายวันทั่วไป',
    short: 'ทั่วไป',
    abbr: 'ท',
    color: '#8666BA',
    description: 'บันทึกรายการที่บันทึกในสมุดรายวันเฉพาะไม่ได้',
  },
}

export function accountName(accounts: Account[], code: string): string {
  return accounts.find((a) => a.code === code)?.name ?? `(ไม่พบบัญชี ${code})`
}
