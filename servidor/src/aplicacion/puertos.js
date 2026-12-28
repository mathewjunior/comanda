/**
 * PUERTOS DE SALIDA: lo que la aplicación necesita del exterior.
 * Cada adaptador debe implementar estos métodos. `verificarPuerto` lo comprueba
 * al arrancar, porque JavaScript no tiene interfaces nativas.
 */
export const RepositorioUsuarios = ['crear', 'buscarPorId', 'buscarPorCorreo', 'listar', 'cambiarActivo'];
export const RepositorioProductos = ['crear', 'buscarPorId', 'listar', 'actualizar'];
export const RepositorioPedidos = ['crear', 'buscarPorId', 'listar', 'guardarTransicion', 'resumenVentas'];
export const CifradorClaves = ['cifrar', 'comparar'];
export const GestorTokens = ['emitir', 'verificar'];
export const PublicadorEventos = ['publicar', 'suscribir'];

export function verificarPuerto(nombre, metodos, adaptador) {
  const faltan = metodos.filter((m) => typeof adaptador?.[m] !== 'function');
  if (faltan.length) throw new Error(`El adaptador de ${nombre} no implementa: ${faltan.join(', ')}`);
  return adaptador;
}
