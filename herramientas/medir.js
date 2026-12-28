// Mide tiempos de respuesta y de aviso en vivo. Uso: node herramientas/medir.js [http://localhost:3000]
const base = `${process.argv[2] ?? 'http://localhost:3000'}/api/v1`;
const cab = (t) => ({ 'Content-Type': 'application/json', ...(t && { Authorization: `Bearer ${t}` }) });
const ingresar = async (c) => (await (await fetch(`${base}/auth/ingreso`, { method: 'POST', headers: cab(), body: JSON.stringify({ correo: `${c}@comanda.co`, clave: 'Comanda2026' }) })).json()).token;
const pct = (v, p) => v.sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(v.length * p))].toFixed(1);

async function carga(nombre, total, simultaneas, tarea) {
  const tiempos = []; let fallos = 0, n = 0;
  await Promise.all(Array.from({ length: simultaneas }, async () => {
    while (n++ < total) { const t = performance.now(); const r = await tarea(); await r.arrayBuffer(); tiempos.push(performance.now() - t); if (!r.ok) fallos++; }
  }));
  console.log(`${nombre}: ${tiempos.length} peticiones, ${simultaneas} simultáneas, mediana ${pct(tiempos, .5)} ms, p95 ${pct(tiempos, .95)} ms, fallos ${fallos}`);
}
(async () => {
  const cliente = await ingresar('cliente'), cocina = await ingresar('cocina');
  const productoId = (await (await fetch(`${base}/productos`)).json())[0].id;
  const crear = () => fetch(`${base}/pedidos`, { method: 'POST', headers: cab(cliente), body: JSON.stringify({ items: [{ productoId, cantidad: 1 }], direccion: 'Calle 1 # 2-3', barrio: 'Centro', telefono: '3000000000', metodoPago: 'EFECTIVO' }) });
  await carga('Consultar menú', 1000, 20, () => fetch(`${base}/productos`));
  await carga('Crear pedido', 500, 20, crear);
  const control = new AbortController(), lector = (await fetch(`${base}/eventos`, { headers: cab(cocina), signal: control.signal })).body.getReader();
  await lector.read();
  const avisos = [];
  for (let i = 0; i < 50; i++) { const t = performance.now(), r = crear(); await lector.read(); avisos.push(performance.now() - t); await (await r).arrayBuffer(); }
  console.log(`Aviso a cocina: ${avisos.length} pedidos, mediana ${pct(avisos, .5)} ms, p95 ${pct(avisos, .95)} ms`);
  control.abort();
})();
