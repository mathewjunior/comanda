import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Pedido } from '../src/dominio/Pedido.js';
import { ErrorConflicto, ErrorPermiso, ErrorValidacion } from '../src/dominio/errores.js';

const producto = { id: 1, nombre: 'Sánduche', precio: 16000, disponible: true };
const entrega = { direccion: 'Calle 10 # 2-15', barrio: 'Centro', telefono: '3000000000', metodoPago: 'EFECTIVO' };
const nuevo = (extra = {}) => Pedido.crear({ clienteId: 7, lineas: [{ producto, cantidad: 2 }], entrega, ahora: 't0', ...extra });
const cocina = { id: 2, rol: 'COCINA' }, moto = { id: 3, rol: 'REPARTIDOR' }, cliente = { id: 7, rol: 'CLIENTE' };

test('calcula subtotal, domicilio y total', () => {
  const p = nuevo();
  assert.deepEqual([p.subtotal, p.domicilio, p.total, p.estado], [32000, 4000, 36000, 'RECIBIDO']);
});
test('rechaza pedidos vacíos, cantidades inválidas y productos agotados', () => {
  assert.throws(() => nuevo({ lineas: [] }), ErrorValidacion);
  assert.throws(() => nuevo({ lineas: [{ producto, cantidad: 0 }] }), ErrorValidacion);
  assert.throws(() => nuevo({ lineas: [{ producto: { ...producto, disponible: false }, cantidad: 1 }] }), ErrorConflicto);
});
test('recorre el ciclo completo y guarda el historial', () => {
  const p = nuevo();
  p.cambiarEstado('EN_PREPARACION', cocina, 't1').cambiarEstado('LISTO', cocina, 't2')
    .cambiarEstado('EN_CAMINO', moto, 't3').cambiarEstado('ENTREGADO', moto, 't4');
  assert.equal(p.repartidorId, 3);
  assert.equal(p.historial.length, 5);
});
test('no permite saltar estados ni actuar con un rol sin permiso', () => {
  assert.throws(() => nuevo().cambiarEstado('ENTREGADO', moto, 't1'), ErrorConflicto);
  assert.throws(() => nuevo().cambiarEstado('EN_PREPARACION', cliente, 't1'), ErrorPermiso);
});
test('el cliente solo cancela su propio pedido y antes de la preparación', () => {
  assert.equal(nuevo().cambiarEstado('CANCELADO', cliente, 't1').estado, 'CANCELADO');
  assert.throws(() => nuevo().cambiarEstado('CANCELADO', { id: 99, rol: 'CLIENTE' }, 't1'), ErrorPermiso);
  assert.throws(() => nuevo().cambiarEstado('EN_PREPARACION', cocina, 't1').cambiarEstado('CANCELADO', cliente, 't2'), ErrorPermiso);
});
