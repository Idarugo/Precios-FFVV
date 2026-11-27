import { useEffect } from 'react'
import { Copy, X } from 'lucide-react'

export function Dato({ etiqueta, valor, notificar }) {
  async function copiar() {
    try {
      await navigator.clipboard.writeText(valor)
      notificar(`${etiqueta} copiado`, 'ok')
    } catch {
      notificar('No se pudo copiar; mantén presionado el texto para copiarlo', 'error')
    }
  }
  return (
    <div>
      <span>{etiqueta}</span>
      <b>{valor}</b>
      <button className="copiar" onClick={copiar} aria-label={`Copiar ${etiqueta}`} title="Copiar">
        <Copy size={14} />
      </button>
    </div>
  )
}

export function Paso({ n, icono: Icono, titulo, detalle }) {
  return (
    <div className="paso">
      <div className="paso-icono">
        <Icono size={18} />
        {n && <span>{n}</span>}
      </div>
      <div>
        <h2>{titulo}</h2>
        {detalle && <p>{detalle}</p>}
      </div>
    </div>
  )
}

export function Stat({ icono: Icono, valor, etiqueta, tono = '' }) {
  return (
    <div className={`stat ${tono}`}>
      <Icono size={16} />
      <b>{valor}</b>
      <span>{etiqueta}</span>
    </div>
  )
}

export function Vacio({ icono: Icono, titulo, texto }) {
  return (
    <div className="vacio">
      <div className="vacio-icono">
        <Icono size={28} />
      </div>
      <b>{titulo}</b>
      <span>{texto}</span>
    </div>
  )
}

export function Modal({ children, onCerrar }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onCerrar()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onCerrar])
  return (
    <div className="fondo" onMouseDown={(e) => e.target === e.currentTarget && onCerrar()}>
      <div className="modal" role="dialog" aria-modal="true">
        <button className="modal-cerrar" onClick={onCerrar} aria-label="Cerrar">
          <X size={18} />
        </button>
        {children}
      </div>
    </div>
  )
}
