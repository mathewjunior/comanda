import { ErrorValidacion } from './errores.js';

export const CATEGORIAS = Object.freeze(['Sánduches', 'Hamburguesas', 'Acompañantes', 'Bebidas', 'Postres']);

export function validarProducto({ nombre, descripcion = '', categoria, precio, disponible = true }) {
  const limpio = {
    nombre: String(nombre ?? '').trim(),
    descripcion: String(descripcion ?? '').trim().slice(0, 200),
    categoria,
    precio: Number(precio),
    disponible: Boolean(disponible),
  };
  if (limpio.nombre.length < 3 || limpio.nombre.length > 60) throw new ErrorValidacion('El nombre del producto debe tener entre 3 y 60 caracteres.');
  if (!CATEGORIAS.includes(categoria)) throw new ErrorValidacion('La categoría no existe.');
  if (!Number.isInteger(limpio.precio) || limpio.precio <= 0) throw new ErrorValidacion('El precio debe ser un número entero mayor que cero.');
  return limpio;
}
