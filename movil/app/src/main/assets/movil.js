/* App móvil: el cliente pide y sigue su pedido; el repartidor toma y entrega. */
const $ = (s, r = document) => r.querySelector(s);
const F = Formato, { esc } = F;
const vista = $('#vista');
const api = new ClienteApi({ prefijo: 'comanda.movil', alCerrarSesion: () => iniciar() });
const PASOS = ['RECIBIDO', 'EN_PREPARACION', 'LISTO', 'EN_CAMINO', 'ENTREGADO'];
const COSTO_DOMICILIO = 4000;   // solo para mostrar; el total oficial lo calcula el servidor
let menu = [], carrito = new Map(api.leer('carrito') ?? []), registrando = false, turno = 0;

function avisar(texto) {
  const caja = $('#aviso');
  caja.textContent = texto; caja.hidden = false;
  clearTimeout(avisar.t); avisar.t = setTimeout(() => { caja.hidden = true; }, 3500);
}
const esRepartidor = () => api.usuario?.rol === 'REPARTIDOR';
const unidades = () => [...carrito.values()].reduce((s, n) => s + n, 0);
const enCarrito = () => menu.filter((p) => carrito.has(p.id)).map((p) => ({ ...p, cantidad: carrito.get(p.id) }));
const cantidad = (p) => `<div class="cantidad">${carrito.has(p.id) ? `<button data-menos="${p.id}" aria-label="Quitar ${esc(p.nombre)}">−</button><span>${carrito.get(p.id)}</span>` : ''}<button class="mas" data-mas="${p.id}" aria-label="Agregar ${esc(p.nombre)}">+</button></div>`;

const vistas = {
  acceso: () => `<section class="acceso"><form id="form-acceso"><h1 class="marca">Comanda</h1><p class="suave">${registrando ? 'Crea tu cuenta para pedir' : 'Pide a domicilio o ingresa como repartidor'}</p>
    ${registrando ? '<label class="campo">Nombre<input name="nombre" autocomplete="name" required minlength="3"></label><label class="campo">Teléfono<input name="telefono" type="tel" autocomplete="tel" required minlength="7"></label>' : ''}
    <label class="campo">Correo<input name="correo" type="email" autocomplete="username" required></label>
    <label class="campo">Clave<input name="clave" type="password" minlength="8" autocomplete="${registrando ? 'new-password' : 'current-password'}" required></label>
    <details ${api.leer("servidor") ? "" : "open"}><summary>Dirección del servidor</summary><label class="campo"><span class="suave">Aparece en la consola del servidor</span><input name="servidor" required placeholder="192.168.1.10:3000" value="${esc(api.servidor)}"></label></details>
    <p class="error" role="alert" hidden></p><button class="boton principal">${registrando ? 'Crear cuenta' : 'Ingresar'}</button>
    <button type="button" class="enlace" id="alternar">${registrando ? 'Ya tengo cuenta' : 'Crear una cuenta'}</button></form></section>`,

  async menu() {
    menu = await api.productos();
    for (const id of [...carrito.keys()]) if (!menu.some((p) => p.id === id)) carrito.delete(id);
    return dibujarMenu();
  },
  async carrito() {
    menu = await api.productos();
    return dibujarCarrito();
  },
  async pedidos() {
    const lista = await api.pedidos();
    return `<h1>Mis pedidos</h1>${lista.map((p) => `<article class="tarjeta"><div class="entre"><b>Pedido n.º ${p.id}</b><span class="etiqueta ${p.estado}">${F.estado[p.estado]}</span></div>
      ${p.estado === 'CANCELADO' ? '' : `<div class="pasos" role="img" aria-label="Paso ${PASOS.indexOf(p.estado) + 1} de 5">${PASOS.map((_, i) => `<i class="${i <= PASOS.indexOf(p.estado) ? 'hecho' : ''}"></i>`).join('')}</div>`}
      <p>${p.items.map((i) => `${i.cantidad} × ${esc(i.nombre)}`).join('<br>')}</p>${p.repartidor && p.estado === 'EN_CAMINO' ? `<p><b>${esc(p.repartidor)}</b> lleva tu pedido.</p>` : ''}
      <div class="entre"><span class="suave">${F.fechaHora(p.creadoEn)}</span><b>${F.pesos(p.total)}</b></div>
      ${p.estado === 'RECIBIDO' ? `<button class="boton peligro" data-id="${p.id}" data-estado="CANCELADO">Cancelar pedido</button>` : ''}</article>`).join('') || '<p class="suave">Todavía no has hecho pedidos. Elige algo en el menú.</p>'}`;
  },
  async disponibles() { return dibujarEntregas('Por recoger', (await api.pedidos('LISTO')), 'No hay pedidos listos. Te avisamos cuando salga uno.'); },
  async entregas() { return dibujarEntregas('Mis entregas', (await api.pedidos('EN_CAMINO')), 'No llevas pedidos en este momento.'); },
};

function dibujarMenu() {
  const grupos = [...new Set(menu.map((p) => p.categoria))];
  return `<h1>¿Qué vas a pedir?</h1>${grupos.map((g) => `<h2>${esc(g)}</h2><section class="grupo">${menu.filter((p) => p.categoria === g).map((p) => `<div class="fila"><div><b>${esc(p.nombre)}</b><br><span class="suave">${esc(p.descripcion)}</span><br>${F.pesos(p.precio)}</div>${cantidad(p)}</div>`).join('')}</section>`).join('')}
    ${unidades() ? '<a class="boton principal" href="#carrito">Ver el carrito</a>' : ''}`;
}
function dibujarCarrito() {
  const items = enCarrito(), subtotal = items.reduce((s, i) => s + i.precio * i.cantidad, 0), d = api.leer('entrega') ?? {};
  if (!items.length) return '<h1>Carrito</h1><p class="suave">Está vacío.</p><a class="boton principal" href="#menu">Ir al menú</a>';
  return `<h1>Carrito</h1><section class="grupo">${items.map((p) => `<div class="fila"><div><b>${esc(p.nombre)}</b><br>${F.pesos(p.precio * p.cantidad)}</div>${cantidad(p)}</div>`).join('')}</section>
    <section class="tarjeta"><div class="entre"><span>Productos</span><span>${F.pesos(subtotal)}</span></div><div class="entre"><span>Domicilio</span><span>${F.pesos(COSTO_DOMICILIO)}</span></div><div class="entre"><b>Total</b><b>${F.pesos(subtotal + COSTO_DOMICILIO)}</b></div></section>
    <form class="pedido" id="form-pedido"><h2>Entrega</h2>
      <label class="campo">Dirección<input name="direccion" required minlength="5" maxlength="120" value="${esc(d.direccion)}"></label>
      <label class="campo">Barrio<input name="barrio" required minlength="3" maxlength="60" value="${esc(d.barrio)}"></label>
      <label class="campo">Teléfono<input name="telefono" type="tel" required minlength="7" maxlength="15" value="${esc(d.telefono ?? api.usuario.telefono)}"></label>
      <label class="campo">Pago contra entrega<select name="metodoPago"><option value="EFECTIVO">Efectivo</option><option value="NEQUI">Nequi</option></select></label>
      <label class="campo">Notas para la cocina (opcional)<textarea name="notas" rows="2" maxlength="200"></textarea></label>
      <p class="error" role="alert" hidden></p><button class="boton principal">Hacer pedido</button></form>`;
}
function dibujarEntregas(titulo, lista, vacio) {
  return `<h1>${titulo}</h1>${lista.map((p) => `<article class="tarjeta"><div class="entre"><b>Pedido n.º ${p.id}</b><span class="suave">hace ${F.minutos(p.creadoEn)} min</span></div>
    <p><b>${esc(p.direccion)}</b><br>${esc(p.barrio)}, ${esc(p.cliente)}</p><p>${p.items.map((i) => `${i.cantidad} × ${esc(i.nombre)}`).join('<br>')}</p>
    <div class="entre"><span>Cobrar en ${F.pago[p.metodoPago]}</span><b>${F.pesos(p.total)}</b></div>
    ${p.estado === 'LISTO' ? `<button class="boton principal" data-id="${p.id}" data-estado="EN_CAMINO">Tomar pedido</button>` : `<div class="botones"><a class="boton" href="tel:${esc(p.telefono)}">Llamar</a><a class="boton" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.direccion}, ${p.barrio}`)}">Ver mapa</a></div><button class="boton principal" data-id="${p.id}" data-estado="ENTREGADO">Marcar entregado</button>`}</article>`).join('') || `<p class="suave">${vacio}</p>`}`;
}

function pestanas(actual) {
  const n = unidades();
  const lista = esRepartidor() ? [['disponibles', 'Por recoger'], ['entregas', 'Mis entregas']] : [['menu', 'Menú'], ['carrito', `Carrito ${n ? `<b>${n}</b>` : ''}`], ['pedidos', 'Mis pedidos']];
  $('#pestanas').innerHTML = lista.map(([h, t]) => `<a href="#${h}" ${h === actual ? 'aria-current="page"' : ''}>${t}</a>`).join('');
  return lista.map(([h]) => h);
}
async function navegar() {
  const mio = ++turno, dentro = Boolean(api.usuario);
  $('#cabeza').hidden = $('#pestanas').hidden = !dentro;
  if (!dentro) { vista.innerHTML = vistas.acceso(); return; }
  const permitidas = pestanas(location.hash.slice(1));
  if (!permitidas.includes(location.hash.slice(1))) { location.replace(`#${permitidas[0]}`); return; }
  const actual = location.hash.slice(1);
  try {
    const html = await vistas[actual]();
    if (mio === turno) { vista.innerHTML = html; pestanas(actual); }
  } catch (e) {
    if (mio === turno && api.usuario) vista.innerHTML = `<p class="error">${esc(e.message)}</p><button class="boton" id="reintentar">Reintentar</button>`;
  }
}
function iniciar() {
  navegar();
  if (!api.usuario) return;
  api.conectar((e) => {
    if (esRepartidor() && e.estado === 'LISTO') avisar(`El pedido n.º ${e.pedidoId} está listo para recoger`);
    if (!esRepartidor() && e.tipo === 'pedido.actualizado') avisar(`Pedido n.º ${e.pedidoId}: ${F.estado[e.estado].toLowerCase()}`);
    if (!['#carrito', '#menu'].includes(location.hash)) navegar();   // no interrumpe a quien está pidiendo
  });
}

document.addEventListener('click', async (ev) => {
  const b = ev.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (b.id === 'salir') { carrito.clear(); api.guardar('carrito', []); api.guardar('entrega', null); api.salir(); }
  if (b.id === 'reintentar') navegar();
  if (b.id === 'alternar') { registrando = !registrando; navegar(); }
  if (d.mas || d.menos) {
    const id = Number(d.mas ?? d.menos), n = Math.min(20, (carrito.get(id) ?? 0) + (d.mas ? 1 : -1));
    if (n > 0) carrito.set(id, n); else carrito.delete(id);
    api.guardar('carrito', [...carrito]);
    const form = $('#form-pedido'), escrito = form && Object.fromEntries(new FormData(form));
    vista.innerHTML = location.hash === '#carrito' ? dibujarCarrito() : dibujarMenu();
    if (escrito && $('#form-pedido')) for (const [k, v] of Object.entries(escrito)) $('#form-pedido').elements[k].value = v;
    pestanas(location.hash.slice(1));
  }
  if (d.estado) {
    if (d.estado === 'CANCELADO' && !confirm('¿Cancelar este pedido?')) return;
    b.disabled = true;
    try { await api.cambiarEstado(Number(d.id), d.estado); if (d.estado === 'EN_CAMINO') location.hash = '#entregas'; } catch (e) { avisar(e.message); }
    navegar();
  }
});
document.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const datos = Object.fromEntries(new FormData(ev.target)), error = $('.error', ev.target), boton = $('.principal', ev.target);
  error.hidden = true; boton.disabled = true;
  try {
    if (ev.target.id === 'form-acceso') {
      api.usarServidor(datos.servidor);
      const u = await (registrando ? api.registrar(datos) : api.ingresar(datos.correo, datos.clave));
      if (!['CLIENTE', 'REPARTIDOR'].includes(u.rol)) { api.sesion = null; api.guardar('sesion', null); throw new Error('Esta app es para clientes y repartidores.'); }
      registrando = false; iniciar();
    } else {
      const p = await api.crearPedido({ ...datos, items: [...carrito].map(([productoId, n]) => ({ productoId, cantidad: n })) });
      const { direccion, barrio, telefono } = datos;
      api.guardar('entrega', { direccion, barrio, telefono });
      carrito.clear(); api.guardar('carrito', []);
      location.hash = '#pedidos'; avisar(`Recibimos tu pedido n.º ${p.id}`);
    }
  } catch (e) { error.textContent = e.message; error.hidden = false; error.scrollIntoView({ block: 'center' }); }
  boton.disabled = false;
});
window.addEventListener('hashchange', () => { scrollTo(0, 0); navegar(); });
iniciar();
