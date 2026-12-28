import express from 'express';
import { fileURLToPath } from 'node:url';
import * as errores from '../../dominio/errores.js';
import { CATEGORIAS } from '../../dominio/Producto.js';
import { Rol } from '../../dominio/Usuario.js';

const raiz = (r) => fileURLToPath(new URL(`../../../../${r}`, import.meta.url));
const CODIGOS = [
  [errores.ErrorValidacion, 400], [errores.ErrorNoAutenticado, 401], [errores.ErrorPermiso, 403],
  [errores.ErrorNoEncontrado, 404], [errores.ErrorConflicto, 409],
];

/** Adaptador de entrada HTTP: traduce peticiones REST a casos de uso. */
export function crearApp({ autenticacion, catalogo, pedidos, reportes, eventos }) {
  const app = express();
  const api = express.Router();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    // Los clientes de escritorio y móvil no comparten origen con la API. Se usa token en
    // cabecera (no cookies), por lo que permitir cualquier origen no expone la sesión.
    res.set({ 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH', 'X-Content-Type-Options': 'nosniff' });
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });
  app.use(express.json({ limit: '50kb' }));

  const manejar = (fn) => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);
  const identificar = (req, res, next) => autenticacion.identificar((req.get('Authorization') ?? '').replace(/^Bearer /, ''))
    .then((usuario) => { req.usuario = usuario; next(); }, next);
  const solo = (...roles) => [identificar, (req, res, next) =>
    next(roles.includes(req.usuario.rol) ? undefined : new errores.ErrorPermiso('No tienes permiso para esta acción.'))];

  // Límite de intentos de ingreso fallidos por dirección y correo
  const intentos = new Map();
  const VENTANA = 5 * 60e3;
  const ingresar = async (req, res) => {
    const llave = `${req.ip}|${String(req.body?.correo).toLowerCase()}`;
    const previo = intentos.get(llave);
    const registro = previo && previo.vence > Date.now() ? previo : { fallos: 0, vence: Date.now() + VENTANA };
    if (registro.fallos >= 5) return res.status(429).json({ error: 'Demasiados intentos. Espera cinco minutos.' });
    try {
      const sesion = await autenticacion.ingresar(req.body ?? {});
      intentos.delete(llave);
      res.json(sesion);
    } catch (e) {
      if (e instanceof errores.ErrorNoAutenticado) { registro.fallos++; intentos.set(llave, registro); }
      throw e;
    }
  };

  api.get('/salud', (req, res) => res.json({ servicio: 'comanda', estado: 'ok' }));

  api.post('/auth/registro', manejar(async (req, res) => {
    const { nombre, correo, telefono, clave } = req.body ?? {};   // el rol nunca se toma del cuerpo
    await autenticacion.registrar({ nombre, correo, telefono, clave });
    res.status(201).json(await autenticacion.ingresar({ correo, clave }));
  }));
  api.post('/auth/ingreso', manejar(ingresar));
  api.get('/auth/yo', identificar, (req, res) => res.json(req.usuario));

  api.get('/categorias', (req, res) => res.json(CATEGORIAS));
  api.get('/productos', manejar(async (req, res) => res.json(await catalogo.listar())));
  api.get('/productos/todos', solo(Rol.ADMIN), manejar(async (req, res) => res.json(await catalogo.listar({ incluirAgotados: true }))));
  api.post('/productos', solo(Rol.ADMIN), manejar(async (req, res) => res.status(201).json(await catalogo.crear(req.body))));
  api.put('/productos/:id', solo(Rol.ADMIN), manejar(async (req, res) => res.json(await catalogo.actualizar(Number(req.params.id), req.body))));

  api.get('/pedidos', identificar, manejar(async (req, res) => res.json(await pedidos.listar(req.usuario, { estado: req.query.estado?.toString() || undefined }))));
  api.post('/pedidos', identificar, manejar(async (req, res) => res.status(201).json(await pedidos.crear(req.usuario, req.body))));
  api.get('/pedidos/:id', identificar, manejar(async (req, res) => res.json(await pedidos.obtener(req.usuario, Number(req.params.id)))));
  api.patch('/pedidos/:id/estado', identificar, manejar(async (req, res) => res.json(await pedidos.cambiarEstado(req.usuario, Number(req.params.id), req.body))));

  api.get('/usuarios', solo(Rol.ADMIN), manejar(async (req, res) => res.json(await autenticacion.listarUsuarios())));
  api.post('/usuarios', solo(Rol.ADMIN), manejar(async (req, res) => res.status(201).json(await autenticacion.registrar(req.body, req.body.rol))));
  api.patch('/usuarios/:id', solo(Rol.ADMIN), manejar(async (req, res) => res.json(await autenticacion.cambiarActivo(Number(req.params.id), req.body.activo, req.usuario))));
  api.get('/reportes/resumen', solo(Rol.ADMIN), manejar(async (req, res) => res.json(await reportes.resumen(Number(req.query.dias ?? 7)))));

  // Canal en tiempo real (Server-Sent Events). Solo avisa qué cambió; el cliente vuelve a consultar.
  api.get('/eventos', identificar, (req, res) => {
    const { id, rol } = req.usuario;
    res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.flushHeaders();
    res.write(': conectado\n\n');
    const cancelar = eventos.suscribir((e) => {
      if (rol === Rol.CLIENTE && e.pedidoId && e.clienteId !== id) return;
      res.write(`data: ${JSON.stringify({ tipo: e.tipo, pedidoId: e.pedidoId, estado: e.estado })}\n\n`);
    });
    const latido = setInterval(() => res.write(': latido\n\n'), 20000);
    req.on('close', () => { clearInterval(latido); cancelar(); });
  });

  api.use((req, res) => res.status(404).json({ error: 'La ruta no existe.' }));
  app.use('/api/v1', api);
  app.use('/compartido', express.static(raiz('compartido')));
  app.use(express.static(raiz('web')));

  app.use((err, req, res, _next) => {
    const codigo = CODIGOS.find(([Tipo]) => err instanceof Tipo)?.[1] ?? (err.type?.startsWith('entity.') ? 400 : 500);
    if (codigo === 500) console.error(err);
    res.status(codigo).json({ error: codigo === 500 ? 'Error interno del servidor.' : err instanceof errores.ErrorDominio ? err.message : 'El cuerpo de la petición no es válido.' });
  });
  return app;
}
