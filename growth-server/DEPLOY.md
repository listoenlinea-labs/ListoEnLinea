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
