import { ErrorValidacion } from '../dominio/errores.js';

export class ReporteServicio {
  constructor({ pedidos, reloj }) { Object.assign(this, { pedidos, reloj }); }

  async resumen(dias = 7) {
    if (!Number.isInteger(dias) || dias < 1 || dias > 90) throw new ErrorValidacion('El rango debe estar entre 1 y 90 días.');
    // Día calendario en Colombia (UTC-5, sin horario de verano)
    const hoy = new Date(new Date(this.reloj()).getTime() - 5 * 3600e3);
    const fechas = Array.from({ length: dias }, (_, i) =>
      new Date(hoy.getTime() - (dias - 1 - i) * 86400e3).toISOString().slice(0, 10));
    const { porDia, masVendidos, porEstado } = await this.pedidos.resumenVentas(fechas[0]);
    const ventasPorDia = fechas.map((fecha) => porDia.find((d) => d.fecha === fecha) ?? { fecha, ventas: 0, pedidos: 0 });
    const ventas = ventasPorDia.reduce((s, d) => s + d.ventas, 0);
    const entregados = ventasPorDia.reduce((s, d) => s + d.pedidos, 0);
    return { dias, ventas, entregados, ticketPromedio: entregados ? Math.round(ventas / entregados) : 0, ventasPorDia, masVendidos, porEstado };
  }
}
