// Servidor local: sirve la app y envía los correos por SMTP con la cuenta del .env
import express from 'express'
import { crearEnvio } from './correo.js'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { exec } from 'node:child_process'

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
try {
  process.loadEnvFile(path.join(raiz, '.env'))
} catch {
  console.warn('⚠️  No se encontró .env: el envío automático queda desactivado')
}

const { PORT = '5190' } = process.env
// En el computador no se pide clave: el servidor solo escucha en 127.0.0.1
const envio = crearEnvio({ ...process.env, APP_CLAVE: '' })
const { envio: configurado, desde } = envio.estado()

const app = express()
app.use(express.json({ limit: '10mb' }))

app.get('/api/estado', (_req, res) => res.json(envio.estado()))

app.post('/api/enviar', async (req, res) => {
  try {
    const r = await envio.enviar(req.body)
    console.log(`✉️  Enviado a ${req.body.para}${req.body.cc ? ` (cc ${req.body.cc})` : ''}: ${req.body.asunto}`)
    res.json(r)
  } catch (e) {
    console.error('Error al enviar:', e.message)
    res.status(e.status || 500).json({ error: e.message })
  }
})

const dist = path.join(raiz, 'dist')
if (existsSync(dist)) {
  app.use(express.static(dist))
  app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')))
}

app.listen(Number(PORT), '127.0.0.1', () => {
  const url = `http://localhost:${PORT}`
  console.log(`Precios FFVV listo en ${url}  ·  envío ${configurado ? `activo como ${desde}` : 'desactivado'}`)
  if (process.argv.includes('--abrir')) exec(`open ${url}`)
})
