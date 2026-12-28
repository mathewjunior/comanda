import { EventEmitter } from 'node:events';

/** Publicador/suscriptor en memoria. Con varias instancias se cambiaría por Redis sin tocar la aplicación. */
export class BusEventosMemoria {
  #emisor = new EventEmitter().setMaxListeners(0);
  publicar(evento) { this.#emisor.emit('evento', evento); }
  suscribir(manejador) {
    this.#emisor.on('evento', manejador);
    return () => this.#emisor.off('evento', manejador);
  }
}
