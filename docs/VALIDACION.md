# Registro de verificación — versión comidas

- `npm test`: 14 pruebas del dominio aprobadas, incluidas dirección, teléfono, tipo de zona, tarifa y rechazo de zonas incompatibles.
- `npm run check`: sintaxis válida de scripts principales.
- Chromium / Playwright en página aislada: registro, tres roles, transferencia de prueba, domicilio, cálculo de tarifa, enlace de WhatsApp con datos correctos, configuración del número, asignación, ETA, entrega, cancelación, devolución de stock y creación de registros. Se comprobó la URL sin enviar ningún mensaje.
- Capturas de pantalla del catálogo, login, pedido y administración incluidas.

## Límites

La prueba de interfaz usó sustitutos de almacenamiento y SHA-256 en una página aislada; no verifica persistencia real entre recargas ni comunicación con WhatsApp. No se ejecutaron Firebase Emulator Suite, pruebas de reglas ni despliegue real. Se requiere un número comercial autorizado y configurar el proyecto Firebase para producción. Menú, tarifas y cobertura son ficticios; las fotos pueden cargarse desde el panel de administración.
