import { Pedido } from '../../../dominio/Pedido.js';
import { enTransaccion } from './conexion.js';

const CONSULTA = `SELECT p.*, c.nombre AS cliente, r.nombre AS repartidor FROM pedidos p
  JOIN usuarios c ON c.id = p.cliente_id LEFT JOIN usuarios r ON r.id = p.repartidor_id`;

export class PedidosSqlite {
  constructor(db) { this.db = db; }

  #armar(f) {
    if (!f) return undefined;
    return new Pedido({
      id: f.id, clienteId: f.cliente_id, cliente: f.cliente, repartidorId: f.repartidor_id, repartidor: f.repartidor,
      estado: f.estado, direccion: f.direccion, barrio: f.barrio, telefono: f.telefono, notas: f.notas,
      metodoPago: f.metodo_pago, subtotal: f.subtotal, domicilio: f.domicilio, total: f.total,
      creadoEn: f.creado_en, actualizadoEn: f.actualizado_en,
      items: this.db.prepare('SELECT producto_id AS productoId, nombre, precio, cantidad FROM pedido_items WHERE pedido_id = ? ORDER BY id').all(f.id),
      historial: this.db.prepare(`SELECT h.estado, h.usuario_id AS usuarioId, u.nombre AS usuario, h.motivo, h.fecha
        FROM pedido_historial h JOIN usuarios u ON u.id = h.usuario_id WHERE h.pedido_id = ? ORDER BY h.id`).all(f.id),
    });
  }

  #anotar(id, h) {
    this.db.prepare('INSERT INTO pedido_historial (pedido_id, estado, usuario_id, motivo, fecha) VALUES (?,?,?,?,?)')
      .run(id, h.estado, h.usuarioId, h.motivo, h.fecha);
  }

  async crear(p) {
    const id = enTransaccion(this.db, () => {
      const nuevo = Number(this.db.prepare(`INSERT INTO pedidos (cliente_id, repartidor_id, estado, direccion, barrio, telefono, notas,
        metodo_pago, subtotal, domicilio, total, creado_en, actualizado_en) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`)
        .run(p.clienteId, p.repartidorId, p.estado, p.direccion, p.barrio, p.telefono, p.notas, p.metodoPago,
          p.subtotal, p.domicilio, p.total, p.creadoEn, p.actualizadoEn).lastInsertRowid);
      const item = this.db.prepare('INSERT INTO pedido_items (pedido_id, producto_id, nombre, precio, cantidad) VALUES (?,?,?,?,?)');
      for (const i of p.items) item.run(nuevo, i.productoId, i.nombre, i.precio, i.cantidad);
      for (const h of p.historial) this.#anotar(nuevo, h);
      return nuevo;
    });
    return this.buscarPorId(id);
  }

  async buscarPorId(id) { return this.#armar(this.db.prepare(`${CONSULTA} WHERE p.id = ?`).get(id)); }

  async listar({ estado, clienteId } = {}) {
    return this.db.prepare(`${CONSULTA} WHERE (?1 IS NULL OR p.estado = ?1) AND (?2 IS NULL OR p.cliente_id = ?2)
      ORDER BY p.id DESC LIMIT 200`).all(estado ?? null, clienteId ?? null).map((f) => this.#armar(f));
  }

  /** Devuelve false si el estado en la base ya no es el esperado. */
  async guardarTransicion(p, estadoAnterior) {
    return enTransaccion(this.db, () => {
      const { changes } = this.db.prepare(
        'UPDATE pedidos SET estado = ?, repartidor_id = ?, actualizado_en = ? WHERE id = ? AND estado = ?',
      ).run(p.estado, p.repartidorId, p.actualizadoEn, p.id, estadoAnterior);
      if (Number(changes) !== 1) return false;
      this.#anotar(p.id, p.historial.at(-1));
      return true;
    });
  }

  async resumenVentas(desde) {
    const dia = "date(p.creado_en, '-5 hours')";
    return {
      porDia: this.db.prepare(`SELECT ${dia} AS fecha, SUM(p.total) AS ventas, COUNT(*) AS pedidos FROM pedidos p
        WHERE p.estado = 'ENTREGADO' AND ${dia} >= ? GROUP BY 1 ORDER BY 1`).all(desde),
      masVendidos: this.db.prepare(`SELECT i.nombre, SUM(i.cantidad) AS unidades FROM pedido_items i JOIN pedidos p ON p.id = i.pedido_id
        WHERE p.estado = 'ENTREGADO' AND ${dia} >= ? GROUP BY i.nombre ORDER BY unidades DESC, i.nombre LIMIT 5`).all(desde),
      porEstado: this.db.prepare(`SELECT p.estado, COUNT(*) AS cantidad FROM pedidos p WHERE ${dia} >= ? GROUP BY p.estado`).all(desde),
    };
  }
}
