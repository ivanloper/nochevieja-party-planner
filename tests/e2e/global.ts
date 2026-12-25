// En producción solo hay un plan; cada prueba crea el suyo, así que aquí se levanta esa restricción y se repone al acabar.
import { single } from '../db/util.mjs'
export default async function setup() {
  await single(false)
  return async () => {
    await single(true)
  }
}
