import { ErrorValidacion } from './errores.js';

export const Rol = Object.freeze({
  ADMIN: 'ADMIN', COCINA: 'COCINA', REPARTIDOR: 'REPARTIDOR', CLIENTE: 'CLIENTE',
});

export function validarUsuario({ nombre, correo, telefono = '', clave, rol }) {
  const limpio = {
    nombre: String(nombre ?? '').trim(),
    correo: String(correo ?? '').trim().toLowerCase(),
    telefono: String(telefono ?? '').trim(),
    rol,
  };
  if (limpio.nombre.length < 3 || limpio.nombre.length > 80) throw new ErrorValidacion('El nombre debe tener entre 3 y 80 caracteres.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(limpio.correo)) throw new ErrorValidacion('El correo no es válido.');
  if (typeof clave !== 'string' || clave.length < 8) throw new ErrorValidacion('La clave debe tener al menos 8 caracteres.');
  if (!Object.values(Rol).includes(rol)) throw new ErrorValidacion('El rol no existe.');
  return limpio;
}
