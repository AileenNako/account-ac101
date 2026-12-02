import type { BooksData } from '@/store/useBooks'

const safeFile = (s: string) => s.replace(/[\\/:*?"<>|]/g, '-').trim() || 'account'

export function exportJSON(data: BooksData) {
  const blob = new Blob([JSON.stringify({ app: 'account-aileen', version: 1, exportedAt: new Date().toISOString(), ...data }, null, 2)], {
    type: 'application/json;charset=utf-8',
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

export async function exportExcel(data: BooksData): Promise<string> {
  const { buildExcelBuffer } = await import('./excelExport')
  const buf = await buildExcelBuffer(data)
  const filename = `ระบบบัญชี-${safeFile(data.company.name)}-${data.company.periodEnd}.xlsx`
  const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  download(blob, filename)
  return filename
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}
