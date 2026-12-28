/* Tablero de cocina: recibe pedidos en tiempo real y los avanza hasta LISTO. */
const $ = (s, r = document) => r.querySelector(s);
const F = Formato, { esc } = F;
const api = new ClienteApi({ servidor: 'http://localhost:3000', prefijo: 'comanda.cocina', alCerrarSesion: mostrarAcceso });
const COLUMNAS = { RECIBIDO: ['EN_PREPARACION', 'Empezar'], EN_PREPARACION: ['LISTO', 'Marcar listo'], LISTO: null };
let pedidos = [], turno = 0;

function avisar(texto) {
  const caja = $('#aviso');
  caja.textContent = texto; caja.hidden = false;
  clearTimeout(avisar.t); avisar.t = setTimeout(() => { caja.hidden = true; }, 3500);
}
function sonar() {
  const audio = sonar.ctx ??= new AudioContext();
  [660, 880].forEach((hz, i) => {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.18;
    o.frequency.value = hz; g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.3);
  });
}

function mostrarAcceso() { $('#tablero').hidden = true; $('#acceso').hidden = false; $('#acceso input').value = api.servidor; }
function mostrarTablero() {
  $('#acceso').hidden = true; $('#tablero').hidden = false;
  api.conectar((e) => {
    if (e.tipo === 'pedido.creado') { sonar(); avisar(`Nuevo pedido n.º ${e.pedidoId}`); }
    if (e.tipo !== 'menu.actualizado') cargar();
  }, (ok) => { $('#conexion').textContent = ok ? 'En línea' : 'Sin conexión, reintentando…'; });
  cargar();
}

async function cargar() {
  const mio = ++turno;
  try {
    const lista = await api.pedidos();
    if (mio !== turno) return;
    pedidos = lista.filter((p) => p.estado in COLUMNAS).reverse();   // primero el más antiguo
    dibujar();
  } catch (e) { avisar(e.message); }
}

function dibujar() {
  for (const [estado, paso] of Object.entries(COLUMNAS)) {
    const columna = $(`section[data-estado="${estado}"]`), suyos = pedidos.filter((p) => p.estado === estado);
    $('h2 b', columna).textContent = suyos.length;
    $('.lista', columna).innerHTML = suyos.map((p) => {
      const min = F.minutos(p.creadoEn);
      return `<article class="comanda"><div class="cabeza"><span>N.º ${p.id}</span><span class="tiempo ${min >= 30 ? 'alto' : min >= 15 ? 'medio' : ''}">${min} min</span></div>
        <ul>${p.items.map((i) => `<li><b>${i.cantidad}</b> × ${esc(i.nombre)}</li>`).join('')}</ul>
        ${p.notas ? `<p class="nota">${esc(p.notas)}</p>` : ''}
        <div class="fila">${paso ? `<button class="boton principal" data-id="${p.id}" data-paso="${paso[0]}">${paso[1]}</button>` : `<p style="flex:1">Para ${esc(p.barrio)}. Espera repartidor.</p>`}<button class="boton" data-imprimir="${p.id}">Imprimir</button></div></article>`;
    }).join('') || '<p class="vacio">Sin pedidos aquí.</p>';
  }
}

document.addEventListener('click', async (ev) => {
  const b = ev.target.closest('button');
  if (b?.id === 'salir') api.salir();
  if (b?.dataset.paso) {
    b.disabled = true;
    try { await api.cambiarEstado(Number(b.dataset.id), b.dataset.paso); } catch (e) { avisar(e.message); }
    cargar();
  }
  if (b?.dataset.imprimir) {
    const p = pedidos.find((x) => x.id === Number(b.dataset.imprimir));
    $('#impresion').innerHTML = `<b>COMANDA N.º ${p.id}</b><br>${F.fechaHora(p.creadoEn)}<hr>${p.items.map((i) => `${i.cantidad} x ${esc(i.nombre)}`).join('<br>')}<hr>${p.notas ? `NOTA: ${esc(p.notas)}<hr>` : ''}${esc(p.cliente)}<br>${esc(p.direccion)}, ${esc(p.barrio)}<br>Tel. ${esc(p.telefono)}<br>Pago: ${F.pago[p.metodoPago]}<br><b>TOTAL ${F.pesos(p.total)}</b>`;
    window.print();
  }
});
$('#acceso form').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const { servidor, correo, clave } = ev.target.elements, error = $('.error', ev.target);
  error.hidden = true;
  try {
    api.usarServidor(servidor.value);
    const u = await api.ingresar(correo.value, clave.value);
    if (!['COCINA', 'ADMIN'].includes(u.rol)) { api.salir(); throw new Error('Esta aplicación es para el personal de cocina.'); }
    clave.value = ''; mostrarTablero();
  } catch (e) { error.textContent = e.message; error.hidden = false; }
});
setInterval(() => { if (!$('#tablero').hidden) dibujar(); }, 30000);   // refresca los minutos

if (api.usuario) mostrarTablero(); else mostrarAcceso();
