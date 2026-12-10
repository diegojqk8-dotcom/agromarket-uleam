"""Optional UI integration test: pip install playwright; install Chromium."""
from pathlib import Path
import os, subprocess, time, base64, hashlib
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[1]
server=subprocess.Popen(['node','server.js'],cwd=ROOT,stdout=subprocess.DEVNULL)
try:
    time.sleep(.6)
    with sync_playwright() as p:
        launch={'headless':True,'args':['--no-sandbox']}
        if Path('/usr/bin/chromium').exists(): launch['executable_path']='/usr/bin/chromium'
        browser=p.chromium.launch(**launch)
        page=browser.new_page(viewport={'width':1440,'height':1000})
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        def heading(text): expect(page.get_by_role('heading',name=text,exact=True)).to_be_visible(timeout=8000)
        def click(label): page.get_by_role('button',name=label,exact=True).click()
        def login(role):
            page.get_by_role('button',name=role,exact=True).click()
        def admin():
            login('Admin'); heading('Comida casera, a un clic.'); page.keyboard.press('Control+Shift+A'); heading('Panel de control')
        def logout():
            click('Salir'); heading('Inicia sesión')
        def state(next,verify=False):
            click(next)
            if verify: page.locator('input[name=verificado]').check()
            click('Confirmar cambio')
            expect(page.locator('dialog')).not_to_be_visible()
        if os.getenv('ISOLATED_BROWSER'):
            # This environment blocks navigation to local addresses. Test rendering
            # and interactions in about:blank, using storage/crypto test doubles.
            page.expose_function('testDigest',lambda data:list(hashlib.sha256(bytes(data)).digest()))
            page.evaluate("""() => {
                function storage(){const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),clear:()=>m.clear()};}
                Object.defineProperty(window,'localStorage',{value:storage()});
                Object.defineProperty(window,'sessionStorage',{value:storage()});
                if(!crypto.subtle)Object.defineProperty(crypto,'subtle',{value:{digest:async (_,a)=>Uint8Array.from(await window.testDigest(Array.from(a))).buffer}});
            }""")
            html=(ROOT/'public'/'index.html').read_text()
            html=html.replace('<link rel="stylesheet" href="/css/style.css">','<style>'+(ROOT/'public'/'css'/'style.css').read_text()+'</style>')
            for f in ['firebase-config','model','seed','db','auth','app']:
                html=html.replace(f'<script src="/js/{f}.js"></script>','<script>\n'+(ROOT/'public'/'js'/f'{f}.js').read_text()+'\n</script>')
            page.set_content(html)
        else:
            page.goto('http://127.0.0.1:8000')
        heading('Inicia sesión')
        if os.getenv('SAVE_SCREENSHOTS'): page.screenshot(path=str(ROOT/'docs'/'login.png'),full_page=True)
        login('Cliente'); heading('Comida casera, a un clic.')
        expect(page.locator('.product')).to_have_count(15)
        if os.getenv('SAVE_SCREENSHOTS'): page.screenshot(path=str(ROOT/'docs'/'catalogo.png'),full_page=True)
        page.locator('[data-qty=bolon]').fill('2'); page.locator('[data-action=add][data-id=bolon]').click()
        page.get_by_role('link',name='Carrito 2').click(); heading('Carrito de compras')
        page.get_by_role('link',name='Confirmar pedido →').click(); heading('Confirma tu pedido')
        page.select_option('[name=tipo]','delivery'); page.select_option('[name=destino]','domicilio'); page.select_option('[name=zona_id]','montecristi'); page.fill('[name=direccion_domicilio]','Barrio Centro, calle 10'); page.fill('[name=referencia]','Casa azul'); page.fill('[name=telefono]','0990000000'); page.select_option('[name=forma_pago]','transferencia')
        png=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2/gAAAAASUVORK5CYII=')
        page.locator('[name=comprobante]').set_input_files({'name':'prueba.png','mimeType':'image/png','buffer':png})
        expect(page.locator('#checkout-total')).to_have_text('$7.00'); click('💬 Realizar pedido por WhatsApp'); heading('Detalle del pedido'); expect(page.get_by_text('Montecristi — Barrio Centro, calle 10 — Ref.: Casa azul',exact=False)).to_be_visible(); from urllib.parse import urlparse,parse_qs; url=page.get_by_role('link',name='Abrir WhatsApp con mi pedido ↗').get_attribute('href'); msg=parse_qs(urlparse(url).query)['text'][0]; assert '2 x Bolón mixto' in msg and 'TOTAL: $7.00' in msg and '0990000000' in msg and 'Montecristi' in msg and urlparse(url).path=='/';
        if os.getenv('SAVE_SCREENSHOTS'): page.screenshot(path=str(ROOT/'docs'/'pedido-whatsapp.png'),full_page=True)
        expect(page.locator('.status.pendiente')).to_be_visible()
        page.get_by_role('link',name='Catálogo',exact=True).click(); heading('Comida casera, a un clic.'); expect(page.locator('.product').filter(has_text='Bolón mixto').locator('.stock')).to_have_text('Disponibles: 28')
        # Authorization of the admin shortcut as customer.
        page.keyboard.press('Control+Shift+A'); heading('Comida casera, a un clic.')
        logout(); admin(); click('Configurar WhatsApp'); page.fill('[name=numero]','593000000000'); click('Guardar número'); expect(page.locator('dialog')).not_to_be_visible(); page.get_by_role('link',name='Pedidos',exact=True).click(); heading('Gestión de pedidos'); click('Comprobante'); expect(page.get_by_role('heading',name='Comprobante de transferencia')).to_be_visible(); click('Cerrar')
        state('Confirmado',True); expect(page.locator('.status.confirmado')).to_be_visible(); state('En preparación'); expect(page.locator('.status.en_preparacion')).to_be_visible(); state('En camino'); expect(page.locator('.status.en_camino')).to_be_visible()
        logout(); login('Repartidor'); heading('Mis entregas'); click('Tiempo estimado'); page.select_option('[name=minutos]','15'); click('Notificar al cliente'); expect(page.get_by_text('Tiempo estimado: 15 min')).to_be_visible(); click('Confirmar entrega'); click('Confirmar cambio'); expect(page.locator('.status.entregado')).to_be_visible()
        logout(); login('Cliente'); heading('Comida casera, a un clic.'); page.get_by_role('link',name='Mis pedidos').click(); heading('Mis pedidos'); expect(page.locator('.status.entregado')).to_be_visible(); expect(page.get_by_text('Tiempo estimado: 15 min')).to_be_visible()
        # Create a second cash pickup, cancel it, verify stock return.
        page.get_by_role('link',name='Catálogo',exact=True).click(); heading('Comida casera, a un clic.'); page.locator('[data-action=add][data-id=bolon]').click(); page.get_by_role('link',name='Carrito 1').click(); heading('Carrito de compras'); page.get_by_role('link',name='Confirmar pedido →').click(); heading('Confirma tu pedido'); page.select_option('[name=tipo]','retiro'); click('Realizar pedido'); heading('Detalle del pedido'); assert urlparse(page.get_by_role('link',name='Abrir WhatsApp con mi pedido ↗').get_attribute('href')).path=='/593000000000'; expect(page.locator('.status.pendiente')).to_be_visible(); logout(); admin(); page.get_by_role('link',name='Pedidos',exact=True).click(); heading('Gestión de pedidos'); state('Cancelado'); expect(page.locator('.status.cancelado')).to_be_visible(); page.get_by_role('link',name='Productos',exact=True).click(); heading('Productos e inventario'); expect(page.locator('tr').filter(has_text='Bolón mixto').first).to_contain_text('28'); expect(page.get_by_text('Cancelación',exact=False)).to_be_visible()
        # Manage category and product, create delivery user.
        page.get_by_role('link',name='Categorías',exact=True).click(); heading('Categorías'); click('+ Nueva categoría'); page.fill('[name=nombre]','Tubérculos'); click('Guardar'); expect(page.get_by_text('Tubérculos',exact=False)).to_be_visible()
        page.get_by_role('link',name='Productos',exact=True).click(); heading('Productos e inventario'); click('+ Nuevo producto'); page.fill('[name=nombre]','Yuca'); page.fill('[name=precio]','1.10'); page.fill('[name=stock_actual]','12'); page.select_option('[name=categoria_id]',label='Tubérculos'); click('Guardar'); expect(page.get_by_text('Yuca',exact=True).first).to_be_visible()
        page.get_by_role('link',name='Usuarios',exact=True).click(); heading('Usuarios y roles'); click('+ Nuevo usuario'); page.fill('[name=nombre]','Luis'); page.fill('[name=apellido]','Prueba'); page.fill('[name=correo]','luis@uleam.edu.ec'); page.fill('[name=password]','Prueba123!'); click('Crear cuenta'); expect(page.get_by_text('luis@uleam.edu.ec',exact=True)).to_be_visible()
        page.get_by_role('link',name='Resumen',exact=True).click(); heading('Panel de control')
        if os.getenv('SAVE_SCREENSHOTS'): page.screenshot(path=str(ROOT/'docs'/'admin.png'),full_page=True)
        logout(); page.get_by_role('link',name='Regístrate aquí').click(); heading('Crea tu cuenta'); page.fill('[name=nombre]','Sofía'); page.fill('[name=apellido]','Prueba'); page.fill('[name=correo]','sofia@uleam.edu.ec'); page.fill('[name=password]','Prueba123!'); click('Registrarme'); heading('Comida casera, a un clic.'); expect(page.get_by_text('Yuca',exact=True)).to_be_visible(); assert not errors,errors
        print('OK: registro, tres roles, transferencia con imagen, domicilio, WhatsApp, ETA, entrega, efectivo, cancelación, stock, catálogo, usuario y categoría; sin errores JS.')
        browser.close()
finally:
    server.terminate();server.wait(timeout=5)
