import { ErrorConflicto, ErrorNoAutenticado, ErrorNoEncontrado, ErrorValidacion } from '../dominio/errores.js';
import { Rol, validarUsuario } from '../dominio/Usuario.js';

const publico = ({ claveHash, ...resto }) => resto;

export class AutenticacionServicio {
  constructor({ usuarios, cifrador, tokens, reloj }) { Object.assign(this, { usuarios, cifrador, tokens, reloj }); }

  async registrar(datos, rol = Rol.CLIENTE) {
    const limpio = validarUsuario({ ...datos, rol });
    if (await this.usuarios.buscarPorCorreo(limpio.correo)) throw new ErrorConflicto('Ya existe una cuenta con ese correo.');
    const claveHash = await this.cifrador.cifrar(datos.clave);
    return publico(await this.usuarios.crear({ ...limpio, claveHash, activo: true, creadoEn: this.reloj() }));
  }

  async ingresar({ correo, clave }) {
    const usuario = await this.usuarios.buscarPorCorreo(String(correo ?? '').trim().toLowerCase());
    const valida = usuario && await this.cifrador.comparar(String(clave ?? ''), usuario.claveHash);
    // Mismo mensaje en todos los casos: no revela qué correos existen.
    if (!valida || !usuario.activo) throw new ErrorNoAutenticado('Correo o clave incorrectos.');
    return { token: this.tokens.emitir({ id: usuario.id }), usuario: publico(usuario) };
  }

  /** Se consulta la base en cada petición: desactivar a alguien tiene efecto inmediato. */
  async identificar(token) {
    const usuario = await this.usuarios.buscarPorId(this.tokens.verificar(token)?.id);
    if (!usuario?.activo) throw new ErrorNoAutenticado('La sesión no es válida o venció.');
    return publico(usuario);
  }

  async listarUsuarios() { return (await this.usuarios.listar()).map(publico); }

  async cambiarActivo(id, activo, actor) {
    if (typeof activo !== 'boolean') throw new ErrorValidacion('El valor "activo" debe ser verdadero o falso.');
    if (id === actor.id) throw new ErrorConflicto('No puedes desactivar tu propia cuenta.');
    if (!await this.usuarios.buscarPorId(id)) throw new ErrorNoEncontrado('El usuario no existe.');
    await this.usuarios.cambiarActivo(id, activo);
    return publico(await this.usuarios.buscarPorId(id));
  }
}
