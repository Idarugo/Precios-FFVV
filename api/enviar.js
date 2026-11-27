import { crearEnvio } from '../server/correo.js'

export const config = { api: { bodyParser: { sizeLimit: '4mb' } } }

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' })
  try {
    const r = await crearEnvio().enviar(req.body, req.headers['x-clave'])
    console.log(`Enviado a ${req.body.para}: ${req.body.asunto}`)
    res.status(200).json(r)
  } catch (e) {
    console.error('Error al enviar:', e.message)
    res.status(e.status || 500).json({ error: e.message })
  }
}
