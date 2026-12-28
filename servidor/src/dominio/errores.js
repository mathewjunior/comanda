// Errores del negocio. El dominio no conoce HTTP: el adaptador web los traduce a códigos.
export class ErrorDominio extends Error {}
export class ErrorValidacion extends ErrorDominio {}
export class ErrorNoAutenticado extends ErrorDominio {}
export class ErrorPermiso extends ErrorDominio {}
export class ErrorNoEncontrado extends ErrorDominio {}
export class ErrorConflicto extends ErrorDominio {}
