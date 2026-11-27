// Lógica de envío compartida por el servidor local (server/index.js) y Netlify (netlify/functions)
import nodemailer from 'nodemailer'
import { timingSafeEqual } from 'node:crypto'

export class ErrorEnvio extends Error {
  constructor(status, mensaje) {
    super(mensaje)
    this.status = status
  }
}

const iguales = (a = '', b = '') => {
  const x = Buffer.from(String(a))
  const y = Buffer.from(String(b))
  return x.length === y.length && timingSafeEqual(x, y)
}

const direcciones = (s) =>
  String(s ?? '')
    .split(/[,;]/)
    .map((d) => d.trim())
    .filter(Boolean)

export function crearEnvio(env = process.env) {
  const { SMTP_HOST = 'smtp.gmail.com', SMTP_PORT = '465', SMTP_USER, SMTP_PASS, APP_CLAVE, DOMINIO_PERMITIDO = 'cugat.cl' } = env
  const configurado = Boolean(SMTP_USER && SMTP_PASS)
  const transporte = configurado
    ? nodemailer.createTransport({
        host: SMTP_HOST,
        port: Number(SMTP_PORT),
        secure: Number(SMTP_PORT) === 465,
        auth: { user: SMTP_USER, pass: SMTP_PASS.replace(/\s/g, '') },
      })
    : null

  // Solo se permite escribir a direcciones del dominio de la empresa
  const permitida = (d) => /^[^@\s]+@[^@\s]+$/.test(d) && d.toLowerCase().endsWith('@' + DOMINIO_PERMITIDO.toLowerCase())

  return {
    estado: () => ({ envio: configurado, desde: SMTP_USER ?? null, clave: Boolean(APP_CLAVE), dominio: DOMINIO_PERMITIDO }),

    async enviar(body, clave) {
      if (!transporte) throw new ErrorEnvio(503, 'Falta configurar SMTP_USER y SMTP_PASS')
      if (APP_CLAVE && !iguales(clave, APP_CLAVE)) throw new ErrorEnvio(401, 'Clave de acceso incorrecta')

      const { para, cc, asunto, html, texto, adjunto, adjuntos } = body ?? {}
      const to = direcciones(para)
      const copia = direcciones(cc)
      if (!to.length || !asunto || !html) throw new ErrorEnvio(400, 'Faltan destinatario, asunto o contenido')
      const malas = [...to, ...copia].filter((d) => !permitida(d))
      if (malas.length) throw new ErrorEnvio(400, `Solo se puede enviar a correos @${DOMINIO_PERMITIDO} (revisa: ${malas.join(', ')})`)

      try {
        const info = await transporte.sendMail({
          from: SMTP_USER,
          to,
          cc: copia.length ? copia : undefined,
          subject: String(asunto).slice(0, 200),
          html,
          text: texto,
          // "cid" marca imágenes que van dentro del correo (ej. el banner), no como archivo adjunto
          attachments: [...(adjunto?.base64 ? [adjunto] : []), ...(Array.isArray(adjuntos) ? adjuntos : [])]
            .filter((a) => a?.base64)
            .slice(0, 5)
            .map((a) => ({ filename: a.nombre || 'archivo', content: Buffer.from(a.base64, 'base64'), ...(a.cid ? { cid: String(a.cid) } : {}) })),
        })
        return { ok: true, id: info.messageId }
      } catch (e) {
        const auth = /535|Invalid login|Username and Password/i.test(e.message)
        throw new ErrorEnvio(502, auth ? 'Usuario o contraseña de aplicación incorrectos' : e.message)
      }
    },
  }
}
