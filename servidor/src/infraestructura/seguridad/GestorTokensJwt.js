import jwt from 'jsonwebtoken';

export class GestorTokensJwt {
  constructor(secreto) { this.secreto = secreto; }
  emitir(datos) { return jwt.sign(datos, this.secreto, { expiresIn: '12h', algorithm: 'HS256' }); }
  verificar(token) {
    try { return jwt.verify(token, this.secreto, { algorithms: ['HS256'] }); } catch { return null; }
  }
}
