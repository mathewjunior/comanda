import { Pedido } from '../../../dominio/Pedido.js';

// Adaptadores en memoria: demuestran que la persistencia se puede reemplazar
// y permiten probar la lógica sin base de datos.
const copiar = (x) => x && structuredClone({ ...x });

export class UsuariosMemoria {
  #datos = [];
  async crear(u) { const n = { ...u, id: this.#datos.length + 1 }; this.#datos.push(n); return copiar(n); }
  async buscarPorId(id) { return copiar(this.#datos.find((u) => u.id === id)); }
  async buscarPorCorreo(correo) { return copiar(this.#datos.find((u) => u.correo === correo)); }
  async listar() { return this.#datos.map(copiar); }
  async cambiarActivo(id, activo) { this.#datos.find((u) => u.id === id).activo = activo; }
}

export class ProductosMemoria {
  #datos = [];
  async crear(p) { const n = { ...p, id: this.#datos.length + 1 }; this.#datos.push(n); return copiar(n); }
  async buscarPorId(id) { return copiar(this.#datos.find((p) => p.id === id)); }
  async listar({ incluirAgotados }) { return this.#datos.filter((p) => incluirAgotados || p.disponible).map(copiar); }
  async actualizar(id, cambios) { return copiar(Object.assign(this.#datos.find((p) => p.id === id), cambios)); }
}

export class PedidosMemoria {
  #datos = [];
  #armar(p) { return p && new Pedido(copiar(p)); }
  async crear(p) { const n = { ...copiar(p), id: this.#datos.length + 1 }; this.#datos.push(n); return this.#armar(n); }
  async buscarPorId(id) { return this.#armar(this.#datos.find((p) => p.id === id)); }
  async listar({ estado, clienteId } = {}) {
    return this.#datos.filter((p) => (!estado || p.estado === estado) && (!clienteId || p.clienteId === clienteId)).map((p) => this.#armar(p)).reverse();
  }
  async guardarTransicion(p, anterior) {
    const actual = this.#datos.find((x) => x.id === p.id);
    if (actual.estado !== anterior) return false;
    Object.assign(actual, copiar(p));
    return true;
  }
  async resumenVentas() { return { porDia: [], masVendidos: [], porEstado: [] }; }
}
