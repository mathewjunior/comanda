import { ErrorNoEncontrado } from '../dominio/errores.js';
import { validarProducto } from '../dominio/Producto.js';

export class CatalogoServicio {
  constructor({ productos, eventos }) { Object.assign(this, { productos, eventos }); }

  listar({ incluirAgotados = false } = {}) { return this.productos.listar({ incluirAgotados }); }

  async crear(datos) {
    const producto = await this.productos.crear(validarProducto(datos));
    this.eventos.publicar({ tipo: 'menu.actualizado', productoId: producto.id });
    return producto;
  }

  async actualizar(id, cambios) {
    const actual = await this.productos.buscarPorId(id);
    if (!actual) throw new ErrorNoEncontrado('El producto no existe.');
    const producto = await this.productos.actualizar(id, validarProducto({ ...actual, ...cambios }));
    this.eventos.publicar({ tipo: 'menu.actualizado', productoId: id });
    return producto;
  }
}
