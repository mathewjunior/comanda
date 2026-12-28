// Copia el código compartido a los clientes que se empaquetan (escritorio y móvil).
const { cpSync } = require('node:fs');
const { join } = require('node:path');
const raiz = join(__dirname, '..');
for (const destino of ['escritorio/src/compartido', 'movil/app/src/main/assets/compartido']) {
  cpSync(join(raiz, 'compartido'), join(raiz, destino), { recursive: true });
  console.log(`compartido -> ${destino}`);
}
