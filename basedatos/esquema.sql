-- Comanda: esquema relacional (SQLite 3)
-- El servidor ejecuta este script al iniciar; es seguro repetirlo.

CREATE TABLE IF NOT EXISTS usuarios (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre      TEXT NOT NULL,
  correo      TEXT NOT NULL UNIQUE COLLATE NOCASE,
  telefono    TEXT NOT NULL DEFAULT '',
  clave_hash  TEXT NOT NULL,
  rol         TEXT NOT NULL CHECK (rol IN ('ADMIN','COCINA','REPARTIDOR','CLIENTE')),
  activo      INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0,1)),
  creado_en   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS productos (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre       TEXT NOT NULL,
  descripcion  TEXT NOT NULL DEFAULT '',
  categoria    TEXT NOT NULL,
  precio       INTEGER NOT NULL CHECK (precio > 0),          -- pesos colombianos, sin decimales
  disponible   INTEGER NOT NULL DEFAULT 1 CHECK (disponible IN (0,1))
);

CREATE TABLE IF NOT EXISTS pedidos (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  cliente_id     INTEGER NOT NULL REFERENCES usuarios(id),
  repartidor_id  INTEGER REFERENCES usuarios(id),
  estado         TEXT NOT NULL CHECK (estado IN
                 ('RECIBIDO','EN_PREPARACION','LISTO','EN_CAMINO','ENTREGADO','CANCELADO')),
  direccion      TEXT NOT NULL,
  barrio         TEXT NOT NULL,
  telefono       TEXT NOT NULL,
  notas          TEXT NOT NULL DEFAULT '',
  metodo_pago    TEXT NOT NULL CHECK (metodo_pago IN ('EFECTIVO','NEQUI')),
  subtotal       INTEGER NOT NULL,
  domicilio      INTEGER NOT NULL,
  total          INTEGER NOT NULL,
  creado_en      TEXT NOT NULL,
  actualizado_en TEXT NOT NULL,
  CHECK (total = subtotal + domicilio)
);

-- nombre y precio se copian para que un cambio de menú no altere pedidos anteriores
CREATE TABLE IF NOT EXISTS pedido_items (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  pedido_id    INTEGER NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
  producto_id  INTEGER NOT NULL REFERENCES productos(id),
  nombre       TEXT NOT NULL,
  precio       INTEGER NOT NULL,
  cantidad     INTEGER NOT NULL CHECK (cantidad BETWEEN 1 AND 20)
);

CREATE TABLE IF NOT EXISTS pedido_historial (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  pedido_id   INTEGER NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
  estado      TEXT NOT NULL,
  usuario_id  INTEGER NOT NULL REFERENCES usuarios(id),
  motivo      TEXT NOT NULL DEFAULT '',
  fecha       TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_pedidos_estado   ON pedidos(estado);
CREATE INDEX IF NOT EXISTS idx_pedidos_cliente  ON pedidos(cliente_id);
CREATE INDEX IF NOT EXISTS idx_pedidos_fecha    ON pedidos(creado_en);
CREATE INDEX IF NOT EXISTS idx_items_pedido     ON pedido_items(pedido_id);
CREATE INDEX IF NOT EXISTS idx_historial_pedido ON pedido_historial(pedido_id);
