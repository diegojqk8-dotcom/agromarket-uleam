# Guía de defensa — Agro Market ULEAM

## 1. Problema, objetivo y solución

El Agro Market de la ULEAM necesita centralizar su menú de comidas preparadas, disponibilidad, pedidos, ubicación de entrega y asignación de repartidores, complementando la plataforma web con pedidos compartidos por WhatsApp. Se implementó un sistema de tres roles: cliente, administrador y repartidor.

**Objetivo general:** desarrollar una plataforma web para comprar desayunos, almuerzos, meriendas y bebidas, registrar pedidos con pago y ubicación, administrar inventario y controlar entregas aplicando modelado orientado a objetos y una base de datos NoSQL.

## 2. Arquitectura

```mermaid
flowchart LR
  A[Cliente / Administrador / Repartidor] --> B[HTML + CSS + app.js]
  B --> C[auth.js y model.js]
  B --> D[db.js: capa de datos]
  D --> E[Adaptador demo: localStorage]
  D --> F[Adaptador Firebase]
  F --> G[Authentication]
  F --> H[Firestore: lecturas autorizadas]
  F --> I[Cloud Functions: escrituras]
  F --> J[Storage: imágenes]
  I --> H
  I --> G
  I --> J
```

Cada pantalla usa la capa de datos; las reglas impiden escrituras directas desde los clientes. El backend verifica rol y usuario activo. El atajo Ctrl+Shift+A oculta el acceso administrativo en la navegación normal; el atajo no sustituye las reglas de seguridad.

## 3. Modelado orientado a objetos

El archivo `model.js` contiene clases reutilizadas en navegador y servidor. Las clases se modelaron explícitamente en vez de tratar el campo `rol` como una herencia simulada.

```mermaid
classDiagram
  class Usuario {
    +id
    +nombre
    +apellido
    +correo
    +rol
    +activo
    +inicio()
    +puede(accion, pedido)
    +desde(datos)$
  }
  class Cliente
  class Administrador
  class Repartidor
  Usuario <|-- Cliente
  Usuario <|-- Administrador
  Usuario <|-- Repartidor
  class Producto {
    +id
    +nombre
    +precio
    +stock_actual
    +categoria_id
    +validar(datos)$
  }
  class Pedido {
    +estado
    +cliente_id
    +repartidor_id
    +total
    +historial
    +crear(input, cliente, productos, zona)$
    +cambiarEstado(nuevo, actor, extra)
    +estimar(minutos, actor)
  }
  class DetallePedido {
    +producto_id
    +nombre_producto
    +cantidad
    +precio_unitario
    +subtotal
  }
  class PagoStrategy {
    +preparar(datos)
  }
  class PagoEfectivo
  class PagoTransferencia
  PagoStrategy <|-- PagoEfectivo
  PagoStrategy <|-- PagoTransferencia
  Cliente "1" --> "0..*" Pedido : realiza
  Repartidor "0..1" --> "0..*" Pedido : entrega
  Pedido "1" *-- "1..30" DetallePedido : contiene
  DetallePedido "0..*" --> "1" Producto : referencia
  Pedido ..> PagoStrategy : utiliza
```

**Herencia:** Cliente, Administrador y Repartidor extienden Usuario. Comparten identificación, nombre y correo. **Polimorfismo:** `Usuario.desde()` devuelve una instancia según el rol; las llamadas `inicio()` y `puede(accion,pedido)` se resuelven según la subclase. **Encapsulamiento:** `db.js` es la única capa de interfaz con almacenamiento; las funciones del modelo centralizan reglas y validaciones. **Strategy:** `PagoEfectivo` no requiere comprobante, `PagoTransferencia` sí; `estrategiaPago()` selecciona el comportamiento. **State:** una tabla de transiciones centralizada y `Pedido.cambiarEstado()` controlan el flujo de estados (implementación con máquina de estados, no una subclase por estado).

## 4. Modelo de datos Firestore

| Colección | Campos principales | Relaciones lógicas |
|---|---|---|
| `usuarios` | UID, nombre, apellido, correo, rol, activo | 1 cliente tiene N pedidos; un repartidor puede recibir N pedidos |
| `productos` | nombre, descripción, categoría_id, precio, stock_actual, unidad, imagen_url, activo | N productos pertenecen a una categoría |
| `pedidos` | cliente_id, cliente_nombre, tipo, destino, estado, subtotal, tarifa_envio, total, zona_id, bloque, piso, aula, direccion_domicilio, referencia, telefono, direccion_entrega, forma_pago, comprobante_path, repartidor_id, tiempo_estimado, notas, detalles[], historial[], created_at, updated_at | contiene detalles embebidos; referencia cliente, repartidor y zona |
| `categorias` | nombre, emoji, activo | 1 categoría a N productos |
| `zonas_delivery` | nombre, tipo (campus/domicilio), tarifa, activo | 1 zona a N pedidos delivery |
| `movimientos_stock` | producto_id, tipo, cantidad, motivo, usuario_id, created_at | audita entradas y salidas, N movimientos por producto |

```mermaid
flowchart TD
  U[usuarios] -->|cliente_id / repartidor_id| P[pedidos]
  C[categorias] -->|categoria_id| PR[productos]
  Z[zonas_delivery] -->|zona_id| P
  P --> D[detalles array embebido]
  P --> H[historial array embebido]
  D -->|producto_id| PR
  PR -->|producto_id| M[movimientos_stock]
  U -->|usuario_id| M
```

El precio, unidad y nombre se copian al detalle del pedido; las modificaciones posteriores al catálogo no alteran pedidos históricos. Las fotos de producto se almacenan en Storage y se guarda la URL; los comprobantes son privados, se guarda su ruta `comprobante_path` y se leen autenticados. En demo, la imagen se guarda localmente como data URL. Los movimientos y el historial se agregan, no se eliminan desde la aplicación. La contraseña de producción se administra en Authentication, no se guarda en Firestore.

Ejemplo de pedido (datos ficticios, campos resumidos):

```json
{
  "cliente_id": "cliente_uid",
  "tipo": "delivery",
  "estado": "pendiente",
  "subtotal": 5.0,
  "tarifa_envio": 2.0,
  "total": 7.0,
  "zona_id": "montecristi",
  "destino": "domicilio",
  "direccion_domicilio": "Barrio Centro, calle 10",
  "referencia": "Casa azul",
  "telefono": "0990000000",
  "direccion_entrega": "Montecristi — Barrio Centro, calle 10 — Ref.: Casa azul",
  "forma_pago": "efectivo",
  "comprobante_path": null,
  "repartidor_id": null,
  "detalles": [{"producto_id":"bolon","nombre_producto":"Bolón mixto","cantidad":2,"precio_unitario":2.5,"subtotal":5.0,"unidad":"plato"}],
  "historial": [{"estado_nuevo":"pendiente","fecha":"2026-01-01T12:00:00Z","nota":"Pedido creado","usuario_id":"cliente_uid"}]
}
```

## 5. Diagrama de estados del pedido

```mermaid
stateDiagram-v2
  [*] --> pendiente
  pendiente --> confirmado
  pendiente --> cancelado
  confirmado --> en_preparacion
  confirmado --> cancelado
  en_preparacion --> en_camino: delivery + repartidor
  en_preparacion --> listo_para_retirar: retiro
  en_camino --> entregado
  listo_para_retirar --> entregado
  entregado --> [*]
  cancelado --> [*]
```

La presentación describe cancelaciones desde estados válidos y menciona problemas de reparto. Se respetó estrictamente su tabla `TRANSICIONES_VALIDAS` (diapositiva 36): solo se cancela desde pendiente o confirmado; no se cancela en camino. Es una decisión para resolver la discrepancia entre esa tabla y la diapositiva 52.

## 6. Transacción de stock

Al crear un pedido en modo Firebase, `crearPedido()` ejecuta una transacción de Firestore: lee al usuario, productos y zona, valida cantidades y calcula el precio a partir de la base de datos, descuenta el stock de todos los artículos, registra movimientos y crea el pedido en un solo commit. Si no alcanza stock, la operación completa falla. Al cancelar se restituye el stock y se registran entradas en la misma transacción. Las transiciones finales no se pueden repetir.

En demo, las operaciones se escriben en un solo estado de localStorage con Web Locks cuando está disponible. Esto es una simulación; no es seguridad ni concurrencia de una base de datos real.

## 7. Rúbrica y evidencias

| Criterio | Peso | Evidencia que se debe mostrar |
|---|---:|---|
| Defensa | 30% | Explicar problema, arquitectura, archivos y recorrido del sistema |
| Diseño orientado a objetos | 25% | `model.js`: herencia, polimorfismo, Strategy, State, validación y encapsulamiento |
| Modelo de datos | 25% | Seis colecciones, relaciones, roles, detalle embebido y reglas |
| Funcionamiento | 20% | Registro → pedido → pago → confirmación → asignación → entrega; cancelación y stock |

## 8. Preguntas frecuentes para la exposición

- **¿Por qué Firestore y no SQL?** Firestore utiliza colecciones y documentos JSON. Se almacenan los detalles e historial embebidos para obtener un pedido completo con una lectura de su documento.
- **¿Qué evita que un cliente cambie su rol?** El servidor impone `rol:'cliente'` en registro, restringe la creación de usuarios de otros roles al administrador y Firestore deniega escrituras directas.
- **¿Cómo se evita sobreventa?** Las transacciones leen y escriben los stocks junto al pedido; Firestore reintenta si cambia la versión de los documentos y el dominio vuelve a comprobar disponibilidad.
- **¿Qué ocurre al modificar el precio?** Se aplica a nuevas compras; los detalles de pedidos existentes conservan su precio congelado.
- **¿Por qué se guardan las imágenes en Storage?** Firestore conserva información estructurada; Storage conserva archivos binarios. Las imágenes de comprobantes se protegen mediante reglas de acceso.
- **¿Cómo se demuestra el polimorfismo?** Se llama `inicio()` y `puede()` a objetos Usuario concretos, y cada subclase responde de acuerdo con su comportamiento.
- **¿Está listo para uso real?** La demo permite defender el flujo, y los archivos Firebase están preparados. Se requiere configurar y probar el proyecto remoto, verificar el correo institucional y endurecer seguridad, privacidad y operación para producción.

## 9. Ampliación: domicilio y WhatsApp

El modelo Pedido valida el destino y que la zona sea del mismo tipo. Para domicilio exige dirección y teléfono, y admite una referencia. La tarifa se obtiene de la zona guardada, no de un valor proporcionado por el cliente. Se mantienen las transiciones de State y la asignación a repartidores. WhatsApp es un canal complementario: después de guardar el pedido, la interfaz genera un mensaje desde el pedido registrado y crea un enlace `wa.me` codificando el texto. El usuario envía manualmente el mensaje. El número comercial es configurable; si no está definido, el usuario elige un contacto. No se realiza una segunda escritura de pedido ni se afirma que el mensaje fue recibido. Se conserva la autorización por roles y la restricción de correo institucional de la guía académica.
