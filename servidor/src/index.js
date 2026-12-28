import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';
import { crearServicios } from './contenedor.js';
import { crearApp } from './infraestructura/http/app.js';
import { BusEventosMemoria } from './infraestructura/eventos/BusEventosMemoria.js';
import { abrirBaseDatos } from './infraestructura/persistencia/sqlite/conexion.js';
import { PedidosSqlite } from './infraestructura/persistencia/sqlite/PedidosSqlite.js';
import { ProductosSqlite } from './infraestructura/persistencia/sqlite/ProductosSqlite.js';
import { UsuariosSqlite } from './infraestructura/persistencia/sqlite/UsuariosSqlite.js';
import { CifradorScrypt } from './infraestructura/seguridad/CifradorScrypt.js';
import { GestorTokensJwt } from './infraestructura/seguridad/GestorTokensJwt.js';
import { CLAVE_DEMO, sembrar, sembrarDemo } from './semilla.js';

const carpeta = process.env.COMANDA_DATOS ?? fileURLToPath(new URL('../datos', import.meta.url));
mkdirSync(carpeta, { recursive: true });

function leerSecreto() {
  if (process.env.JWT_SECRETO) return process.env.JWT_SECRETO;
  const ruta = `${carpeta}/secreto.txt`;
  if (!existsSync(ruta)) writeFileSync(ruta, randomBytes(48).toString('hex'), { mode: 0o600 });
  return readFileSync(ruta, 'utf8');
}

const db = abrirBaseDatos(`${carpeta}/comanda.db`);
const adaptadores = {
  usuarios: new UsuariosSqlite(db), productos: new ProductosSqlite(db), pedidos: new PedidosSqlite(db),
  cifrador: new CifradorScrypt(), tokens: new GestorTokensJwt(leerSecreto()), eventos: new BusEventosMemoria(),
};
const servicios = crearServicios(adaptadores);
if (await sembrar(adaptadores, servicios)) console.log(`Base de datos creada. Clave de las cuentas de prueba: ${CLAVE_DEMO}`);
if (process.argv.includes('--demo')) await sembrarDemo(adaptadores);

const puerto = Number(process.env.PORT ?? 3000);
crearApp(servicios).listen(puerto, () => {
  console.log(`Comanda en http://localhost:${puerto}`);
  for (const red of Object.values(networkInterfaces()).flat()) {
    if (red.family === 'IPv4' && !red.internal) console.log(`  Desde el celular (misma red wifi): http://${red.address}:${puerto}`);
  }
});
