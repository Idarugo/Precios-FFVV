import { useRef, useState } from 'react'
import { AlertTriangle, Check, ChevronDown, Copy, FileText, KeyRound, Loader2, Send, Tags, Trash2, Upload, Users } from 'lucide-react'
import { leerPdfCambios } from './lib/cambios'
import { archivoBase64, correoCambiosHTML, correoCambiosTexto, enviarDatos } from './lib/salida'
import { hoy, pesos } from './lib/parser'
import { Dato, Modal, Paso, Stat, Vacio } from './ui'

// Mantiene el nombre del archivo si ya es descriptivo; si no (ej. "document.pdf", "Listado (3).pdf"),
// lo nombra "Cambio de precios <fecha>.pdf"
export function nombreAdjunto(nombreOriginal, fecha) {
  const base = String(nombreOriginal ?? '').replace(/\.pdf$/i, '').trim()
  const descriptivo = /cambio/i.test(base) && /\d{1,2}[-_./]\d{1,2}/.test(base)
  return descriptivo ? `${base}.pdf` : `Cambio de precios ${fecha}.pdf`
}

export default function Cambios({ ajustes, servidor, clave, setClave, notificar, historial, setHistorial }) {
  const [archivo, setArchivo] = useState(null)
  const [datos, setDatos] = useState(null)
  const [leyendo, setLeyendo] = useState(false)
  const [arrastrando, setArrastrando] = useState(false)
  const [abierta, setAbierta] = useState(null)
  const [confirmando, setConfirmando] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [enviado, setEnviado] = useState(null)
  const [claveTexto, setClaveTexto] = useState('')
  const input = useRef()

  const fecha = datos?.fecha || hoy()
  const cfg = {
    ...ajustes,
    para: ajustes.cambiosPara,
    cc: ajustes.cambiosCc,
    asunto: ajustes.cambiosAsunto.replace('{fecha}', fecha),
    // Este correo lo envía Informática, no Frutas y Verduras
    firmaCargo: ajustes.cambiosFirmaCargo,
  }
  const maximo = datos ? Math.max(...datos.secciones.map((s) => s.productos.length)) : 1

  async function cargar(f) {
    if (!f) return
    if (!/\.pdf$/i.test(f.name)) return notificar('Sube el PDF del listado de cambios de precios', 'error')
    setLeyendo(true)
    try {
      const d = await leerPdfCambios(f)
      if (!d.total) {
        notificar('No encontré cambios de precio en ese PDF', 'error')
        return
      }
      setArchivo(f)
      setDatos(d)
      setAbierta(null)
      notificar(`${d.total} cambios de precio en ${d.secciones.length} secciones`, 'ok')
    } catch {
      notificar('No se pudo leer el PDF', 'error')
    } finally {
      setLeyendo(false)
    }
  }

  async function enviar() {
    const claveUsada = clave || claveTexto.trim()
    if (servidor.clave && !claveUsada) return notificar('Escribe la clave de acceso', 'error')
    setEnviando(true)
    try {
      await enviarDatos(
        {
          para: cfg.para,
          cc: cfg.cc,
          asunto: cfg.asunto,
          html: correoCambiosHTML(datos, cfg),
          texto: correoCambiosTexto(datos, cfg),
          adjunto: { nombre: nombreAdjunto(archivo.name, fecha), base64: await archivoBase64(archivo) },
        },
        claveUsada
      )
      if (servidor.clave) setClave(claveUsada)
      setHistorial((h) =>
        [{ id: Math.random().toString(36).slice(2, 9), enviado: new Date().toISOString(), fecha, total: datos.total, secciones: datos.secciones.map((s) => [s.nombre, s.productos.length]) }, ...h].slice(0, 120)
      )
      setConfirmando(false)
      setEnviado({ total: datos.total })
      setDatos(null)
      setArchivo(null)
    } catch (e) {
      if (e.status === 401) {
        setClave('')
        setClaveTexto('')
      }
      notificar(e.message, 'error')
    } finally {
      setEnviando(false)
    }
  }

  async function copiar() {
    const html = correoCambiosHTML(datos, cfg)
    const texto = correoCambiosTexto(datos, cfg)
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([texto], { type: 'text/plain' }) })])
      notificar('Correo copiado con formato', 'ok')
    } catch {
      try {
        await navigator.clipboard.writeText(texto)
        notificar('Correo copiado como texto', 'ok')
      } catch {
        notificar('No se pudo copiar', 'error')
      }
    }
  }

  return (
    <main key="cambios" className="vista-anim">
      <section className="card">
        <Paso n={1} icono={Upload} titulo="Sube el listado del día" detalle="El PDF “Listado de cambios de precios” que sale del sistema" />
        <div
          className={`zona ${arrastrando ? 'encima' : ''} ${archivo ? 'lista' : ''}`}
          onClick={() => input.current.click()}
          onDragOver={(e) => {
            e.preventDefault()
            setArrastrando(true)
          }}
          onDragLeave={() => setArrastrando(false)}
          onDrop={(e) => {
            e.preventDefault()
            setArrastrando(false)
            cargar(e.dataTransfer.files[0])
          }}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && input.current.click()}
        >
          <div className="zona-icono">{leyendo ? <Loader2 size={26} className="gira" /> : archivo ? <FileText size={26} /> : <Upload size={26} />}</div>
          {archivo ? (
            <>
              <b>{archivo.name}</b>
              <span>
                {datos?.local && `${datos.local} · `}Listado del {datos?.fecha} · se adjunta como “{nombreAdjunto(archivo.name, fecha)}” · toca para cambiarlo
              </span>
            </>
          ) : (
            <>
              <b>{leyendo ? 'Leyendo el PDF…' : 'Arrastra el PDF aquí o toca para elegirlo'}</b>
              <span>Se cuentan los cambios por sección automáticamente</span>
            </>
          )}
          <input ref={input} type="file" accept="application/pdf,.pdf" hidden onChange={(e) => (cargar(e.target.files[0]), (e.target.value = ''))} />
        </div>
        {datos && datos.fecha && datos.fecha !== hoy() && (
          <div className="aviso-fecha">
            <AlertTriangle size={16} /> Este listado es del {datos.fecha}, no de hoy ({hoy()}).
          </div>
        )}
      </section>

      <section className="card">
        <div className="titulo-fila">
          <Paso n={2} icono={Tags} titulo="Resumen de cambios" detalle="Cantidad por sección según el código de cada una" />
          {datos && (
            <button className="fantasma peligro" onClick={() => (setDatos(null), setArchivo(null))}>
              <Trash2 size={15} /> Quitar
            </button>
          )}
        </div>
        {!datos ? (
          <Vacio icono={Tags} titulo="Sin listado cargado" texto="Sube el PDF de hoy para ver cuántos cambios hay por sección." />
        ) : (
          <>
            <div className="stats">
              <Stat icono={Tags} valor={datos.total} etiqueta="cambios en total" tono="verde" />
              <Stat icono={FileText} valor={datos.secciones.length} etiqueta={datos.secciones.length === 1 ? 'sección' : 'secciones'} />
              {datos.bajan > 0 && <Stat icono={ChevronDown} valor={datos.bajan} etiqueta="bajan" />}
              {datos.suben > 0 && <Stat icono={ChevronDown} valor={datos.suben} etiqueta="suben" tono="ambar" />}
            </div>
            <ul className="secciones">
              {datos.secciones.map((s, i) => (
                <li key={s.codigo + s.nombre} style={{ animationDelay: `${i * 50}ms` }}>
                  <button className="seccion" onClick={() => setAbierta(abierta === i ? null : i)} aria-expanded={abierta === i}>
                    <span className="seccion-cod">{s.codigo}</span>
                    <span className="seccion-nombre">{s.nombre.charAt(0) + s.nombre.slice(1).toLowerCase()}</span>
                    <span className="barra">
                      <span style={{ width: `${(s.productos.length / maximo) * 100}%` }} />
                    </span>
                    <b>{s.productos.length}</b>
                    <ChevronDown size={16} className={`flecha ${abierta === i ? 'abierta' : ''}`} />
                  </button>
                  {abierta === i && (
                    <div className="detalle">
                      {s.productos.map((p) => (
                        <div key={p.codigo + p.descripcion} className="detalle-fila">
                          <span className="cod">{p.codigo}</span>
                          <span className="desc-p">{p.descripcion}</span>
                          <span className="precios">
                            {p.anterior !== p.nuevo && <s>{pesos(p.anterior)}</s>} <b>{pesos(p.nuevo)}</b>
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </li>
              ))}
              <li className="total-fila">
                <span>Total</span>
                <b>{datos.total}</b>
              </li>
            </ul>
          </>
        )}
      </section>

      <section className="card">
        <Paso n={3} icono={Users} titulo="Enviar a gerencia" detalle={servidor.envio ? `Sale desde ${servidor.desde} con el PDF adjunto` : 'Copia el correo y pégalo en tu app de correo'} />
        <div className="sobre">
          <Dato etiqueta="Para" valor={cfg.para} notificar={notificar} />
          {cfg.cc && <Dato etiqueta="CC" valor={cfg.cc} notificar={notificar} />}
          <Dato etiqueta="Asunto" valor={cfg.asunto} notificar={notificar} />
        </div>
        <div className="acciones">
          <button className="primario grande" disabled={!datos} onClick={() => (servidor.envio ? setConfirmando(true) : notificar('El envío automático no está activo en este sitio: faltan las claves del servidor (SMTP_USER y SMTP_PASS).', 'error'))}>
            <Send size={17} /> Enviar a gerencia
          </button>
          <button disabled={!datos} onClick={copiar}>
            <Copy size={16} /> Copiar correo
          </button>
        </div>
        {datos && (
          <details className="vista">
            <summary>
              <ChevronDown size={16} className="flecha" /> Vista previa del correo
            </summary>
            <div className="correo" dangerouslySetInnerHTML={{ __html: correoCambiosHTML(datos, cfg) }} />
          </details>
        )}
        {historial.length > 0 && (
          <div className="envios">
            <span>Últimos envíos</span>
            {historial.slice(0, 5).map((h) => (
              <div key={h.id}>
                <Check size={14} /> Listado {h.fecha} · <b>{h.total}</b> cambios · enviado {new Date(h.enviado).toLocaleString('es-CL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
              </div>
            ))}
          </div>
        )}
      </section>

      {confirmando && (
        <Modal onCerrar={() => !enviando && setConfirmando(false)}>
          <div className="modal-icono">
            <Send size={24} />
          </div>
          <h3>¿Enviar a gerencia?</h3>
          <p className="modal-texto">
            {datos.total} cambios de precio del {fecha}, con el PDF adjunto.
          </p>
          <div className="sobre compacto">
            <div>
              <span>Para</span>
              <b>{cfg.para}</b>
            </div>
            {cfg.cc && (
              <div>
                <span>CC</span>
                <b>{cfg.cc}</b>
              </div>
            )}
            <div>
              <span>Asunto</span>
              <b>{cfg.asunto}</b>
            </div>
          </div>
          {servidor.clave && !clave && (
            <label className="clave">
              <KeyRound size={16} />
              <input id="clave-cambios" type="password" inputMode="numeric" autoComplete="off" placeholder="Clave de acceso" value={claveTexto} onChange={(e) => setClaveTexto(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && enviar()} autoFocus />
            </label>
          )}
          <div className="modal-acciones">
            <button onClick={() => setConfirmando(false)} disabled={enviando}>
              Cancelar
            </button>
            <button className="primario" onClick={enviar} disabled={enviando}>
              {enviando ? (
                <>
                  <Loader2 size={16} className="gira" /> Enviando…
                </>
              ) : (
                <>
                  <Send size={16} /> Enviar ahora
                </>
              )}
            </button>
          </div>
        </Modal>
      )}

      {enviado && (
        <Modal onCerrar={() => setEnviado(null)}>
          <div className="exito">
            <svg viewBox="0 0 52 52" className="check-anim" aria-hidden="true">
              <circle cx="26" cy="26" r="24" />
              <path d="M15 27l7 7 15-16" />
            </svg>
          </div>
          <h3>¡Enviado a gerencia!</h3>
          <p className="modal-texto">Se informaron {enviado.total} cambios de precio con el PDF adjunto.</p>
          <div className="modal-acciones">
            <button className="primario" onClick={() => setEnviado(null)}>
              <Check size={16} /> Listo
            </button>
          </div>
        </Modal>
      )}
    </main>
  )
}
