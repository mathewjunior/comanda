const aUsuario = (f) => f && ({
  id: f.id, nombre: f.nombre, correo: f.correo, telefono: f.telefono, claveHash: f.clave_hash,
  rol: f.rol, activo: Boolean(f.activo), creadoEn: f.creado_en,
});

export class UsuariosSqlite {
  constructor(db) { this.db = db; }
  async crear(u) {
    const { lastInsertRowid } = this.db.prepare(
      'INSERT INTO usuarios (nombre, correo, telefono, clave_hash, rol, activo, creado_en) VALUES (?,?,?,?,?,?,?)',
    ).run(u.nombre, u.correo, u.telefono, u.claveHash, u.rol, u.activo ? 1 : 0, u.creadoEn);
    return this.buscarPorId(Number(lastInsertRowid));
  }
  async buscarPorId(id) { return aUsuario(this.db.prepare('SELECT * FROM usuarios WHERE id = ?').get(id ?? null)); }
  async buscarPorCorreo(correo) { return aUsuario(this.db.prepare('SELECT * FROM usuarios WHERE correo = ?').get(correo)); }
  async listar() { return this.db.prepare('SELECT * FROM usuarios ORDER BY rol, nombre').all().map(aUsuario); }
  async cambiarActivo(id, activo) { this.db.prepare('UPDATE usuarios SET activo = ? WHERE id = ?').run(activo ? 1 : 0, id); }
}
