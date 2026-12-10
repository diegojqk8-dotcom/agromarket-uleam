# Agro Market ULEAM

**Proyecto académico — Sistema web con base de datos y modelado orientado a objetos.**

Aplicación desarrollada a partir de la presentación de 59 diapositivas «Trabajo autónomo sistema web con base de datos y modelado a objetos». Permite gestionar pedidos de comidas preparadas, con menú de desayunos, almuerzos, meriendas y bebidas, carrito, entrega al campus, a domicilio o retiro, y envío del resumen a WhatsApp, efectivo o transferencia, administración y reparto. Los datos de ejemplo no representan precios, personas ni inventarios oficiales de la ULEAM.

## 1. Ejecutar inmediatamente (sin cuenta de Firebase)

- Descomprime la carpeta. Abre `Agro_Market_ULEAM_Demo.html` con Chrome o Edge si se incluye en la descarga. Es una versión autónoma con todos sus recursos incorporados.
- Alternativa recomendada para persistencia estable: instala Node.js LTS (22 recomendado), abre la carpeta del proyecto en VS Code y ejecuta `npm start`. En Windows también puedes ejecutar `INICIAR-DEMO.bat`. Abre `http://localhost:8000`.
- No hace falta `npm install` para la demo. Su almacenamiento es local (localStorage); no es una base de datos en la nube ni una solución segura para datos reales. Si el navegador bloquea el almacenamiento desde archivos locales, usa el servidor recomendado.
- En el login hay botones de acceso a las tres cuentas ficticias. La contraseña común es `Demo1234!`.

| Rol | Correo | Acceso |
|---|---|---|
| Cliente | cliente@uleam.edu.ec | Catálogo, carrito, pedidos |
| Administrador | admin@uleam.edu.ec | Entra al catálogo y presiona **Ctrl + Shift + A** |
| Repartidor | repartidor@uleam.edu.ec | Mis entregas |

Para cambiar de rol usa **Salir** y vuelve a entrar en el mismo navegador. La demo tiene 15 productos, cuatro categorías, tres bloques y tres zonas domiciliarias de ejemplo. Para reiniciar, usa el botón del panel de administración. Las imágenes de la demo deben pesar hasta 700 KB debido a la capacidad limitada del almacenamiento del navegador. No ingreses comprobantes bancarios ni información personal real.

## 2. Recorrido para la defensa

1. Entra como cliente o registra una cuenta ficticia con dominio `@uleam.edu.ec`.
2. Agrega 2 bolones mixtos al carrito ($5,00). Elige entrega a domicilio en Montecristi, escribe una dirección y teléfono ficticios y añade una referencia. El total de ejemplo es $7,00, con tarifa de $2,00. Selecciona transferencia y adjunta una imagen de prueba (o efectivo). Pulsa Realizar pedido por WhatsApp; el pedido queda pendiente y el stock de bolones baja de 30 a 28. En el detalle podrás abrir WhatsApp con el resumen. No envíes pedidos de prueba a comercios reales.
3. Sal e inicia sesión como admin. Pulsa **Ctrl + Shift + A**. En Pedidos revisa los datos y el comprobante. Cambia de Pendiente a Confirmado, luego En preparación, y En camino. Al enviar en camino selecciona el repartidor activo.
4. Entra como repartidor. Abre la entrega, selecciona 15 minutos de tiempo estimado y confirma Entregado. El pedido se cierra.
5. Vuelve como cliente y verifica el estado, la ubicación, el total y el historial. Puedes repetir con retiro y efectivo, o cancelar un pedido pendiente desde el admin para ver cómo se devuelve el stock.
6. En el panel de productos demuestra alta, edición, baja lógica (activo/inactivo), imagen, stock y movimientos. También puedes crear categorías, zonas y usuarios. La creación de una cuenta por admin no le cierra su sesión.

## Configurar los pedidos por WhatsApp y el domicilio

- En la demo, entra como administrador, presiona Ctrl+Shift+A y en Resumen pulsa **Configurar WhatsApp**. Escribe el número del negocio en formato internacional, solo dígitos (para Ecuador, `593` seguido del número sin cero inicial). Esta configuración es local a este navegador. Si lo dejas vacío, WhatsApp permite seleccionar un contacto; no hay un destinatario comercial predefinido.
- En Firebase o para distribuir un número fijo, cambia `whatsappNumber: ''` en `public/js/firebase-config.js` y vuelve a desplegar Hosting. Para un HTML autónomo con el número fijo, edita el mismo valor dentro de ese archivo o utiliza el ajuste de la demo.
- El cliente guarda el pedido en la aplicación y abre WhatsApp desde el detalle. El mensaje contiene código del pedido, platos, cantidades, precios, subtotal, envío, total, dirección, teléfono, forma de pago y notas. El usuario debe revisarlo y pulsar Enviar; la aplicación no envía mensajes sola ni lee conversaciones de WhatsApp. No se incluye API de WhatsApp Business ni verificación de recepción. El comprobante permanece en el sistema, no se adjunta al mensaje.
- En Administración → Zonas puedes crear zonas de tipo Domicilio o Campus y ajustar la tarifa. Manta, Montecristi y Jaramijó son zonas ficticias de prueba; no se garantiza cobertura real. El cliente a domicilio registra dirección, referencia opcional y teléfono; el repartidor asignado puede verlos. Se conserva el registro institucional exigido en la guía original. Los precios y platos son ejemplos, con iconos iniciales que el administrador puede reemplazar por fotos de su menú.
- Para un proyecto Firebase que ya tenga el catálogo agrícola anterior, desactiva los artículos y categorías antiguos manualmente y carga los nuevos datos iniciales; la carga no borra pedidos existentes ni sobrescribe datos. El modo demo usa un espacio de almacenamiento independiente de la versión anterior.

## 3. Conectar a Firebase de verdad (opcional para la demo; necesario para la BD en la nube)

Este proyecto incorpora Firebase Authentication, Firestore, Storage, Hosting y Cloud Functions. **No está conectado ni publicado en un proyecto real**, porque faltan los datos de tu cuenta Firebase, permisos y facturación. Las escrituras críticas se trasladaron a Cloud Functions para evitar que un cliente pueda alterar precios, roles, estados o stock desde la consola del navegador. La guía original es frontend-only; esta decisión agrega una capa de servidor para proteger datos.

Cloud Functions desplegadas y Cloud Storage requieren el plan Blaze de pago por uso, aunque existen cuotas sin costo. No se garantiza gratuidad. Si no deseas activar facturación, utiliza la demo local o explora Firebase Emulator Suite. El modo demo NO equivale a una prueba de integración con Firestore.

### Configuración

1. Instala Node.js 22 LTS, VS Code, Git y la CLI (`npm install -g firebase-tools`). Ejecuta `firebase login`.
2. Crea tu proyecto en [Firebase Console](https://console.firebase.google.com/). Activa Authentication → Correo/contraseña; crea Firestore en modo producción; configura Storage si vas a usar imágenes. Habilita Blaze solo si aceptas sus condiciones y configura alertas de presupuesto (no son límites duros).
3. Registra una aplicación web. Copia los valores reales del objeto `firebaseConfig` al archivo `public/js/firebase-config.js`. Cambia `mode` de `demo` a `firebase`. Conserva `emulator: false` para producción y verifica `storageBucket` (en proyectos nuevos suele terminar en `.firebasestorage.app`). No uses claves privadas ni archivos de cuenta de servicio en `public/`.
4. En `.firebaserc`, sustituye `TU-PROYECTO-ID-AQUI` por el ID real. Comprueba con `firebase projects:list`.
5. Instala las dependencias de Cloud Functions y despliega:

```bash
cd functions
npm install
cd ..
firebase deploy --only "firestore,storage,functions,hosting"
```

Si Storage pide permisos para acceder a Firestore desde sus reglas, acepta la configuración de IAM que indica Firebase. Para mostrar comprobantes privados con `getBlob`, configura CORS del bucket: modifica los orígenes de `cors.json` por tu dominio real y aplica con Google Cloud CLI, si está instalada y tienes permisos:

```bash
gcloud storage buckets update gs://TU-BUCKET --cors-file=cors.json
```

6. Abre la URL que imprime Firebase Hosting. Registra tu cuenta institucional. La primera cuenta es siempre cliente. En la consola Firestore, colección `usuarios`, abre el documento correspondiente al UID de Authentication y cambia `rol` a `administrador` (mantén `activo: true`). No permitas que usuarios normales cambien su rol.
7. Cierra sesión, vuelve a entrar, presiona `Ctrl+Shift+A` y pulsa **Cargar datos iniciales**. Crea las cuentas de reparto desde Usuarios.
8. Prueba los tres roles y las tres modalidades de entrega (domicilio, campus y retiro) en tu proyecto. Para usar información real añade verificación efectiva de correo institucional, políticas de privacidad, gestión de contraseñas y medidas antiabuso. La versión actual solo valida el formato y dominio del correo; no verifica la pertenencia a la universidad. Los pagos son registrados/revisados manualmente, no hay integración bancaria ni cuenta bancaria predefinida.

Fuentes técnicas oficiales: [Cloud Functions](https://firebase.google.com/docs/functions/get-started), [requisitos de facturación de Storage](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024), [Firestore](https://firebase.google.com/docs/firestore), [Storage web](https://firebase.google.com/docs/storage/web/download-files).

### Emuladores (alternativa local con herramientas Firebase)

Se incluyó la configuración de Emulator Suite en `firebase.json`; requiere CLI, Java compatible con la versión de Firestore Emulator y dependencias de `functions/`. Utiliza un ID `demo-...` y el mismo ID y bucket en la configuración web; cambia `mode:'firebase'` y `emulator:true`. Después ejecuta `firebase emulators:start --project demo-agromarket` y abre `http://localhost:5000`. Promueve el primer admin desde la UI del emulador (puerto 4000). El modo emulador y despliegue real no pudieron ejecutarse en este entorno; revisa la configuración del bucket y las reglas con tu instalación.

## 4. Archivos principales

```text
agromarket-uleam/
├── public/
│   ├── css/style.css            Diseño adaptable
│   ├── js/
│   │   ├── firebase-config.js   Configuración y selección de modo
│   │   ├── model.js             Clases, State, Strategy, validación
│   │   ├── seed.js              Datos de ejemplo
│   │   ├── db.js                Adaptadores demo y Firebase
│   │   ├── auth.js              Protección de rutas y atajo admin
│   │   └── app.js               Interfaz y eventos
│   ├── admin/                   Entradas HTML de administración
│   ├── repartidor/entregas.html  Entrada HTML del repartidor
│   └── *.html                   Entradas de cliente e inicio de sesión
├── functions/                   Operaciones autorizadas y transacciones
├── firestore.rules              Reglas de lectura por rol; sin escrituras directas
├── storage.rules                Reglas de carga y lectura de imágenes
├── firebase.json                Hosting, funciones, reglas y emuladores
├── .firebaserc                  ID del proyecto (reemplazar)
├── tests/                       Pruebas de dominio e interfaz
├── docs/                        Defensa, diagramas, capturas y validación
├── server.js                    Servidor HTTP local sin dependencias
└── INICIAR-DEMO.bat             Lanzador Windows
```

Consulta `docs/DEFENSA.md` para preparar la exposición, el modelo de clases, el modelo de datos, el flujo de estados y la relación con la rúbrica.

## 5. Verificaciones

`npm test` ejecuta 14 pruebas del dominio. `npm run check` verifica sintaxis de los scripts principales. Para el recorrido de UI opcional, instala Playwright para Python y Chromium y ejecuta `python tests/browser_demo.py`. Las pruebas del modelo y el recorrido de la interfaz en Chromium aislado pasaron (incluidas dirección a domicilio, tarifa, teléfono y generación del enlace WhatsApp); el navegador de este entorno bloqueó las URL locales, por lo que el recorrido usó sustitutos de almacenamiento y SHA-256 en una página aislada. No se ejecutaron pruebas de reglas/emuladores ni se desplegó Firebase. Consulta `docs/VALIDACION.md`.
