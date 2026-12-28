import { ErrorConflicto, ErrorPermiso, ErrorValidacion } from './errores.js';
import { Rol } from './Usuario.js';

export const Estado = Object.freeze({
  RECIBIDO: 'RECIBIDO', EN_PREPARACION: 'EN_PREPARACION', LISTO: 'LISTO',
  EN_CAMINO: 'EN_CAMINO', ENTREGADO: 'ENTREGADO', CANCELADO: 'CANCELADO',
});
export const MetodoPago = Object.freeze({ EFECTIVO: 'EFECTIVO', NEQUI: 'NEQUI' });
export const COSTO_DOMICILIO = 4000;

// Máquina de estados: estado actual -> estado siguiente -> roles autorizados
const TRANSICIONES = {
  RECIBIDO:       { EN_PREPARACION: [Rol.COCINA, Rol.ADMIN], CANCELADO: [Rol.CLIENTE, Rol.ADMIN] },
  EN_PREPARACION: { LISTO: [Rol.COCINA, Rol.ADMIN], CANCELADO: [Rol.ADMIN] },
  LISTO:          { EN_CAMINO: [Rol.REPARTIDOR], CANCELADO: [Rol.ADMIN] },
  EN_CAMINO:      { ENTREGADO: [Rol.REPARTIDOR] },
  ENTREGADO:      {},
  CANCELADO:      {},
};

const texto = (valor, campo, min, max) => {
  const limpio = String(valor ?? '').trim();
  if (limpio.length < min || limpio.length > max) throw new ErrorValidacion(`${campo} debe tener entre ${min} y ${max} caracteres.`);
  return limpio;
};

export class Pedido {
  constructor(datos) { Object.assign(this, datos); }

  /** Crea un pedido nuevo. Los precios vienen del catálogo, nunca del cliente. */
  static crear({ clienteId, lineas, entrega, ahora }) {
    if (!Array.isArray(lineas) || lineas.length === 0) throw new ErrorValidacion('El pedido no tiene productos.');
    const items = lineas.map(({ producto, cantidad }) => {
      if (!producto.disponible) throw new ErrorConflicto(`"${producto.nombre}" no está disponible en este momento.`);
      if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 20) throw new ErrorValidacion('La cantidad debe estar entre 1 y 20.');
      return { productoId: producto.id, nombre: producto.nombre, precio: producto.precio, cantidad };
    });
    if (!Object.values(MetodoPago).includes(entrega?.metodoPago)) throw new ErrorValidacion('El método de pago no es válido.');
    const subtotal = items.reduce((suma, i) => suma + i.precio * i.cantidad, 0);
    return new Pedido({
      clienteId, repartidorId: null, items, subtotal,
      direccion: texto(entrega.direccion, 'La dirección', 5, 120),
      barrio: texto(entrega.barrio, 'El barrio', 3, 60),
      telefono: texto(entrega.telefono, 'El teléfono', 7, 15),
      notas: texto(entrega.notas, 'Las notas', 0, 200),
      metodoPago: entrega.metodoPago,
      domicilio: COSTO_DOMICILIO, total: subtotal + COSTO_DOMICILIO,
      estado: Estado.RECIBIDO, creadoEn: ahora, actualizadoEn: ahora,
      historial: [{ estado: Estado.RECIBIDO, usuarioId: clienteId, motivo: '', fecha: ahora }],
    });
  }

  /** Aplica una transición y deja rastro en el historial. */
  cambiarEstado(nuevo, actor, ahora, motivo = '') {
    const roles = TRANSICIONES[this.estado]?.[nuevo];
    if (!roles) throw new ErrorConflicto(`Un pedido en estado ${this.estado} no puede pasar a ${nuevo}.`);
    if (!roles.includes(actor.rol) || !this.esVisiblePara(actor)) throw new ErrorPermiso('Tu rol no puede hacer este cambio.');
    if (nuevo === Estado.EN_CAMINO) this.repartidorId = actor.id;
    this.estado = nuevo;
    this.actualizadoEn = ahora;
    this.historial.push({ estado: nuevo, usuarioId: actor.id, motivo: String(motivo ?? '').trim().slice(0, 200), fecha: ahora });
    return this;
  }

  esVisiblePara({ id, rol }) {
    if (rol === Rol.ADMIN || rol === Rol.COCINA) return true;
    if (rol === Rol.CLIENTE) return this.clienteId === id;
    if (rol === Rol.REPARTIDOR) return this.repartidorId === id || (this.estado === Estado.LISTO && !this.repartidorId);
    return false;
  }
}
