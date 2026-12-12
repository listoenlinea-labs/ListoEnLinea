# Listo en Línea — AI Growth (fase 1)

El sitio público es HTML/CSS/JS (tiene CNAME). GoDaddy puede ser únicamente el registrador DNS: **GitHub Pages no ejecuta PHP ni variables de entorno de servidor**. Comprueba el plan contratado antes de publicar. No colocar contraseñas, hashes ni API keys en este repositorio público, ni en JavaScript, ni en archivos bajo el document root.

## Backend PHP en GoDaddy
1. Si tienes Web Hosting cPanel con PHP 8.1+ (preferiblemente una versión soportada), habilita PDO SQLite, mbstring y cURL. Si sólo tienes dominio, contrata/usa un servidor compatible; el DNS no es un backend.
2. Publica únicamente `growth-server/index.php` en el document root del backend (ej. `public_html/growth-api/index.php` si tu web se sirve desde ese mismo hosting). Configura HTTPS. Si la web se publica desde GitHub Pages, conserva su DNS y crea un subdominio para el backend, con TLS válido. Cambia el atributo `data-api` en index.html al URL HTTPS real de ese backend. Los orígenes permitidos son https://listoenlinea.com y https://www.listoenlinea.com. No configurar comodines CORS.
3. Crea un directorio **privado**, no accesible por HTTP, fuera del document root y de cualquier otro document root de la cuenta; permisos 700 y propietario del proceso PHP. Define GROWTH_DB_PATH como ruta absoluta a un archivo SQLite en ese directorio (el servicio lo crea con permisos restrictivos). Respaldar la BD fuera del servidor y probar restauración. No publicar datos reales en GitHub. Revisar aviso de privacidad, retención y procedimiento de eliminación antes de captar datos reales.
4. Define variables de entorno **del proceso PHP** en la configuración privada de tu hosting, no en el navegador. Si el plan no permite variables de entorno seguras, pide al proveedor la configuración de un pool PHP o utiliza otro backend; no uses archivos .env públicos.

| Variable | Uso |
|---|---|
| GROWTH_ADMIN_1_USER | Usuario individual del primer socio |
| GROWTH_ADMIN_1_HASH | Hash de contraseña del primer socio |
| GROWTH_ADMIN_2_USER | Usuario individual del segundo socio |
| GROWTH_ADMIN_2_HASH | Hash de contraseña del segundo socio |
| GROWTH_DB_PATH | Ruta absoluta privada a la BD |
| OPENAI_API_KEY | API key del proyecto, exclusivamente servidor |
| GROWTH_OPENAI_MODEL | Modelo disponible en la cuenta, compatible con Responses API |

Genera cada hash localmente (no pegues contraseña en chat ni en comandos que la dejen en historial). En terminal Bash con PHP:
```bash
read -rs -p "Contraseña nueva: " PASS; echo
printf '%s' "$PASS" | php -r 'echo password_hash(stream_get_contents(STDIN), PASSWORD_DEFAULT), PHP_EOL;'
unset PASS
```
Usar contraseñas aleatorias largas y distintas (si el algoritmo es bcrypt, máximo 72 bytes). Los hashes deben conservar literalmente todos sus caracteres, incluidos los signos $. No registrar usuarios públicamente. Cambiar/eliminar un hash invalida las sesiones de ese usuario. Para entrar: URL del backend con `?action=admin`. Cookie Secure/HttpOnly/SameSite Strict, sesión regenerada al iniciar y caducidad por inactividad. Añadir MFA o una puerta de acceso de identidad antes de producción si el hosting lo permite. 

## Alcance
- Chat con estética Magno/WhatsApp, logo Listo, lanzador azul, móvil/escritorio, respuestas OpenAI y traspaso a WhatsApp si falla.
- Formulario explícito de consentimiento que registra nombre, contacto y necesidad; el administrador cambia etapa y escribe notas. No se almacenan automáticamente transcripciones ni se entregan datos al modelo desde la BD.
- Panel privado con métricas de datos reales, no demos. No confirma fechas, reserva citas ni cotiza sin intervención humana. WhatsApp, Facebook, Instagram, calendario, publicaciones automáticas y recordatorios están pendientes de credenciales, webhooks oficiales y revisión de permisos.
- Límites de solicitudes por IP y globales, sin confiar en cabeceras reenviadas. Configurar alertas/cuotas del proveedor IA y protección antiabuso adicional si se requiere. El límite de solicitudes no es un límite exacto de dinero.
- No se cambia el hosting, DNS ni credenciales desde este PR. Verificar despliegue, HTTPS, funcionamiento del backend, API, sesión, CSRF, aislamiento de datos y comportamiento móvil en staging antes de publicar. No ejecutar escaneos activos sobre producción sin autorización.

## Pruebas
```bash
php -l growth-server/index.php
node --check assets/js/growth-assistant.js
```
