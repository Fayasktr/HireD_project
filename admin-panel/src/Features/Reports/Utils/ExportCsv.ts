export function exportToCsv<T extends object>(
  filename: string,
  data: T[],
  headers?: { key: keyof T; label: string }[]
): void {
  if (!data || data.length === 0) {
    return
  }

  const columns =
    headers ||
    (Object.keys(data[0]) as (keyof T)[]).map((key) => ({
      key,
      label: String(key),
    }))

  const headerRow = columns.map((col) => `"${String(col.label).replace(/"/g, '""')}"`).join(',')

  const rows = data.map((item) => {
    return columns
      .map((col) => {
        const val = item[col.key]
        if (val === null || val === undefined) return '""'
        if (typeof val === 'number') return String(val)
        if (typeof val === 'boolean') return val ? '"YES"' : '"NO"'
        return `"${String(val).replace(/"/g, '""')}"`
      })
      .join(',')
  })

  const csvContent = [headerRow, ...rows].join('\r\n')
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.setAttribute('href', url)
  link.setAttribute('download', `${filename}.csv`)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
