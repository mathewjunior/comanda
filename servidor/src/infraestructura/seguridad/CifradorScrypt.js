import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
const derivar = promisify(scrypt);

export class CifradorScrypt {
  async cifrar(clave) {
    const sal = randomBytes(16);
    return `${sal.toString('hex')}:${(await derivar(clave, sal, 64)).toString('hex')}`;
  }
  async comparar(clave, guardado) {
    const [sal, hash] = guardado.split(':').map((h) => Buffer.from(h, 'hex'));
    return timingSafeEqual(hash, await derivar(clave, sal, 64));
  }
}
