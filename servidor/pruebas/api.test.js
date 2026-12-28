import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { crearServicios } from '../src/contenedor.js';
import { crearApp } from '../src/infraestructura/http/app.js';
import { BusEventosMemoria } from '../src/infraestructura/eventos/BusEventosMemoria.js';
import { abrirBaseDatos } from '../src/infraestructura/persistencia/sqlite/conexion.js';
import { PedidosSqlite } from '../src/infraestructura/persistencia/sqlite/PedidosSqlite.js';
import { ProductosSqlite } from '../src/infraestructura/persistencia/sqlite/ProductosSqlite.js';
import { UsuariosSqlite } from '../src/infraestructura/persistencia/sqlite/UsuariosSqlite.js';
import * as memoria from '../src/infraestructura/persistencia/memoria/repositoriosMemoria.js';
import { CifradorScrypt } from '../src/infraestructura/seguridad/CifradorScrypt.js';
import { GestorTokensJwt } from '../src/infraestructura/seguridad/GestorTokensJwt.js';
import { CLAVE_DEMO, sembrar } from '../src/semilla.js';

const persistencias = {
  sqlite: () => { const db = abrirBaseDatos(':memory:'); return { usuarios: new UsuariosSqlite(db), productos: new ProductosSqlite(db), pedidos: new PedidosSqlite(db) }; },
  memoria: () => ({ usuarios: new memoria.UsuariosMemoria(), productos: new memoria.ProductosMemoria(), pedidos: new memoria.PedidosMemoria() }),
};

// La misma batería corre sobre los dos adaptadores: el núcleo no distingue cuál está conectado.
for (const [nombre, crear] of Object.entries(persistencias)) {
  describe(`API con persistencia ${nombre}`, () => {
    let servidor, base;
    const t = {};
    const pedir = async (metodo, ruta, { token, cuerpo } = {}) => {
      const r = await fetch(base + ruta, { method: metodo, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) }, body: cuerpo && JSON.stringify(cuerpo) });
      return { codigo: r.status, datos: await r.json() };
    };
    const entrega = { direccion: 'Calle 10 # 2-15', barrio: 'Centro', telefono: '3000000000', metodoPago: 'NEQUI' };
    const pedidoNuevo = async () => (await pedir('POST', '/pedidos', { token: t.cliente, cuerpo: { ...entrega, items: [{ productoId: 1, cantidad: 2, precio: 1 }] } })).datos;
    const mover = (id, estado, quien) => pedir('PATCH', `/pedidos/${id}/estado`, { token: t[quien], cuerpo: { estado } });

    before(async () => {
      const adaptadores = { ...crear(), cifrador: new CifradorScrypt(), tokens: new GestorTokensJwt('prueba'), eventos: new BusEventosMemoria() };
      const servicios = crearServicios(adaptadores);
      await sembrar(adaptadores, servicios);
      servidor = crearApp(servicios).listen(0);
      await new Promise((ok) => servidor.once('listening', ok));
      base = `http://127.0.0.1:${servidor.address().port}/api/v1`;
      for (const c of ['admin', 'cocina', 'repartidor', 'cliente']) t[c] = (await pedir('POST', '/auth/ingreso', { cuerpo: { correo: `${c}@comanda.co`, clave: CLAVE_DEMO } })).datos.token;
    });
    after(() => { servidor.closeAllConnections(); servidor.close(); });

    test('exige sesión y respeta los roles', async () => {
      assert.equal((await pedir('GET', '/pedidos')).codigo, 401);
      assert.equal((await pedir('GET', '/usuarios', { token: t.cliente })).codigo, 403);
      assert.equal((await pedir('POST', '/productos', { token: t.cocina, cuerpo: {} })).codigo, 403);
    });
    test('el registro ignora un rol enviado por el usuario', async () => {
      const r = await pedir('POST', '/auth/registro', { cuerpo: { nombre: 'Intruso Uno', correo: 'x@x.co', clave: '12345678', rol: 'ADMIN' } });
      assert.equal(r.codigo, 201);
      assert.equal(r.datos.usuario.rol, 'CLIENTE');
      assert.equal(r.datos.usuario.claveHash, undefined);
    });
    test('usa el precio del catálogo y no el que manda el cliente', async () => assert.equal((await pedidoNuevo()).total, 36000));
    test('un pedido recorre cocina y reparto', async () => {
      const { id } = await pedidoNuevo();
      for (const [e, q] of [['EN_PREPARACION', 'cocina'], ['LISTO', 'cocina'], ['EN_CAMINO', 'repartidor'], ['ENTREGADO', 'repartidor']]) assert.equal((await mover(id, e, q)).codigo, 200);
      const { datos } = await pedir('GET', `/pedidos/${id}`, { token: t.cliente });
      assert.equal(datos.historial.length, 5);
      assert.equal((await mover(id, 'CANCELADO', 'admin')).codigo, 409);
    });
    test('dos personas no pueden tomar el mismo pedido', async () => {
      const { id } = await pedidoNuevo();
      const codigos = (await Promise.all([mover(id, 'EN_PREPARACION', 'cocina'), mover(id, 'EN_PREPARACION', 'admin')])).map((r) => r.codigo).sort();
      assert.deepEqual(codigos, [200, 409]);
    });
    test('un cliente no ve pedidos ajenos', async () => {
      const { id } = await pedidoNuevo();
      const otro = (await pedir('POST', '/auth/registro', { cuerpo: { nombre: 'Otro Cliente', correo: 'otro@x.co', clave: '12345678' } })).datos.token;
      assert.equal((await pedir('GET', `/pedidos/${id}`, { token: otro })).codigo, 404);
    });
    test('avisa en tiempo real al crear un pedido', async () => {
      const control = new AbortController();
      const r = await fetch(`${base}/eventos`, { headers: { Authorization: `Bearer ${t.cocina}` }, signal: control.signal });
      const lector = r.body.pipeThrough(new TextDecoderStream()).getReader();
      await lector.read();
      const { id } = await pedidoNuevo();
      const { value } = await lector.read();
      assert.match(value, new RegExp(`"pedido.creado","pedidoId":${id}`));
      control.abort();
    });
    test('desactivar una cuenta corta su sesión', async () => {
      const nuevo = (await pedir('POST', '/usuarios', { token: t.admin, cuerpo: { nombre: 'Cocina Dos', correo: 'c2@x.co', clave: '12345678', rol: 'COCINA' } })).datos;
      const { token } = (await pedir('POST', '/auth/ingreso', { cuerpo: { correo: 'c2@x.co', clave: '12345678' } })).datos;
      await pedir('PATCH', `/usuarios/${nuevo.id}`, { token: t.admin, cuerpo: { activo: false } });
      assert.equal((await pedir('GET', '/pedidos', { token })).codigo, 401);
    });
    test('bloquea el ingreso tras cinco fallos', async () => {
      const intento = () => pedir('POST', '/auth/ingreso', { cuerpo: { correo: 'fuerza@bruta.co', clave: 'x' } });
      for (let i = 0; i < 5; i++) assert.equal((await intento()).codigo, 401);
      assert.equal((await intento()).codigo, 429);
    });
  });
}
