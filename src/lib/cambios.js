// Lee el "LISTADO DE CAMBIOS DE PRECIOS" (PDF del sistema del local) y lo agrupa por sección

const aNumero = (s) => Number(String(s ?? '').replace(/[^\d]/g, '')) || 0

// Une los trozos de texto del PDF en líneas según su posición vertical
export function lineasDesdeItems(items) {
  const filas = []
  for (const it of items) {
    const texto = it.str
    if (!texto || !texto.trim()) continue
    const x = it.transform[4]
    const y = it.transform[5]
    let fila = filas.find((f) => Math.abs(f.y - y) < 2.5)
    if (!fila) filas.push((fila = { y, partes: [] }))
    fila.partes.push({ x, texto })
  }
  return filas
    .sort((a, b) => b.y - a.y)
    .map((f) =>
      f.partes
        .sort((a, b) => a.x - b.x)
        .map((p) => p.texto)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim()
    )
}

const RE_SECCION = /^(\d{5})\s+([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ0-9 .,&/()-]+)$/
const RE_PRODUCTO = /^(\d{6,14})\s+(.+?)\s+\$\s*([\d.]+)\s+\$\s*([\d.]+)(?:\s+(\d{1,2}:\d{2}(?::\d{2})?))?/
const RE_FECHA = /FECHA:\s*(\d{2})-(\d{2})-(\d{4})/i

export function analizarLineas(lineas) {
  const secciones = []
  let actual = null
  let fecha = null
  let local = ''

  for (const l of lineas) {
    const f = l.match(RE_FECHA)
    if (f && !fecha) fecha = `${f[1]}-${f[2]}-${f[3]}`
    if (!local && /^[A-ZÁÉÍÓÚÑ ]+$/.test(l) && !/LISTADO|CODIGO/.test(l)) local = l

    const s = l.match(RE_SECCION)
    if (s) {
      actual = secciones.find((x) => x.codigo === s[1])
      if (!actual) secciones.push((actual = { codigo: s[1], nombre: s[2].trim(), productos: [] }))
      continue
    }
    const p = l.match(RE_PRODUCTO)
    if (p) {
      if (!actual) secciones.push((actual = { codigo: '', nombre: 'SIN SECCIÓN', productos: [] }))
      actual.productos.push({
        codigo: p[1],
        descripcion: p[2].trim(),
        nuevo: aNumero(p[3]),
        anterior: aNumero(p[4]),
        hora: p[5] || '',
      })
    }
  }

  const productos = secciones.flatMap((s) => s.productos)
  return {
    local: local.toLowerCase().split(' ').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' '),
    fecha,
    secciones: secciones.filter((s) => s.productos.length),
    total: productos.length,
    suben: productos.filter((p) => p.nuevo > p.anterior).length,
    bajan: productos.filter((p) => p.nuevo < p.anterior).length,
    iguales: productos.filter((p) => p.nuevo === p.anterior).length,
  }
}

// En el navegador: lee el PDF con pdf.js (sin worker aparte, para que funcione en un solo archivo)
export async function leerPdfCambios(archivo) {
  const pdfjs = await import('pdfjs-dist')
  if (!globalThis.pdfjsWorker) globalThis.pdfjsWorker = await import('pdfjs-dist/build/pdf.worker.mjs')
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await archivo.arrayBuffer()) }).promise
  const lineas = []
  for (let i = 1; i <= doc.numPages; i++) {
    const pagina = await doc.getPage(i)
    const { items } = await pagina.getTextContent()
    lineas.push(...lineasDesdeItems(items))
  }
  return analizarLineas(lineas)
}
