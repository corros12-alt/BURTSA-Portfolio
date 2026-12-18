# Conectar servicios personales de Google

Los scripts se generan directamente en la interfaz de BURTSA. De este modo cada usuario tiene una clave privada distinta; no hay claves reales ni URL de despliegue incluidas aquí.

## Copias de seguridad · V3, archivo único

Si ya tienes el proyecto de copias, no crees otro. Copia el código V3 desde la aplicación (mantén BURTSA_BACKUP_TOKEN), sustituye Código.gs, guarda y actualiza la implementación existente con una nueva versión. Conserva /exec y la carpeta. Verifica y activa desde BURTSA. Se reemplaza siempre BURTSA-ULTIMA-COPIA.json; los archivos históricos previos no se borran. Las claves y los datos de la cartera no se incluyen en el código distribuido.

1. Abre BURTSA → Configuración → Configurar Google Drive.
2. Sigue el asistente de copias: copia el código indicado en un proyecto de Apps Script propio para las copias.
3. Ejecuta `configurarCopiasBurtsa` en el editor, autoriza el acceso y despliega la aplicación web.
4. Introduce la URL /exec y la clave privada correspondiente de ese proyecto en BURTSA y verifica la conexión.
5. Consulta el estado de las copias y usa Restaurar copia cuando sea necesario.

## Cotizaciones
1. En Configuración, selecciona Google Finance y crea una hoja propia dedicada a los precios.
2. Desde el asistente, genera y copia el código de cotizaciones V2.3. Pégalo en el Apps Script de esa hoja (no en el de las copias).
3. Ejecuta `configurarBurtsa`, autoriza y despliega como aplicación web siguiendo la interfaz.
4. Introduce la URL /exec y la clave privada, y prueba la conexión.
5. Si Google Finance no cubre algún valor, configura opcionalmente tu propia clave EODHD. Usa el botón de prueba con PPFB.
6. Si ni el servidor ni el navegador conectan a EODHD, usa la opción de Apps Script de cotizaciones: actualiza al código V2.3, ejecuta `autorizarCotizacionesBurtsa`, actualiza la implementación y activa esta ruta en Configuración.

Las instrucciones detalladas y las claves individuales se muestran en la aplicación. Mantén privadas tanto la clave como la URL de cada implementación. Los scripts de cotizaciones y copias son independientes.
