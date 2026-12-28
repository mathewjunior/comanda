/* Sitio web administrativo. Solo presenta datos y envía órdenes: las reglas viven en la API. */
const $ = (s, r = document) => r.querySelector(s);
const F = Formato, { esc } = F;
const vista = $('#vista'), dialogo = $('#dialogo');
const api = new ClienteApi({ prefijo: 'comanda.web', alCerrarSesion: mostrarAcceso });
api.servidor = '';   // la web se sirve desde el mismo origen que la API
let filtro = '', dias = 7, turno = 0;

function avisar(texto) {
  const caja = $('#aviso');
  caja.textContent = texto; caja.hidden = false;
  clearTimeout(avisar.t); avisar.t = setTimeout(() => { caja.hidden = true; }, 3500);
}
const intentar = async (tarea) => { try { return await tarea(); } catch (e) { avisar(e.message); } };

function mostrarAcceso() { dialogo.close(); $('#panel').hidden = true; $('#acceso').hidden = false; }
function mostrarPanel() {
  $('#acceso').hidden = true; $('#panel').hidden = false;
  api.conectar((e) => {
    if (e.tipo === 'pedido.creado') avisar(`Entró el pedido n.º ${e.pedidoId}`);
    if (!dialogo.open) navegar();
  }, (ok) => { $('#conexion').textContent = ok ? 'En línea' : 'Reconectando…'; });
  navegar();
}

$('#form-acceso').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const { correo, clave } = ev.target.elements, error = $('.error', ev.target);
  error.hidden = true;
  try {
    const usuario = await api.ingresar(correo.value, clave.value);
    if (usuario.rol !== 'ADMIN') { api.salir(); throw new Error('Esta web es para administración. Cocina usa la app de escritorio; clientes y repartidores, la móvil.'); }
    ev.target.reset(); mostrarPanel();
  } catch (e) { error.textContent = e.message; error.hidden = false; }
});
$('#salir').addEventListener('click', () => api.salir());

const vistas = {
  async resumen() {
    const r = await api.resumen(dias), activos = r.porEstado.filter((e) => !['ENTREGADO', 'CANCELADO'].includes(e.estado)).reduce((s, e) => s + e.cantidad, 0);
    const maxDia = Math.max(1, ...r.ventasPorDia.map((d) => d.ventas)), maxProd = Math.max(1, ...r.masVendidos.map((p) => p.unidades));
    const dia = (f) => new Date(`${f}T12:00:00`).toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric' });
    return `<div class="titulo"><h1>Resumen de ventas</h1><select id="dias" aria-label="Periodo">${[7, 14].map((d) => `<option value="${d}" ${d === dias ? 'selected' : ''}>Últimos ${d} días</option>`).join('')}</select></div>
      <section class="cifras"><div><span class="suave">Ventas entregadas</span><strong>${F.pesos(r.ventas)}</strong></div><div><span class="suave">Entregados</span><strong>${r.entregados}</strong></div>
        <div><span class="suave">Venta promedio</span><strong>${F.pesos(r.ticketPromedio)}</strong></div><div><span class="suave">En curso</span><strong>${activos}</strong></div></section>
      <div class="dos"><section class="caja"><h2>Ventas por día (miles de pesos)</h2><div class="grafica">${r.ventasPorDia.map((d) => `<div title="${F.pesos(d.ventas)} en ${d.pedidos} pedidos"><div style="display:grid;padding-top:1.4rem"><div class="barra-dia" style="height:${(d.ventas / maxDia) * 100}%"><span>${Math.round(d.ventas / 1000)}</span></div></div><small>${dia(d.fecha)}</small></div>`).join('')}</div></section>
      <section class="caja"><h2>Más vendidos (unidades)</h2>${r.masVendidos.length ? `<ol class="vendidos">${r.masVendidos.map((p) => `<li><span>${esc(p.nombre)}</span><b>${p.unidades}</b><i style="width:${(p.unidades / maxProd) * 100}%"></i></li>`).join('')}</ol>` : '<p class="suave">Aún no hay pedidos entregados en este periodo.</p>'}</section></div>`;
  },
  async pedidos() {
    const lista = await api.pedidos(filtro);
    return `<div class="titulo"><h1>Pedidos</h1><select id="filtro" aria-label="Filtrar por estado"><option value="">Todos los estados</option>${Object.entries(F.estado).map(([k, v]) => `<option value="${k}" ${k === filtro ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
      <div class="tabla">${lista.length ? `<table><thead><tr><th>N.º</th><th>Hora</th><th>Cliente</th><th>Barrio</th><th>Estado</th><th>Pago</th><th class="num">Total</th><th></th></tr></thead><tbody>${lista.map((p) => `<tr><td>${p.id}</td><td>${F.fechaHora(p.creadoEn)}</td><td>${esc(p.cliente)}</td><td>${esc(p.barrio)}</td><td><span class="etiqueta ${p.estado}">${F.estado[p.estado]}</span></td><td>${F.pago[p.metodoPago]}</td><td class="num">${F.pesos(p.total)}</td><td><button class="boton" data-ver="${p.id}">Ver</button></td></tr>`).join('')}</tbody></table>` : '<p class="vacio">No hay pedidos con este filtro.</p>'}</div>`;
  },
  async menu() {
    const lista = await api.productos(true);
    return `<div class="titulo"><h1>Menú</h1><button class="boton principal" data-producto="">Agregar producto</button></div>
      <div class="tabla"><table><thead><tr><th>Producto</th><th>Categoría</th><th class="num">Precio</th><th>Disponible</th><th></th></tr></thead><tbody>${lista.map((p) => `<tr class="${p.disponible ? '' : 'inactivo'}"><td><b>${esc(p.nombre)}</b><br><span class="suave">${esc(p.descripcion)}</span></td><td>${esc(p.categoria)}</td><td class="num">${F.pesos(p.precio)}</td><td>${p.disponible ? 'Sí' : 'Agotado'}</td><td><div class="acciones"><button class="boton" data-agotar="${p.id}" data-valor="${!p.disponible}">${p.disponible ? 'Agotar' : 'Activar'}</button><button class="boton" data-producto="${p.id}">Editar</button></div></td></tr>`).join('')}</tbody></table></div>`;
  },
  async equipo() {
    const lista = await api.usuarios();
    return `<div class="titulo"><h1>Usuarios</h1><button class="boton principal" data-usuario>Agregar usuario</button></div>
      <div class="tabla"><table><thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th><th>Estado</th><th></th></tr></thead><tbody>${lista.map((u) => `<tr class="${u.activo ? '' : 'inactivo'}"><td>${esc(u.nombre)}</td><td>${esc(u.correo)}</td><td>${F.rol[u.rol]}</td><td>${u.activo ? 'Activo' : 'Inactivo'}</td><td>${u.id === api.usuario.id ? '' : `<div class="acciones"><button class="boton" data-activar="${u.id}" data-valor="${!u.activo}">${u.activo ? 'Desactivar' : 'Activar'}</button></div>`}</td></tr>`).join('')}</tbody></table></div>`;
  },
};

async function navegar() {
  if (!api.usuario) return mostrarAcceso();
  const nombre = vistas[location.hash.slice(1)] ? location.hash.slice(1) : 'resumen', mio = ++turno;
  document.querySelectorAll('.barra nav a').forEach((a) => a.toggleAttribute('aria-current', a.hash === `#${nombre}`));
  const html = await intentar(vistas[nombre]);
  if (html && mio === turno) vista.innerHTML = html;   // descarta respuestas que llegan tarde
}
window.addEventListener('hashchange', navegar);

async function verPedido(id) {
  const p = await intentar(() => api.pedido(id));
  if (!p) return;
  const siguiente = { RECIBIDO: ['EN_PREPARACION', 'Pasar a preparación'], EN_PREPARACION: ['LISTO', 'Marcar listo'] }[p.estado];
  const cancelable = ['RECIBIDO', 'EN_PREPARACION', 'LISTO'].includes(p.estado);
  dialogo.innerHTML = `<div class="detalle"><div class="titulo"><h2>Pedido n.º ${p.id}</h2><span class="etiqueta ${p.estado}">${F.estado[p.estado]}</span></div>
    <p>${esc(p.cliente)}, tel. ${esc(p.telefono)}<br>${esc(p.direccion)}, ${esc(p.barrio)}${p.notas ? `<br><b>Nota:</b> ${esc(p.notas)}` : ''}${p.repartidor ? `<br><b>Repartidor:</b> ${esc(p.repartidor)}` : ''}</p>
    <ul>${p.items.map((i) => `<li><span>${i.cantidad} × ${esc(i.nombre)}</span><span>${F.pesos(i.precio * i.cantidad)}</span></li>`).join('')}<li><span>Domicilio</span><span>${F.pesos(p.domicilio)}</span></li><li><b>Total (${F.pago[p.metodoPago]})</b><b>${F.pesos(p.total)}</b></li></ul>
    <h3>Historial</h3><ul>${p.historial.map((h) => `<li><span>${F.estado[h.estado]}, ${esc(h.usuario)}${h.motivo ? `: ${esc(h.motivo)}` : ''}</span><span class="suave">${F.hora(h.fecha)}</span></li>`).join('')}</ul>
    <div class="acciones">${cancelable ? `<button class="boton peligro" data-estado="CANCELADO" data-id="${p.id}">Cancelar pedido</button>` : ''}${siguiente ? `<button class="boton principal" data-estado="${siguiente[0]}" data-id="${p.id}">${siguiente[1]}</button>` : ''}<button class="boton" data-cerrar>Cerrar</button></div></div>`;
  dialogo.showModal();
}

function formulario(titulo, campos, enviar) {
  dialogo.innerHTML = `<form><h2>${titulo}</h2>${campos}<p class="error" role="alert" hidden></p><div class="acciones"><button type="button" class="boton" data-cerrar>Volver</button><button class="boton principal">Guardar</button></div></form>`;
  $('form', dialogo).addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const error = $('.error', dialogo);
    try { await enviar(Object.fromEntries(new FormData(ev.target))); dialogo.close(); avisar('Cambios guardados'); navegar(); }
    catch (e) { error.textContent = e.message; error.hidden = false; }
  });
  dialogo.showModal();
}

async function editarProducto(id) {
  const datos = await intentar(async () => [await api.categorias(), id ? (await api.productos(true)).find((p) => p.id === id) : {}]);
  if (!datos) return;
  const [categorias, p] = datos;
  formulario(id ? 'Editar producto' : 'Agregar producto', `
    <label class="campo">Nombre<input name="nombre" required minlength="3" maxlength="60" value="${esc(p.nombre)}"></label>
    <label class="campo">Descripción<textarea name="descripcion" maxlength="200" rows="2">${esc(p.descripcion)}</textarea></label>
    <label class="campo">Categoría<select name="categoria">${categorias.map((c) => `<option ${c === p.categoria ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
    <label class="campo">Precio en pesos<input name="precio" type="number" min="1" step="1" required value="${p.precio ?? ''}"></label>`,
  (d) => { const cuerpo = { ...d, precio: Number(d.precio) }; return id ? api.actualizarProducto(id, cuerpo) : api.crearProducto(cuerpo); });
}
const agregarUsuario = () => formulario('Agregar usuario', `
    <label class="campo">Nombre<input name="nombre" required minlength="3" maxlength="80"></label>
    <label class="campo">Correo<input name="correo" type="email" required></label>
    <label class="campo">Teléfono<input name="telefono" type="tel"></label>
    <label class="campo">Clave (mínimo 8 caracteres)<input name="clave" type="password" minlength="8" autocomplete="new-password" required></label>
    <label class="campo">Rol<select name="rol">${['COCINA', 'REPARTIDOR', 'ADMIN'].map((r) => `<option value="${r}">${F.rol[r]}</option>`).join('')}</select></label>`, (d) => api.crearUsuario(d));

document.addEventListener('click', async (ev) => {
  const b = ev.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if ('cerrar' in d) dialogo.close();
  else if (d.ver) verPedido(Number(d.ver));
  else if ('producto' in d) editarProducto(Number(d.producto) || null);
  else if ('usuario' in d) agregarUsuario();
  else if (d.agotar) { await intentar(() => api.actualizarProducto(Number(d.agotar), { disponible: d.valor === 'true' })); navegar(); }
  else if (d.activar) { await intentar(() => api.activarUsuario(Number(d.activar), d.valor === 'true')); navegar(); }
  else if (d.estado) {
    if (d.estado === 'CANCELADO' && !confirm('¿Cancelar este pedido? No se puede deshacer.')) return;
    await intentar(() => api.cambiarEstado(Number(d.id), d.estado)); dialogo.close(); navegar();
  }
});
document.addEventListener('change', (ev) => {
  if (ev.target.id === 'filtro') { filtro = ev.target.value; navegar(); }
  if (ev.target.id === 'dias') { dias = Number(ev.target.value); navegar(); }
});

if (api.usuario) mostrarPanel(); else mostrarAcceso();
