import { crearEnvio } from '../server/correo.js'

export default function handler(_req, res) {
  res.status(200).json(crearEnvio().estado())
}
