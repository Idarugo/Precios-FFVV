import { crearEnvio } from '../../server/correo.js'

export default async () => Response.json(crearEnvio().estado())

export const config = { path: '/api/estado' }
