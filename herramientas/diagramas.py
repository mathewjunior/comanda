"""Genera los diagramas arquitectónicos (SVG y PNG). Requiere: pip install playwright && playwright install chromium"""
from pathlib import Path
from playwright.sync_api import sync_playwright
D = Path(__file__).resolve().parent.parent / 'diagramas'
T, V, VC, G, A = '#17211d', '#0b6b4c', '#dcefe7', '#55635d', '#ffc82e'

def texto(x, y, s, tam=16, peso=400, color=T, ancla='middle'):
    return f'<text x="{x}" y="{y}" font-size="{tam}" font-weight="{peso}" fill="{color}" text-anchor="{ancla}">{s}</text>'
def caja(x, y, w, h, titulo, lineas=(), fondo='#fff', color=T, borde=T, tam=16, r=6, punteado=False):
    n = len(lineas); alto = tam * 1.25; y0 = y + h / 2 - (n * alto) / 2 + tam * .35
    s = f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fondo}" stroke="{borde}" stroke-width="1.6" {"stroke-dasharray=\'7 5\'" if punteado else ""}/>'
    s += texto(x + w / 2, y0, titulo, tam + 1, 700, color)
    return s + ''.join(texto(x + w / 2, y0 + (i + 1) * alto, l, tam - 1, 400, color) for i, l in enumerate(lineas))
def marco(x, y, w, h, titulo, fondo='none'):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="8" fill="{fondo}" stroke="{G}" stroke-width="1.5" stroke-dasharray="8 5"/>' + texto(x + 14, y + 24, titulo, 16, 700, G, 'start')
def flecha(pts, etiqueta=None, ex=None, ey=None, disc=False, doble=False, ancla='middle', tam=15):
    d = 'M' + ' L'.join(f'{x} {y}' for x, y in pts)
    s = f'<path d="{d}" fill="none" stroke="{T}" stroke-width="1.6" marker-end="url(#f)" {"marker-start=\'url(#f)\'" if doble else ""} {"stroke-dasharray=\'6 4\'" if disc else ""}/>'
    if etiqueta:
        for i, l in enumerate(etiqueta.split('|')):
            s += f'<text x="{ex}" y="{ey + i * (tam + 3)}" font-size="{tam}" text-anchor="{ancla}" fill="{T}" stroke="#fff" stroke-width="5" paint-order="stroke">{l}</text>'
    return s
def cilindro(x, y, w, h, titulo, linea):
    return f'<path d="M{x} {y+12} a{w/2} 12 0 0 1 {w} 0 v{h-24} a{w/2} 12 0 0 1 {-w} 0 z" fill="#fff" stroke="{T}" stroke-width="1.6"/><path d="M{x} {y+12} a{w/2} 12 0 0 0 {w} 0" fill="none" stroke="{T}" stroke-width="1.6"/>' + texto(x + w/2, y + h/2 + 8, titulo, 17, 700) + texto(x + w/2, y + h/2 + 28, linea, 15)

F = {}
# 1. Contexto (una columna)
F['01_contexto'] = (560, 470, ''.join([
    caja(20, 20, 160, 70, 'Cliente', ['pide y sigue']), caja(200, 20, 160, 70, 'Repartidor', ['recoge y entrega']),
    caja(20, 370, 160, 70, 'Cocina', ['prepara']), caja(380, 370, 160, 70, 'Administración', ['gestiona y analiza']),
    caja(140, 180, 280, 100, 'Comanda', ['Sistema de domicilios', '(web, escritorio y móvil)'], V, '#fff', V),
    caja(400, 20, 145, 70, 'Mapas y teléfono', ['apps del celular'], '#eff3f1', T, G, 15, punteado=True),
    flecha([(100, 90), (190, 178)]), flecha([(280, 90), (280, 178)]), flecha([(100, 370), (190, 282)]), flecha([(460, 370), (370, 282)]),
    flecha([(400, 180), (465, 92)], 'abre dirección|o llamada', 445, 138, ancla='start', disc=True, tam=14)]))
# 2. Contenedores
F['02_contenedores'] = (1000, 560, ''.join([
    caja(30, 15, 200, 50, 'Administración'), caja(290, 15, 200, 50, 'Cocina'), caja(600, 15, 300, 50, 'Cliente y repartidor'),
    marco(10, 95, 980, 455, 'Comanda'),
    caja(30, 135, 200, 105, 'Sitio web', ['HTML, CSS, JavaScript', 'menú, pedidos, reportes'], VC), caja(290, 135, 200, 105, 'App de escritorio', ['Electron (.exe)', 'tablero de cocina'], VC),
    caja(600, 135, 300, 105, 'App móvil', ['Android + WebView (.apk)', 'pedido, seguimiento y entrega'], VC),
    flecha([(130, 65), (130, 133)]), flecha([(390, 65), (390, 133)]), flecha([(750, 65), (750, 133)]),
    caja(180, 350, 420, 100, 'API central', ['Node.js + Express, arquitectura hexagonal', 'reglas del negocio, seguridad y eventos'], V, '#fff', V),
    flecha([(130, 240), (130, 295), (270, 295), (270, 348)]), flecha([(390, 240), (390, 348)]), flecha([(750, 240), (750, 295), (510, 295), (510, 348)]),
    texto(640, 330, 'Peticiones: REST + JSON con token JWT', 15, 400, T, 'start'), texto(640, 350, 'Avisos en vivo: Server-Sent Events', 15, 400, T, 'start'),
    cilindro(760, 385, 190, 95, 'Base de datos', 'SQLite'), flecha([(600, 415), (758, 415)], 'SQL', 680, 407),
    texto(390, 500, 'Los tres clientes usan el mismo módulo «cliente-api.js», que concentra el contrato con la API.', 15, 400, G)]))
# 3. Componentes
c = [marco(10, 10, 980, 640, 'API central')]
c += [caja(40, 50, 270, 60, 'Rutas REST (app.js)', ['adaptador de entrada'], '#eff3f1'), caja(365, 50, 270, 60, 'Canal de eventos (SSE)', ['adaptador de entrada'], '#eff3f1'), caja(690, 50, 270, 60, 'Autenticación y roles', ['middleware HTTP'], '#eff3f1')]
c += [f'<rect x="40" y="165" width="920" height="265" rx="8" fill="{VC}" stroke="{V}" stroke-width="2"/>', texto(60, 192, 'Núcleo (sin dependencias de tecnología)', 16, 700, V, 'start')]
for x, n in ((60, 'Autenticación'), (285, 'Catálogo'), (510, 'Pedidos'), (735, 'Reportes')): c.append(caja(x, 208, 205, 60, f'Servicio {n}', ['caso de uso']))
c += [caja(60, 325, 430, 85, 'Dominio', ['Pedido (máquina de estados), Producto,', 'Usuario y errores del negocio'], V, '#fff', V), caja(510, 325, 430, 85, 'Puertos de salida', ['repositorios, cifrado, tokens', 'y publicador de eventos'], '#fff', T, V, punteado=True)]
c += [flecha([(275, 268), (275, 323)], 'aplica reglas', 285, 302, ancla='start'), flecha([(725, 268), (725, 323)], 'usa interfaces', 735, 302, ancla='start')]
c += [flecha([(175, 110), (175, 163)]), flecha([(500, 163), (500, 112)], 'avisa', 510, 143, ancla='start'), flecha([(825, 110), (825, 163)])]
for x, w, n, l in ((40, 285, 'Persistencia SQLite', 'y versión en memoria (pruebas)'), (357, 285, 'Seguridad', 'scrypt y JWT'), (675, 285, 'Bus de eventos', 'en memoria')):
    c += [caja(x, 540, w, 65, n, [l], '#eff3f1'), flecha([(x + w/2, 540), (x + w/2, 480), (725, 480), (725, 412)])]
c += [texto(745, 465, 'implementan los puertos', 15, 400, T, 'start'), texto(500, 635, 'contenedor.js conecta cada puerto con su adaptador al arrancar', 15, 400, G)]
F['03_componentes'] = (1000, 660, ''.join(c))
# 4. Secuencia
ps = [('App móvil', 'cliente', 90), ('API central', 'casos de uso', 330), ('SQLite', 'base de datos', 540), ('Escritorio', 'cocina', 730), ('App móvil', 'repartidor', 915)]
s = [caja(x - 78, 10, 156, 54, a, [b], VC if a != 'API central' else V, T if a != 'API central' else '#fff', V) + f'<path d="M{x} 64 V650" stroke="{G}" stroke-dasharray="4 5"/>' for a, b, x in ps]
X = [p[2] for p in ps]
def m(y, a, b, t, disc=False):
    izq, der = sorted((X[a], X[b])); cerca = X[a] + (70 if False else 0)
    return flecha([(X[a], y), (X[b] + (-3 if b > a else 3), y)], t, (izq + der) / 2 if abs(a - b) == 1 else (X[a] + (X[b] - X[a]) * .5), y - 8, disc)
s += [m(100, 0, 1, '1. POST /pedidos'), m(140, 1, 2, '2. lee precios'), m(180, 1, 2, '3. guarda RECIBIDO'), m(220, 1, 0, '4. 201, total calculado', True), m(260, 1, 3, '5. evento «pedido.creado»', True),
      m(310, 3, 1, '6. PATCH estado EN_PREPARACION y LISTO'), m(350, 1, 2, '7. actualiza e historial'), m(390, 1, 0, '8. evento de estado', True), m(430, 1, 4, '9. evento «LISTO»', True),
      m(480, 4, 1, '10. PATCH EN_CAMINO (el pedido queda a su nombre)'), m(520, 1, 2, '11. solo si sigue LISTO'), m(560, 1, 0, '12. evento «en camino»', True), m(610, 4, 1, '13. PATCH ENTREGADO'),
      ]
F['04_secuencia'] = (1000, 660, ''.join(s))
# 5. Despliegue
F['05_despliegue'] = (1000, 430, ''.join([
    marco(10, 10, 300, 180, 'Computador de administración'), caja(50, 60, 220, 100, 'Navegador', ['sitio web'], VC),
    marco(10, 235, 300, 180, 'Computador de cocina (Windows)'), caja(50, 285, 220, 100, 'ComandaCocina.exe', ['aplicación Electron'], VC),
    marco(390, 85, 330, 290, 'Servidor del restaurante'), caja(425, 130, 260, 105, 'Node.js 22', ['API y archivos del sitio web', 'puerto 3000'], V, '#fff', V), cilindro(465, 280, 180, 80, 'comanda.db', 'SQLite'), flecha([(555, 235), (555, 278)], doble=False),
    marco(790, 120, 200, 200, 'Celular Android'), caja(808, 170, 164, 110, 'Comanda.apk', ['cliente o', 'repartidor'], VC),
    flecha([(270, 110), (350, 110), (350, 165), (423, 165)]), flecha([(270, 335), (350, 335), (350, 205), (423, 205)]), flecha([(808, 205), (687, 205)]),
    texto(665, 400, 'Red local: HTTP. En internet: HTTPS con proxy inverso.', 15, 400, G)]))
# 6. Estados (una columna)
F['06_estados'] = (560, 440, ''.join([
    caja(20, 20, 200, 52, 'RECIBIDO', fondo=A), caja(20, 125, 200, 52, 'EN_PREPARACION', fondo='#ffe3b3'), caja(20, 230, 200, 52, 'LISTO', fondo=VC),
    caja(20, 335, 200, 52, 'EN_CAMINO', fondo='#d8e6fb'), caja(340, 335, 200, 52, 'ENTREGADO', fondo=V, color='#fff'), caja(340, 125, 200, 52, 'CANCELADO', fondo='#fbe4e2', color='#b3261e', borde='#b3261e'),
    flecha([(120, 72), (120, 123)], 'cocina', 130, 103, ancla='start'), flecha([(120, 177), (120, 228)], 'cocina', 130, 208, ancla='start'), flecha([(120, 282), (120, 333)], 'repartidor', 130, 313, ancla='start'),
    flecha([(220, 361), (338, 361)], 'repartidor', 279, 352), flecha([(220, 46), (440, 46), (440, 123)], 'cliente o administración', 325, 37), flecha([(220, 151), (338, 151)], 'administración', 279, 142), flecha([(220, 256), (440, 256), (440, 179)], 'administración', 325, 247),
    texto(280, 425, 'La administración también puede hacer los pasos de cocina.', 15, 400, G)]))

DEFS = f'<defs><marker id="f" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="{T}"/></marker></defs>'
with sync_playwright() as p:
    b = p.chromium.launch(); g = b.new_page(device_scale_factor=3)
    for n, (w, h, cuerpo) in F.items():
        svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" font-family="Arial, Liberation Sans, sans-serif"><rect width="{w}" height="{h}" fill="#fff"/>{DEFS}{cuerpo}</svg>'
        (D / f'{n}.svg').write_text(svg, encoding='utf-8')
        g.set_viewport_size({'width': w, 'height': h}); g.set_content(f'<body style="margin:0">{svg}</body>'); g.screenshot(path=str(D / f'{n}.png'))
    b.close()
