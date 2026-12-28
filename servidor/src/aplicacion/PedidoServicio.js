import { ErrorConflicto, ErrorNoEncontrado, ErrorPermiso, ErrorValidacion } from '../dominio/errores.js';
import { Pedido } from '../dominio/Pedido.js';
import { Rol } from '../dominio/Usuario.js';

export class PedidoServicio {
  constructor({ pedidos, productos, eventos, reloj }) { Object.assign(this, { pedidos, productos, eventos, reloj }); }

  async crear(actor, { items, ...entrega }) {
    if (actor.rol !== Rol.CLIENTE) throw new ErrorPermiso('Solo los clientes pueden hacer pedidos.');
    if (!Array.isArray(items) || items.length > 50) throw new ErrorValidacion('La lista de productos no es válida.');
    const lineas = [];
    for (const item of items) {
      const { productoId, cantidad } = item ?? {};
      const producto = await this.productos.buscarPorId(Number(productoId));
      if (!producto) throw new ErrorNoEncontrado('Uno de los productos ya no existe.');
      lineas.push({ producto, cantidad });
    }
    const pedido = Pedido.crear({ clienteId: actor.id, lineas, entrega, ahora: this.reloj() });
    const guardado = await this.pedidos.crear(pedido);
    this.#avisar('pedido.creado', guardado);
    return guardado;
  }

  async listar(actor, { estado } = {}) {
    const todos = await this.pedidos.listar({ estado, clienteId: actor.rol === Rol.CLIENTE ? actor.id : undefined });
    return todos.filter((p) => p.esVisiblePara(actor));
  }

  async obtener(actor, id) {
    const pedido = await this.pedidos.buscarPorId(id);
    if (!pedido || !pedido.esVisiblePara(actor)) throw new ErrorNoEncontrado('El pedido no existe.');
    return pedido;
  }

  async cambiarEstado(actor, id, { estado, motivo }) {
    const pedido = await this.pedidos.buscarPorId(id);
    if (!pedido) throw new ErrorNoEncontrado('El pedido no existe.');
    const anterior = pedido.estado;
    pedido.cambiarEstado(estado, actor, this.reloj(), motivo);
    // Bloqueo optimista: si otra persona cambió el pedido antes, no se sobrescribe.
    if (!await this.pedidos.guardarTransicion(pedido, anterior)) throw new ErrorConflicto('Otra persona ya cambió este pedido. Actualiza la pantalla.');
    this.#avisar('pedido.actualizado', pedido);
    return this.pedidos.buscarPorId(id);
  }

  #avisar(tipo, { id, estado, clienteId, repartidorId }) {
    this.eventos.publicar({ tipo, pedidoId: id, estado, clienteId, repartidorId });
  }
}
