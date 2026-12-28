import * as puertos from './aplicacion/puertos.js';
import { AutenticacionServicio } from './aplicacion/AutenticacionServicio.js';
import { CatalogoServicio } from './aplicacion/CatalogoServicio.js';
import { PedidoServicio } from './aplicacion/PedidoServicio.js';
import { ReporteServicio } from './aplicacion/ReporteServicio.js';

/** Raíz de composición: único lugar donde se conectan puertos con adaptadores. */
export function crearServicios(adaptadores, reloj = () => new Date().toISOString()) {
  const v = puertos.verificarPuerto;
  const d = {
    usuarios: v('usuarios', puertos.RepositorioUsuarios, adaptadores.usuarios),
    productos: v('productos', puertos.RepositorioProductos, adaptadores.productos),
    pedidos: v('pedidos', puertos.RepositorioPedidos, adaptadores.pedidos),
    cifrador: v('cifrado', puertos.CifradorClaves, adaptadores.cifrador),
    tokens: v('tokens', puertos.GestorTokens, adaptadores.tokens),
    eventos: v('eventos', puertos.PublicadorEventos, adaptadores.eventos),
    reloj,
  };
  return {
    autenticacion: new AutenticacionServicio(d), catalogo: new CatalogoServicio(d),
    pedidos: new PedidoServicio(d), reportes: new ReporteServicio(d), eventos: d.eventos,
  };
}
