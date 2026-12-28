import { Rol } from './dominio/Usuario.js';
import { Pedido } from './dominio/Pedido.js';

export const CLAVE_DEMO = 'Comanda2026';
const CUENTAS = [
  ['Andrea Rojas', 'admin@comanda.co', Rol.ADMIN], ['Cocina principal', 'cocina@comanda.co', Rol.COCINA],
  ['Mateo Restrepo', 'repartidor@comanda.co', Rol.REPARTIDOR], ['Laura Medina', 'cliente@comanda.co', Rol.CLIENTE],
];
const MENU = [
  ['Sánduche de pollo', 'Pollo desmechado, queso y vegetales en pan artesanal', 'Sánduches', 16000],
  ['Sánduche cubano', 'Cerdo, jamón, queso, pepinillos y mostaza', 'Sánduches', 18500],
  ['Sánduche vegetariano', 'Berenjena asada, queso campesino y pesto', 'Sánduches', 15000],
  ['Hamburguesa sencilla', '150 g de res, queso, tomate y lechuga', 'Hamburguesas', 17000],
  ['Hamburguesa doble', 'Doble carne, doble queso y tocineta', 'Hamburguesas', 24000],
  ['Papas a la francesa', 'Porción de 200 g', 'Acompañantes', 7000],
  ['Aros de cebolla', 'Ocho unidades con salsa de la casa', 'Acompañantes', 8500],
  ['Limonada natural', 'Vaso de 16 onzas', 'Bebidas', 6000],
  ['Gaseosa', 'Botella de 400 ml', 'Bebidas', 4500],
  ['Brownie', 'Chocolate con nueces', 'Postres', 7500],
];

/** Cuentas y menú iniciales; solo actúa con la base vacía. */
export async function sembrar({ usuarios }, { autenticacion, catalogo }) {
  if ((await usuarios.listar()).length) return false;
  for (const [nombre, correo, rol] of CUENTAS) await autenticacion.registrar({ nombre, correo, telefono: '3000000000', clave: CLAVE_DEMO }, rol);
  for (const [nombre, descripcion, categoria, precio] of MENU) await catalogo.crear({ nombre, descripcion, categoria, precio });
  return true;
}

/** Pedidos ficticios de los últimos siete días, para mostrar los reportes en la sustentación. */
export async function sembrarDemo({ usuarios, productos, pedidos }) {
  if ((await pedidos.listar()).length) return;
  const [cliente, cocina, moto] = await Promise.all(['cliente', 'cocina', 'repartidor'].map((c) => usuarios.buscarPorCorreo(`${c}@comanda.co`)));
  const menu = await productos.listar({ incluirAgotados: false });
  const barrios = ['Centro', 'Caldas', 'El Progreso', 'La Paz'];
  const crear = async (n, fecha, hasta) => {
    const t = (min) => new Date(fecha.getTime() + min * 60e3).toISOString();
    const lineas = [{ producto: menu[n % 5], cantidad: 1 + (n % 2) }, { producto: menu[5 + (n % 5)], cantidad: 1 }];
    let p = await pedidos.crear(Pedido.crear({ clienteId: cliente.id, lineas, ahora: t(0), entrega: {
      direccion: `Calle ${10 + n} # ${2 + (n % 6)}-${15 + n}`, barrio: barrios[n % 4], telefono: '3000000000',
      metodoPago: n % 3 ? 'EFECTIVO' : 'NEQUI', notas: n % 4 ? '' : 'Sin cebolla, por favor' } }));
    const pasos = [['EN_PREPARACION', cocina, 4], ['LISTO', cocina, 18], ['EN_CAMINO', moto, 22], ['ENTREGADO', moto, 38]];
    for (const [estado, actor, min] of pasos.slice(0, hasta)) {
      const antes = p.estado;
      p.cambiarEstado(estado, actor, t(min));
      await pedidos.guardarTransicion(p, antes);
    }
  };
  let n = 0;
  const ahora = Date.now();
  for (let dia = 6; dia >= 1; dia--) for (let i = 0; i < 2 + ((dia * 5) % 4); i++) await crear(n++, new Date(ahora - dia * 86400e3 - i * 3600e3), 4);
  for (const [min, hasta] of [[24, 2], [12, 1], [5, 0], [2, 0]]) await crear(n++, new Date(ahora - min * 60e3), hasta);
}
