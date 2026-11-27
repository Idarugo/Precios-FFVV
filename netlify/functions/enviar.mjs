import { crearEnvio } from '../../server/correo.js'

export default async (req) => {
  if (req.method !== 'POST') return Response.json({ error: 'Método no permitido' }, { status: 405 })
  try {
    const body = await req.json()
    const r = await crearEnvio().enviar(body, req.headers.get('x-clave'))
    console.log(`Enviado a ${body.para}: ${body.asunto}`)
    return Response.json(r)
  } catch (e) {
    console.error('Error al enviar:', e.message)
    return Response.json({ error: e.message }, { status: e.status || 500 })
  }
}

export const config = { path: '/api/enviar' }
