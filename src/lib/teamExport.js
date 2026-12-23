/* تصدير قوايم الفريق وكشف الحساب: Excel بملف حقيقي، وPDF عن طريق طباعة
   المتصفح (ملف PDF من نافذة الطباعة) — مفيش مكتبة PDF في المشروع. */

export async function exportRowsToExcel(filename, sheetName, headers, rows, widths = []) {
  const mod = await import('exceljs')
  const ExcelJS = mod.default || mod
  const book = new ExcelJS.Workbook()
  const sheet = book.addWorksheet(sheetName || 'Sheet1')

  sheet.addRow(headers)

  const head = sheet.getRow(1)
  head.height = 26
  head.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 }
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F5B84' } }
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }
  })

  rows.forEach((values) => {
    const row = sheet.addRow(values)
    row.eachCell((cell) => {
      cell.alignment = { horizontal: 'right', vertical: 'middle', wrapText: true }
    })
  })

  widths.forEach((width, index) => {
    sheet.getColumn(index + 1).width = width
  })

  sheet.views = [{ rightToLeft: true }]

  const buffer = await book.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

/* كشف حساب قابل للطباعة، والمستخدم يختار «حفظ كـ PDF» من نافذة الطباعة */
export function printStatement(title, lines) {
  const win = window.open('', '_blank')
  if (!win) return false

  const html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8" />
<title>${title}</title>
<style>
  body { font-family: "Segoe UI", Tahoma, sans-serif; padding: 24px; color: #0b2b33; }
  h1 { font-size: 20px; margin: 0 0 4px; }
  p.sub { margin: 0 0 18px; color: #64748b; font-size: 13px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: right; }
  th { background: #f1f5f9; }
  .total { margin-top: 14px; font-weight: 700; }
  @media print { body { padding: 0; } }
</style></head><body>
<h1>${title}</h1>
<p class="sub">ميدكير — تمريض منزلي</p>
${lines}
<script>window.onload = function () { window.print(); }</script>
</body></html>`

  win.document.write(html)
  win.document.close()
  return true
}
