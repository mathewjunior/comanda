# Comanda

Sistema multiplataforma de domicilios para un restaurante. Una API central atiende tres clientes:

| Entorno | Quién lo usa | Tecnología | Carpeta | Ejecutable |
|---|---|---|---|---|
| Sitio web | Administración | HTML, CSS, JavaScript | `web/` | `http://localhost:3000` |
| Escritorio | Cocina | Electron | `escritorio/` | `ejecutables/ComandaCocina.exe` |
| Móvil | Clientes y repartidores | Android (WebView) | `movil/` | `ejecutables/Comanda.apk` |

## 1. Iniciar el servidor

Requiere [Node.js](https://nodejs.org) 22.13 o superior.

En Windows, abre `INICIAR.bat` con doble clic: instala lo necesario e inicia el servidor con pedidos de ejemplo. Desde una terminal:

```bash
cd servidor
npm install
npm run demo     # con pedidos de ejemplo
npm start        # sin pedidos de ejemplo
```

La consola muestra la dirección local y la dirección para el celular. La base de datos se crea sola en `servidor/datos/`; para empezar de cero, detén el servidor y borra esa carpeta.

## 2. Cuentas de prueba

La clave de todas es `Comanda2026`. Son solo para demostración: cámbialas antes de un uso real.

| Correo | Rol | Entra por |
|---|---|---|
| admin@comanda.co | Administración | Sitio web |
| cocina@comanda.co | Cocina | Escritorio |
| repartidor@comanda.co | Repartidor | Móvil |
| cliente@comanda.co | Cliente | Móvil |

## 3. Abrir cada entorno

- **Web:** abre `http://localhost:3000`.
- **Escritorio:** ejecuta `ComandaCocina.exe`. Si está en otro computador, escribe la dirección del servidor al ingresar. Windows puede mostrar un aviso porque el archivo no tiene firma comercial.
- **Móvil:** copia `Comanda.apk` a un celular con Android 7 o superior e instálalo permitiendo aplicaciones de ese origen. El celular debe estar en la misma red wifi. Escribe la dirección que muestra la consola, por ejemplo `192.168.1.10:3000`. Si no conecta, permite Node.js en el firewall de Windows para redes privadas. En el emulador BlueStacks, abre el `.apk` con doble clic y usa la dirección `10.0.2.2:3000`.

## 4. Estructura

```
servidor/src/
  dominio/          reglas del negocio (Pedido, Producto, Usuario)
  aplicacion/       casos de uso y puertos
  infraestructura/  HTTP, SQLite, memoria, seguridad, eventos
  contenedor.js     conecta puertos y adaptadores
web/                sitio administrativo
escritorio/         aplicación de cocina
movil/              aplicación Android
compartido/         cliente de la API y estilos comunes
basedatos/          esquema SQL
diagramas/          diagramas (SVG, PNG) y capturas
herramientas/       sincronización, medición y diagramas
```

## 5. Pruebas y medición

```bash
cd servidor && npm test
node ../herramientas/medir.js    # con el servidor encendido; crea pedidos de prueba
```

## 6. Volver a generar los ejecutables

```bash
cd escritorio && npm install && npm run exe    # .exe en ejecutables/construccion-escritorio/
bash movil/construir-apk.sh                    # .apk en ejecutables/ (Ubuntu o WSL; requisitos en el archivo)
```

Después de cambiar algo en `compartido/`, ejecuta `node herramientas/sincronizar.js`.

## 7. API (`/api/v1`)

| Método y ruta | Acceso |
|---|---|
| `POST /auth/registro`, `POST /auth/ingreso`, `GET /productos`, `GET /categorias`, `GET /salud` | Público |
| `GET /auth/yo`, `GET /pedidos`, `GET /pedidos/:id`, `PATCH /pedidos/:id/estado`, `GET /eventos` | Con sesión, según el rol |
| `POST /pedidos` | Cliente |
| `GET /productos/todos`, `POST /productos`, `PUT /productos/:id`, `GET y POST /usuarios`, `PATCH /usuarios/:id`, `GET /reportes/resumen` | Administración |
