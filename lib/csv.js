import Papa from 'papaparse';

export function normalizeDomain(url) {
  if (!url) return '';
  let d = String(url).trim().toLowerCase();
  d = d.replace(/^https?:\/\//, '');
  d = d.replace(/^www\./, '');
  d = d.split('/')[0].split('?')[0].split('#')[0];
  return d;
}

export function detectUrlColumn(headers) {
  const exact = ['url', 'urls', 'domain', 'domains', 'website', 'site', 'link', 'platform', 'platform url', 'platform_url'];
  const lower = headers.map((h) => h.toLowerCase().trim());
  for (let i = 0; i < headers.length; i++) {
    if (exact.includes(lower[i])) return headers[i];
  }
  for (let i = 0; i < headers.length; i++) {
    if (lower[i].includes('url') || lower[i].includes('domain') || lower[i].includes('website')) {
      return headers[i];
    }
  }
  return headers[0] || '';
}

export function parseCSVFile(file) {
  return new Promise((resolve, reject) => {
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (parsed) => {
        const headers = (parsed.meta.fields || []).filter((h) => h && h.trim());
        const rows = parsed.data.filter((r) =>
          Object.values(r).some((v) => v && String(v).trim())
        );
        resolve({ headers, rows });
      },
      error: reject,
    });
  });
}

export function exportToCSV(rows, filename) {
  const csv = Papa.unparse(rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
