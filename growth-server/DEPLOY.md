# Listo en Línea — AI Growth: Hostinger

El dominio público listoenlinea.com permanece en GoDaddy/GitHub Pages. El backend dedicado se aloja en growth.listoenlinea.host (PHP 8.3). No se requiere modificar DNS ni desplegar el repositorio completo.

## Instalación
1. En el administrador de archivos exclusivo de growth.listoenlinea.host, crear growth-private al mismo nivel que public_html. Permisos de carpeta 700, config.php 600. No cambiar permisos de otros sitios ni usar 777.
2. Crear growth-private/config.php con el contenido de ejemplo (rellenar el hash localmente, no subir este archivo a GitHub):
```php
<?php
return [
    'GROWTH_ADMIN_1_USER' => 'admin',
    'GROWTH_ADMIN_1_HASH' => '',
    'GROWTH_DB_PATH' => __DIR__ . '/leads.sqlite',
    'OPENAI_API_KEY' => '',
    'GROWTH_OPENAI_MODEL' => '',
];
```
Generar el hash con PHP por SSH:
```bash
read -rs -p "Contraseña nueva: " PASS; echo
printf '%s' "$PASS" | php -r 'echo password_hash(stream_get_contents(STDIN), PASSWORD_DEFAULT), PHP_EOL;'
unset PASS
```
Copiar el hash completo en comillas simples. Usar una contraseña aleatoria larga exclusiva (máximo 72 bytes si bcrypt). Sólo se admite la cuenta ADMIN_1. Compartirla implica no distinguir las acciones de cada socio.
3. Descargar exclusivamente growth-server/index.php de la revisión aprobada y subirlo como public_html/index.php de este sitio. No subir config.php ni leads.sqlite al directorio público. Si existe un index.html de bienvenida por defecto, renombrar sólo ese archivo si se confirma que es el de este sitio nuevo.
4. Verificar HTTPS, extensiones PHP pdo_sqlite y mbstring; cURL se necesita para IA. El proceso PHP debe poder leer la configuración privada y crear SQLite allí. El código rechaza config o carpeta con permisos de grupo/otros, enlaces simbólicos en las rutas privadas y una ruta de BD distinta a la prevista. Si el servidor restringe el acceso mediante open_basedir, solicitar al proveedor permitir sólo el directorio privado del sitio; no mover secretos a public_html.
5. Abrir https://growth.listoenlinea.host/index.php?action=admin y probar inicio y cierre de sesión. Si da 503, revisar el registro de errores PHP, HTTPS, permisos, hash y extensiones sin imprimir configuración ni secretos. El backend también permite variables de entorno si no existe la carpeta de configuración.
6. Probar con datos ficticios el registro de prospectos, acceso no autenticado y ausencia de exposición de archivos privados. Revisar aviso de privacidad, retención, respaldos independientes y restauración antes de recibir datos reales. Sólo después de validar el backend, integrar el cambio de data-api de la portada mediante merge.
7. La API key y el modelo pueden quedar vacíos para usar login y CRM; las respuestas IA no funcionarán hasta configurar ambos con un modelo disponible compatible con Responses API y facturación. No compartir credenciales. WhatsApp humano es alternativa; Meta, calendario, publicación automática y seguimiento automático aún no están conectados.

## Seguridad
Cookie Secure/HttpOnly/SameSite Strict, CSRF, consultas parametrizadas, límites de solicitudes y sesiones con caducidad. Añadir MFA y protección antiabuso adicional antes de uso real. Un presupuesto de proyecto API no es necesariamente un límite duro de gasto. Los orígenes CORS permitidos son https://listoenlinea.com y https://www.listoenlinea.com.

## Pruebas
```bash
bash growth-server/tests/smoke.sh
```
El test crea un entorno temporal con config privada, prueba login sin API, acceso, consentimiento y permisos. No utiliza datos de producción.

## Actualización del centro de control (dashboard y recuperación)
Respaldar la base de datos y configuración en una ubicación privada antes de actualizar. Sustituir únicamente public_html/index.php por growth-server/index.php de la revisión aprobada. Las nuevas tablas se crean automáticamente sin eliminar los prospectos. Mantener permisos 700/600 y HTTPS. Los cambios de login, gráficas y CRM no requieren variables nuevas.

### Recuperación por correo
Añadir al array existente de config.php, sin eliminar las cinco claves actuales:
```php
'GROWTH_RESET_EMAIL' => '', // buzón administrativo previamente verificado por los socios
'GROWTH_RESET_FROM' => '', // remitente autorizado por el hosting
```
Confirmar que PHP mail() esté permitido y que el remitente esté autorizado y tenga SPF/DKIM apropiados. Probar entrega real, incluyendo spam. El destinatario no puede ser elegido por el solicitante. El enlace vence en 15 minutos, usa token aleatorio almacenado como hash, es de un solo uso y cambia el hash activo en SQLite (no la contraseña original ni config.php). El cambio invalida las sesiones anteriores en su siguiente solicitud. Cambiar GROWTH_ADMIN_1_HASH mediante SSH invalida la sustitución de contraseña en BD y recupera el control. Los respaldos de SQLite contienen hashes y mensajes privados, protegerlos. Restringir y evitar retener query strings con tokens en logs. Si mail() falla, usar recuperación por SSH, no debilitar permisos. No configurar un buzón que no controlen los socios.

### IA y Meta
El botón Probar conexión de OpenAI realiza una solicitud pequeña de Responses API y puede tener costo. Se guarda únicamente resultado y fecha, no token ni respuesta. El dashboard distingue una respuesta real del chat de un registro de prospecto. La facturación es independiente de ChatGPT. Configurar un identificador de modelo habilitado en el proyecto.

Para Meta, crear/configurar la aplicación de la empresa en https://developers.facebook.com/apps/ y obtener credenciales del negocio correcto (no reutilizar tokens de clientes). El alcance inicial utiliza Instagram profesional vinculado a una página de Facebook y el flujo Graph con Facebook Login; no Instagram Login independiente. Agregar las claves siguientes al array privado, únicamente cuando se tengan los valores reales:
```php
'GROWTH_META_API_VERSION' => '', // versión Graph admitida por la app, formato vNN.N
'GROWTH_WA_TOKEN' => '',
'GROWTH_WA_PHONE_ID' => '',
'GROWTH_META_PAGE_TOKEN' => '',
'GROWTH_FB_PAGE_ID' => '',
'GROWTH_IG_ACCOUNT_ID' => '',
'GROWTH_META_APP_SECRET' => '',
'GROWTH_META_VERIFY_TOKEN' => '', // aleatorio, al menos 24 caracteres
'GROWTH_META_INBOX_ENABLED' => '0',
```
Las pruebas autenticadas GET a Graph verifican acceso al ID, no envío de mensajes ni aprobación completa. Nunca mostrar tokens en capturas. Preparar el aviso de privacidad, accesos y política de retención antes de habilitar la bandeja. El webhook asume una sola app Meta (mismo App Secret). URL: https://growth.listoenlinea.host/index.php?action=meta_webhook . Habilitar con valor '1', registrar URL/token en Meta, suscribir mensajes de WhatsApp, Page y/o Instagram según productos y permisos disponibles. Se verifica firma HMAC del cuerpo, cuenta destinataria, texto, fecha y duplicados. Los mensajes de texto se guardan en SQLite privada; se descartan adjuntos y mensajes de eco. Se purgan mensajes de más de 30 días al abrir el panel o recibir un webhook; configurar purga programada y política de respaldos si se necesita retención estricta. La bandeja permite marcar atendidos, no enviar respuestas, publicar contenido ni convertir contactos en prospectos sin consentimiento. La atención saliente/automática requiere implementación y aprobación adicional. No declarar canal operativo solo porque pasó prueba de credenciales: probar webhook con mensaje de una cuenta autorizada.

### Pruebas
CI comprueba recuperación con correo simulado (no se envía correo real), invalidación del token, cambio de contraseña y webhook firmado con deduplicación. La entrega real del correo, las credenciales y autorización de Meta/OpenAI y el despliegue Hostinger requieren verificación en ese entorno. Probar en ventana privada y conservar una sesión SSH de recuperación.
