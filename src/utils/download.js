const cell = (v) => {
  const text = String(v ?? '');
  // A leading =, +, - or @ would run as a formula in a spreadsheet.
  return `"${(/^[=+\-@]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`;
};

export function downloadFile(content, name, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const toCsv = (headers, rows) => `\ufeff${[headers, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')}`;
export const downloadCsv = (name, headers, rows) => downloadFile(toCsv(headers, rows), name);

const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (bytes) => { let c = 0xffffffff; for (const b of bytes) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

/** A zip with no compression, which is all a small workbook needs. */
function zip(files) {
  const parts = [];
  const index = [];
  let offset = 0;
  for (const [name, text] of files) {
    const n = new TextEncoder().encode(name);
    const data = new TextEncoder().encode(text);
    const head = (central) => {
      const v = new DataView(new ArrayBuffer(central ? 46 : 30));
      let p = 0;
      const u16 = (x) => { v.setUint16(p, x, true); p += 2; };
      const u32 = (x) => { v.setUint32(p, x, true); p += 4; };
      u32(central ? 0x02014b50 : 0x04034b50);
      if (central) u16(20);
      u16(20); u16(0x0800); u16(0); u16(0); u16(0x21);
      u32(crc32(data)); u32(data.length); u32(data.length); u16(n.length); u16(0);
      if (central) { u16(0); u16(0); u16(0); u32(0); u32(offset); }
      return new Uint8Array(v.buffer);
    };
    index.push(head(true), n);
    parts.push(head(false), n, data);
    offset += 30 + n.length + data.length;
  }
  const size = index.reduce((s, b) => s + b.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, size, true); end.setUint32(16, offset, true);
  return new Blob([...parts, ...index, end.buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

const escapeXml = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function toXlsx(headers, rows) {
  const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const ns = 'http://schemas.openxmlformats.org';
  const body = [headers, ...rows].map((r) => `<row>${r.map((v) => (typeof v === 'number' ? `<c><v>${v}</v></c>` : `<c t="inlineStr"><is><t xml:space="preserve">${escapeXml(v)}</t></is></c>`)).join('')}</row>`).join('');
  return zip([
    ['[Content_Types].xml', `${xml}<Types xmlns="${ns}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`],
    ['_rels/.rels', `${xml}<Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${xml}<workbook xmlns="${ns}/spreadsheetml/2006/main" xmlns:r="${ns}/officeDocument/2006/relationships"><sheets><sheet name="Report" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${xml}<Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`],
    ['xl/worksheets/sheet1.xml', `${xml}<worksheet xmlns="${ns}/spreadsheetml/2006/main"><sheetData>${body}</sheetData></worksheet>`],
  ]);
}

/** Opens the browser's print window on a clean copy, where "Save as PDF" lives. */
export function printTable(title, headers, rows) {
  const frame = Object.assign(document.createElement('iframe'), { title });
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0';
  document.body.append(frame);
  const line = (r, tag) => `<tr>${r.map((v) => `<${tag}>${escapeXml(v)}</${tag}>`).join('')}</tr>`;
  frame.contentDocument.write(`<title>${escapeXml(title)}</title><style>body{font:12px system-ui;color:#12302c;margin:24px}h1{font-size:20px;margin:0}p{color:#456}table{width:100%;border-collapse:collapse;margin-top:16px}th{text-align:left;border-bottom:2px solid #0f766e}th,td{padding:6px 8px}td{border-bottom:1px solid #dde7e5}thead{display:table-header-group}tr{break-inside:avoid}</style><h1>${escapeXml(title)}</h1><p>Kanakadurga Hospital. Made ${new Date().toLocaleString('en-IN')}. Sample data.</p><table><thead>${line(headers, 'th')}</thead><tbody>${rows.map((r) => line(r, 'td')).join('')}</tbody></table>`);
  frame.contentDocument.close();
  frame.contentWindow.addEventListener('afterprint', () => frame.remove());
  setTimeout(() => { frame.contentWindow.focus(); frame.contentWindow.print(); }, 120);
}
