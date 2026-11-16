import {
  BOOKS,
  BOOK_ORDER,
  accountName,
  balanceOf,
  buildGeneralLedger,
  buildTrialBalance,
  sortEntries,
} from '@/lib/accounting'
import { dateLong, dateShort } from '@/lib/format'
import type { BooksData } from '@/store/useBooks'

const baht = (v: number) => Math.round(v) / 100

export function exportJSON(data: BooksData) {
  const blob = new Blob([JSON.stringify({ app: 'account-aileen', version: 1, exportedAt: new Date().toISOString(), ...data }, null, 2)], {
    type: 'application/json',
  })
  download(blob, `aileen-books-${new Date().toISOString().slice(0, 10)}.json`)
}

export async function readJSON(file: File): Promise<BooksData> {
  const d = JSON.parse(await file.text())
  if (!Array.isArray(d.entries) || !Array.isArray(d.accounts) || !Array.isArray(d.parties) || !d.company) {
    throw new Error('รูปแบบไฟล์ไม่ถูกต้อง')
  }
  return { company: d.company, accounts: d.accounts, parties: d.parties, entries: d.entries }
}

export async function exportExcel(data: BooksData) {
  const XLSX = await import('xlsx')
  const { accounts, parties, entries, company } = data
  const wb = XLSX.utils.book_new()
  const gl = buildGeneralLedger(entries, accounts)
  const tb = buildTrialBalance(gl, accounts)

  const tbRows: (string | number)[][] = [
    [company.name],
    ['งบทดลอง'],
    [`ณ วันที่ ${dateLong(company.periodEnd)}`],
    [],
    ['เลขที่บัญชี', 'ชื่อบัญชี', 'เดบิต', 'เครดิต'],
    ...tb.rows.map((r) => [r.code, r.name, r.dr ? baht(r.dr) : '', r.cr ? baht(r.cr) : '']),
    ['', 'รวม', baht(tb.totalDr), baht(tb.totalCr)],
  ]
  const ws = XLSX.utils.aoa_to_sheet(tbRows)
  ws['!cols'] = [{ wch: 12 }, { wch: 32 }, { wch: 16 }, { wch: 16 }]
  XLSX.utils.book_append_sheet(wb, ws, 'งบทดลอง')

  for (const b of BOOK_ORDER) {
    const rows: (string | number)[][] = [['วันที่', 'เลขที่', 'คำอธิบาย', 'เลขที่บัญชี', 'ชื่อบัญชี', 'ลูกหนี้/เจ้าหนี้', 'เดบิต', 'เครดิต']]
    for (const e of sortEntries(entries.filter((x) => x.book === b))) {
      for (const l of e.lines) {
        rows.push([
          dateShort(e.date),
          e.docNo,
          e.memo,
          l.account,
          accountName(accounts, l.account),
          parties.find((p) => p.id === l.partyId)?.name ?? '',
          l.dr ? baht(l.dr) : '',
          l.cr ? baht(l.cr) : '',
        ])
      }
    }
    const s = XLSX.utils.aoa_to_sheet(rows)
    s['!cols'] = [{ wch: 14 }, { wch: 12 }, { wch: 40 }, { wch: 10 }, { wch: 24 }, { wch: 30 }, { wch: 14 }, { wch: 14 }]
    XLSX.utils.book_append_sheet(wb, s, BOOKS[b].name.replace('สมุดรายวัน', 'สมุด'))
  }

  const glRows: (string | number)[][] = [['เลขที่บัญชี', 'ชื่อบัญชี', 'วันที่', 'รายการ', 'หน้าบัญชี', 'เดบิต', 'เครดิต']]
  for (const code of Object.keys(gl).sort()) {
    for (const p of gl[code]) glRows.push([code, accountName(accounts, code), dateShort(p.date), p.description, p.ref, p.dr ? baht(p.dr) : '', p.cr ? baht(p.cr) : ''])
    glRows.push(['', '', '', 'ยอดคงเหลือ', '', balanceOf(gl[code]) > 0 ? baht(balanceOf(gl[code])) : '', balanceOf(gl[code]) < 0 ? baht(-balanceOf(gl[code])) : ''])
  }
  const g = XLSX.utils.aoa_to_sheet(glRows)
  g['!cols'] = [{ wch: 10 }, { wch: 24 }, { wch: 14 }, { wch: 34 }, { wch: 10 }, { wch: 14 }, { wch: 14 }]
  XLSX.utils.book_append_sheet(wb, g, 'แยกประเภททั่วไป')

  XLSX.writeFile(wb, `ระบบบัญชี-${company.name}-${company.periodEnd}.xlsx`)
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
