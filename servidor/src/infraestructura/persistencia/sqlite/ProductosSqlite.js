const aProducto = (f) => f && ({ ...f, disponible: Boolean(f.disponible) });

export class ProductosSqlite {
  constructor(db) { this.db = db; }
  async crear(p) {
    const { lastInsertRowid } = this.db.prepare(
      'INSERT INTO productos (nombre, descripcion, categoria, precio, disponible) VALUES (?,?,?,?,?)',
    ).run(p.nombre, p.descripcion, p.categoria, p.precio, p.disponible ? 1 : 0);
    return this.buscarPorId(Number(lastInsertRowid));
  }
  async buscarPorId(id) { return aProducto(this.db.prepare('SELECT * FROM productos WHERE id = ?').get(id)); }
  async listar({ incluirAgotados }) {
    return this.db.prepare(`SELECT * FROM productos ${incluirAgotados ? '' : 'WHERE disponible = 1'} ORDER BY id`).all().map(aProducto);
  }
  async actualizar(id, p) {
    this.db.prepare('UPDATE productos SET nombre=?, descripcion=?, categoria=?, precio=?, disponible=? WHERE id=?')
      .run(p.nombre, p.descripcion, p.categoria, p.precio, p.disponible ? 1 : 0, id);
    return this.buscarPorId(id);
  }
}
