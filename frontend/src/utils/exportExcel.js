// A small, dependency-free XLSX writer. Values are typed cells, never formulas.
const encode = value => new TextEncoder().encode(value);
const xml = value => String(value ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const crc32 = bytes => {
  let crc = -1;
  for (const byte of bytes) {
    crc ^= byte;
    for (let k=0;k<8;k++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ -1) >>> 0;
};
const block = (size, fields) => {
  const bytes = new Uint8Array(size), view = new DataView(bytes.buffer);
  for (const [offset,value,width] of fields) width === 2 ? view.setUint16(offset,value,true) : view.setUint32(offset,value,true);
  return bytes;
};
function zip(files) {
  const local=[], central=[];
  let offset=0, centralSize=0;
  for (const [path,text] of Object.entries(files)) {
    const name=encode(path), data=encode(text), crc=crc32(data);
    const header=block(30,[[0,0x04034b50,4],[4,20,2],[10,0,2],[12,33,2],[14,crc,4],[18,data.length,4],[22,data.length,4],[26,name.length,2]]);
    local.push(header,name,data);
    const entry=block(46,[[0,0x02014b50,4],[4,20,2],[6,20,2],[14,33,2],[16,crc,4],[20,data.length,4],[24,data.length,4],[28,name.length,2],[42,offset,4]]);
    central.push(entry,name);
    centralSize+=entry.length+name.length;
    offset+=header.length+name.length+data.length;
  }
  return new Blob([...local,...central,block(22,[[0,0x06054b50,4],[8,Object.keys(files).length,2],[10,Object.keys(files).length,2],[12,centralSize,4],[16,offset,4]])],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
export function catalogWorkbook(items) {
  const rows=[['Nama produk','Kategori','Varian','Tarif per hari (Rp)','Status','Kapasitas stok'],...items.flatMap(p=>(p.variants?.length?p.variants:[{}]).map(v=>[p.name,p.category,v.label||'Standar',Number(p.price)||0,p.active?'Aktif':'Nonaktif',Number(v.stock)||0]))];
  const sheet=rows.map((row,i)=>`<row r="${i+1}">${row.map((v,j)=>{const ref=String.fromCharCode(65+j)+(i+1);return typeof v==='number'?`<c r="${ref}"><v>${v}</v></c>`:`<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`;}).join('')}</row>`).join('');
  const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  return zip({
    '[Content_Types].xml':'<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    '_rels/.rels':'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml':`<workbook xmlns="${ns}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Katalog" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels':'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
    'xl/worksheets/sheet1.xml':`<worksheet xmlns="${ns}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="42" customWidth="1"/><col min="2" max="3" width="22" customWidth="1"/><col min="4" max="6" width="20" customWidth="1"/></cols><sheetData>${sheet}</sheetData><autoFilter ref="A1:F${rows.length}"/></worksheet>`,
  });
}
export function downloadCatalogExcel(items) {
  const url=URL.createObjectURL(catalogWorkbook(items)), link=document.createElement('a');
  link.href=url;link.download='katalog-funniest-outdoor.xlsx';document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),10000);
}
