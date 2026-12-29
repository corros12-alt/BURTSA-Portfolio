# BURTSA Portfolio 3.1.3 · Escritorio

Aplicación de escritorio basada en Electron. Incluye su propio Chromium y Node.js; no necesita abrir Edge, Chrome ni el sitio web de BURTSA. Conserva la interfaz y el modelo de cartera de 2.18.0.

## Novedades 3.1.3: actualizador automático de escritorio

En Windows, el botón «Descargar e instalar actualización» descarga el instalador oficial de la release dentro de la app, verifica su huella SHA-256 y lo abre automáticamente, sin buscar el archivo descargado ni hacer doble clic. Windows puede pedir confirmación (SmartScreen/UAC). Antes se guarda y comprueba una copia local de la cartera. La descarga del portable sigue siendo manual.

## Novedades 3.1.2: posiciones cerradas, borrar posición y menú más fino

Nueva sección Posiciones cerradas en el menú lateral, con cada ciclo vendido del todo, su plusvalía o minusvalía realizada, dividendos y rentabilidad, y filtro por ejercicio de cierre. Botón Borrar en cada posición de Mi cartera para eliminar la posición entera con confirmación e instantánea previa en el historial local. Las bandas de Cartera personal y Google Drive conectado solo aparecen en Panel principal (conflicto y solo lectura siempre visibles), el desplegable de lotes ya no lleva encabezado y desaparecen las pestañas Buscar valores y Cotizaciones. En Android, actualizador propio que descarga e instala la APK desde la app verificando su huella.

## Novedades 3.1.1: ETF, criptomonedas y asistente de conexión con Google

Catálogo ampliado con ETF principales de Lyxor (hoy Amundi), iShares y Vanguard UCITS verificados por ISIN, incluidos los del Euro Stoxx 50, y 18 criptomonedas como nuevo tipo de activo «Cripto» con cantidades fraccionarias y cotización en euros (Google Finance o EODHD según la moneda). Nuevo asistente de conexión con Google en Configuración: guía paso a paso para crear los Apps Script de cotizaciones y de copias, genera la clave en el dispositivo, copia el código con un botón y verifica la URL antes de guardar la conexión cifrada; si ya tienes un script creado, permite reconectarlo con tu clave actual sin pegar código ni redesplegar.

## Novedades 3.0.9: coherencia del precio en divisa extranjera

Un precio original en divisa extranjera que no cuadra con el precio en euros y el tipo de cambio registrado deja de conservarse y mostrarse: ya no pueden convivir un precio medio en euros y otro en divisa incompatibles entre sí. El precio original solo se deriva cuando el cambio de la fecha exacta de compra lo hace matemáticamente coherente, marcado como calculado; sin ese cambio, el resultado principal en euros sigue funcionando.

## Novedades 3.0.8: formulario de compra simplificado

Nueva compra y edición sin campo de precio unitario: se introducen el número de títulos y el importe total pagado en euros, con la comisión incluida en el total, y BURTSA muestra en vivo el precio unitario calculado y el coste total de adquisición. El coste, el coste medio, el FIFO y los informes no cambian. En divisa extranjera ya no se pide el precio unitario original; solo se deriva si consta el tipo de cambio de la fecha exacta de compra, marcado como calculado.

## Novedades 3.0.7: historial de copias, claves cifradas y notificaciones de alertas

Historial de copias locales con rotación: una instantánea al día como máximo y otra antes de cambios importantes (importar, restaurar, eliminar una compra, sobrescribir en un conflicto o emparejar por QR), conservando las últimas 10 en cada dispositivo y restaurables desde Configuración → Copias, sin crear una copia por cada operación y sin tocar la copia única de Drive ni el Apps Script. Las claves de Drive, Google Finance y EODHD se guardan cifradas con DPAPI de Windows (Keystore en Android) y las guardadas en claro por versiones anteriores se migran automáticamente al abrir. Las alertas de precio pueden avisar con una notificación del sistema, desactivada por defecto y activable en Configuración.

## Novedades 3.0.5: catálogo completo, conflictos entre dispositivos y cotizaciones automáticas

Catálogo español completado con 227 valores (continuo y BME Growth) y nuevos ETF/ETC por ISIN. Protección de conflictos: si otro dispositivo guardó una copia de Drive más reciente, BURTSA avisa antes de sobrescribirla y ofrece importarla al abrir. Actualización automática de cotizaciones al abrir y periódicamente según el proveedor.

## Novedades 3.0.4: resultado en euros en posiciones en divisa extranjera

Mi cartera muestra el resultado y la rentabilidad de cada posición en euros: valor actual convertido con el tipo de cambio vigente menos el coste en euros, incluyendo el efecto divisa, aunque falte el precio original de compra en esa divisa. Cuando ese precio consta, la línea secundaria muestra también el resultado en la divisa del valor. Se indica el tipo de cambio aplicado y su fecha; si no se puede obtener uno nuevo se usa el último conocido, señalado como tal, y sin ningún cambio conocido el resultado queda en blanco. Los totales de cartera incluyen estas posiciones convertidas.

## Novedades 3.0.3: eliminar una compra y emparejamiento con QR

Botón **Eliminar** junto a **Editar** en cada lote de Mi cartera y en la lista de compras del valor, para quitar por completo una compra introducida por error. Pide confirmación identificando la compra, recalcula posición, coste medio y FIFO, y bloquea la eliminación si las ventas o splits existentes quedarían incompatibles. No toca ventas, dividendos ni alertas.

Emparejamiento con QR: en Configuración, «Conectar otro dispositivo» muestra un código QR generado localmente en el PC con la conexión de copias. Al escanearlo con la cámara del móvil, BURTSA en Android guarda la conexión e importa automáticamente la última copia de Drive. El QR contiene la conexión de copias, así que debe tratarse como una contraseña: no compartas capturas y cierra la ventana tras escanear. La clave no va en ningún paquete ni en el repositorio; solo en esa imagen generada en tu PC. Alternativa manual: copiar el código y pegarlo en el móvil en Configuración → Conectar con código.

## Novedades 3.0.2: copia única en Drive

La copia automática se guarda siempre en **BURTSA-ULTIMA-COPIA.json**, en la carpeta privada ya configurada. Se actualiza el contenido del mismo archivo tras cada cambio y en la copia diaria. El nuevo protocolo `saveLatest` no permite que una versión de Apps Script antigua cree nuevas copias por accidente. Comprueba el hash SHA-256, evita reintentos antiguos sobre copias más nuevas y conserva la copia local pendiente hasta confirmación. Al confirmar, elimina las copias locales anteriores, no los datos de cartera. Las copias históricas creadas en Drive por versiones anteriores se mantienen y pueden restaurarse; elimínalas manualmente solo una vez comprobada la nueva.

**Actualización necesaria de Apps Script de copias:** abre Configuración → Configurar Google Drive → Copiar código de copias V3. En el proyecto ya existente de copias (no el de las cotizaciones), sustituye Código.gs, guarda, y usa Implementar → Gestionar implementaciones → Editar → Nueva versión → Implementar. Mantén la misma clave y URL /exec y vuelve a Verificar y activar. No es necesario crear otra carpeta. La cartera personal permanece en solo lectura hasta verificar V3 y guardar una copia cuando corresponda.

El formato de cartera y perfil de Electron no cambian. Conserva una exportación JSON manual si necesitas un punto de restauración histórico: las copias automáticas solo mantienen la última versión.

## Novedades 3.0.1: editar compras

- Botón **Eliminar** junto a **Editar** en los lotes de Mi cartera y en la lista de compras del valor: elimina una compra concreta introducida por error, con confirmación y recálculo de posición, coste medio y FIFO. Si hay ventas o splits que dependan de esa compra, la eliminación se bloquea con un aviso; nunca se borran ventas, dividendos ni alertas automáticamente.

- Botón **Editar** en cada posición de Mi cartera y del panel principal.
- Si existe una sola compra del símbolo, abre su formulario original; con varias, muestra el historial de compras para elegir una, incluidas las ya vendidas.
- Botón Editar en cada lote abierto; también desde el detalle de la posición y desde Operaciones.
- Conserva el identificador de la compra y los importes originales en divisa. Recalcula coste medio y resultados FIFO; impide cambios que dejen ventas o splits incompatibles con el historial. No modifica las órdenes registradas de venta.
- El requisito de verificar Drive y la copia automática tras guardar se mantienen.

## Actualizar desde 3.0.0 o 3.0.1

Guarda una copia de tu cartera, cierra BURTSA y ejecuta el nuevo instalador en la misma ubicación. No desinstales ni borres la carpeta de datos. Se conservan la cartera y el perfil de Electron con los ajustes de conexión ya existentes. Si la clave no se recordó o la sesión de Drive requiere verificación, vuelve a verificarla.

## Instalación y migración

Windows 10/11 x64. Cierra completamente BURTSA 2.x desde Configuración → Cerrar BURTSA y exporta una copia JSON de tu cartera real. Instala BURTSA 3; abre el nuevo acceso directo BURTSA Portfolio 3. La carpeta de instalación es independiente de la de 2.x. El programa utiliza el mismo archivo `%LOCALAPPDATA%\BURTSA Portfolio\cartera.json`. Antes de modificarlo crea `cartera-premigracion-3.0.0.json` si existía un archivo válido. No copies el archivo de la versión antigua encima de una cartera modificada. La carpeta de datos no se elimina al desinstalar.

El nuevo perfil de Electron es distinto al del navegador usado por 2.x. Las conexiones y preferencias privadas deben configurarse otra vez. En particular, vuelve a conectar tu Apps Script de Google Drive y de Google Finance (y EODHD si lo usas). Las copias del Drive permanecen allí. Si tu cartera no aparece, no añadas operaciones todavía; comprueba el archivo local o restaura una copia verificada.

## Desarrollo

- Node.js 24 LTS y npm para desarrollo; no se necesitan en el equipo del usuario.
- NSIS 3 (makensis) para compilar el instalador; configura MAKENSIS_PATH si no está en PATH.
- `npm ci`, `npm test`, `npm start`.
- `npm run dist` en Windows: genera la aplicación x64, usa el empaquetador NSIS personalizado y genera ZIP y SHA-256 en release/. No utiliza credenciales ni publica automáticamente.
- `npm run dist:builder` es un empaquetado alternativo convencional con electron-builder. Para mantener la misma ubicación de instalación en futuras versiones oficiales, se recomienda `npm run dist`.
- El workflow en .github/workflows/build-burtsa-3.yml compila la edición de Windows manualmente desde GitHub Actions. Genera artefactos, no publica Releases automáticamente. Una copia de ejemplo se conserva en github-workflow/.

Interfaz web empaquetada dentro de app.asar, protocolo local burtsa://app/, IPC con aislamiento de contexto y sandbox del renderer. No hay servidor web de Windows escuchando peticiones HTTP. Se reserva el puerto 38641 exclusivamente como bloqueo de coexistencia con 2.x (cualquier conexión se cierra sin servir datos). El relay HTTPS del proceso principal valida destinos y métodos; las credenciales se envían exclusivamente al servicio que el usuario configura. Las exportaciones JSON y las copias a Drive se conservan.

Las actualizaciones comprueban Releases del repositorio público, verifican una copia de cartera antes de descargar y nunca ejecutan el instalador automáticamente. Las descargas de actualizaciones se gestionan desde BURTSA; los enlaces de ayuda de proveedores pueden abrir el navegador por decisión explícita del usuario.

## Pruebas y estado

32 suites automatizadas (modelo, divisas, ventas FIFO, cotizaciones, Google, copias, dividendos, simulación, fiscalidad, alertas, migración, integridad de datos e IPC simulado; edición y eliminación de compras y UI, copia única V3) aprobadas. Los binarios x64 se empaquetaron desde Linux con el runtime oficial Electron verificado por SHA-256 y NSIS, y la edición 3.0.3 está probada en Windows. Los binarios no están firmados digitalmente.

Licencia del proyecto: GNU GPL v3. Electron y Chromium incluyen sus propias licencias de terceros en el paquete.
