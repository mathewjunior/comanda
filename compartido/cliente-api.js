/**
 * Cliente de la API compartido por los tres entornos (web, escritorio y móvil).
 * Es el único archivo que conoce las rutas del servidor: el contrato vive en un solo lugar.
 */
(function (global) {
  'use strict';

  class ErrorApi extends Error {
    constructor(mensaje, codigo) { super(mensaje); this.codigo = codigo; }
  }

  class ClienteApi {
    constructor({ servidor = '', prefijo = 'comanda', alCerrarSesion = () => {} } = {}) {
      this.prefijo = prefijo;
      this.alCerrarSesion = alCerrarSesion;
      this.servidor = this.leer('servidor') ?? servidor;
      this.sesion = this.leer('sesion');
    }

    leer(llave) { try { return JSON.parse(localStorage.getItem(`${this.prefijo}.${llave}`)); } catch { return null; } }
    guardar(llave, valor) { try { localStorage.setItem(`${this.prefijo}.${llave}`, JSON.stringify(valor)); } catch { /* sin almacenamiento */ } }

    usarServidor(url) {
      let limpio = String(url).trim().replace(/\/+$/, '');
      if (limpio && !/^https?:\/\//.test(limpio)) limpio = `http://${limpio}`;
      this.servidor = limpio;
      this.guardar('servidor', limpio);
    }

    get usuario() { return this.sesion?.usuario ?? null; }

    async pedir(metodo, ruta, cuerpo) {
      const token = this.sesion?.token;
      let respuesta;
      try {
        respuesta = await fetch(`${this.servidor}/api/v1${ruta}`, {
          method: metodo,
          headers: { ...(cuerpo && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) },
          body: cuerpo && JSON.stringify(cuerpo),
        });
      } catch { throw new ErrorApi('No hay conexión con el servidor. Revisa la red y la dirección.', 0); }
      const datos = await respuesta.json().catch(() => null);
      if (respuesta.status === 401 && token) this.salir();
      if (!respuesta.ok) throw new ErrorApi(datos?.error ?? 'El servidor no respondió como se esperaba.', respuesta.status);
      return datos;
    }

    #abrir(sesion) { this.sesion = sesion; this.guardar('sesion', sesion); return sesion.usuario; }
    async ingresar(correo, clave) { return this.#abrir(await this.pedir('POST', '/auth/ingreso', { correo, clave })); }
    async registrar(datos) { return this.#abrir(await this.pedir('POST', '/auth/registro', datos)); }
    salir() { this.desconectar(); this.sesion = null; this.guardar('sesion', null); this.alCerrarSesion(); }

    categorias() { return this.pedir('GET', '/categorias'); }
    productos(todos = false) { return this.pedir('GET', todos ? '/productos/todos' : '/productos'); }
    crearProducto(p) { return this.pedir('POST', '/productos', p); }
    actualizarProducto(id, p) { return this.pedir('PUT', `/productos/${id}`, p); }
    pedidos(estado) { return this.pedir('GET', `/pedidos${estado ? `?estado=${estado}` : ''}`); }
    pedido(id) { return this.pedir('GET', `/pedidos/${id}`); }
    crearPedido(p) { return this.pedir('POST', '/pedidos', p); }
    cambiarEstado(id, estado, motivo) { return this.pedir('PATCH', `/pedidos/${id}/estado`, { estado, motivo }); }
    usuarios() { return this.pedir('GET', '/usuarios'); }
    crearUsuario(u) { return this.pedir('POST', '/usuarios', u); }
    activarUsuario(id, activo) { return this.pedir('PATCH', `/usuarios/${id}`, { activo }); }
    resumen(dias) { return this.pedir('GET', `/reportes/resumen?dias=${dias}`); }

    /** Escucha eventos en tiempo real y se reconecta sola si se cae la red. */
    conectar(alEvento, alEstado = () => {}) {
      this.desconectar();
      const control = this.control = new AbortController();
      const ciclo = async () => {
        let primera = true;
        while (!control.signal.aborted) {
          try {
            const r = await fetch(`${this.servidor}/api/v1/eventos`, { headers: { Authorization: `Bearer ${this.sesion?.token}` }, signal: control.signal });
            if (r.status === 401) return this.salir();
            if (!r.ok) throw new Error('canal no disponible');
            alEstado(true);
            if (!primera) alEvento({ tipo: 'reconexion' });   // recupera lo ocurrido sin conexión
            primera = false;
            const lector = r.body.getReader(), texto = new TextDecoder();
            let resto = '';
            for (;;) {
              const { value, done } = await lector.read();
              if (done) break;
              resto += texto.decode(value, { stream: true });
              const bloques = resto.split('\n\n');
              resto = bloques.pop();
              for (const b of bloques) if (b.startsWith('data: ')) alEvento(JSON.parse(b.slice(6)));
            }
          } catch { /* se reintenta abajo */ }
          if (control.signal.aborted) return;
          alEstado(false);
          await new Promise((ok) => setTimeout(ok, 3000));
        }
      };
      ciclo();
    }
    desconectar() { this.control?.abort(); this.control = null; }
  }

  const pesos = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
  const Formato = {
    pesos: (n) => pesos.format(n).replace(/\s/g, '\u00a0'),
    hora: (iso) => new Date(iso).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' }),
    fechaHora: (iso) => new Date(iso).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }),
    minutos: (iso) => Math.max(0, Math.floor((Date.now() - new Date(iso)) / 60e3)),
    /** Escapa texto escrito por usuarios antes de insertarlo en el HTML. */
    esc: (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    estado: { RECIBIDO: 'Recibido', EN_PREPARACION: 'En preparación', LISTO: 'Listo', EN_CAMINO: 'En camino', ENTREGADO: 'Entregado', CANCELADO: 'Cancelado' },
    pago: { EFECTIVO: 'Efectivo', NEQUI: 'Nequi' },
    rol: { ADMIN: 'Administración', COCINA: 'Cocina', REPARTIDOR: 'Repartidor', CLIENTE: 'Cliente' },
  };

  Object.assign(global, { ClienteApi, ErrorApi, Formato });
})(globalThis);
