# Historial de versiones

## 3.1.5

- Alertas y Seguimiento unidas en una sola opción del menú lateral, **Seguimiento**: arriba los valores vigilados con su precio, objetivo, estado y aviso en la misma fila, y debajo **Alertas de mi cartera** con las alertas de las posiciones abiertas, incluidas las que quedaron sin posición abierta. Crear, editar, pausar, reactivar y eliminar alertas se hace desde Seguimiento sin salir de la vista; el resumen del panel principal pasa a llamarse «Seguimiento y alertas» y al pulsar una notificación del sistema se abre Seguimiento. La entrada Alertas del menú desaparece sin perder ninguna acción.
- Edición de Android 3.1.5 con la misma interfaz.
- 49 suites de pruebas automatizadas superadas.

## 3.1.4

- Configuración ordenada con un menú superior: al entrar en Configuración aparecen arriba las secciones Cotizaciones, Conectar Google, Copias y Drive, Notificaciones de alertas, Datos y privacidad y Versión. Al pulsar una opción solo se ve esa sección, con la activa marcada, y Notificaciones de alertas queda a un clic. No se pierde ninguna opción ni ningún formulario a medio rellenar; en el móvil el menú se desplaza en horizontal.
- Edición de Android 3.1.4 con la misma interfaz.
- 48 suites de pruebas automatizadas superadas.

## 3.1.3

- Actualizador automático en escritorio: el botón «Descargar e instalar actualización» descarga el instalador oficial de la release dentro de la app, verifica su huella SHA-256 contra el digest de GitHub si existe (si no coincide, descarta la descarga) y lo abre automáticamente, sin buscar el archivo descargado ni hacer doble clic. Windows puede pedir confirmación (SmartScreen/UAC) y cerrar BURTSA si el instalador lo pide. Antes se guarda y comprueba una copia local de la cartera, como hasta ahora. La descarga del portable sigue siendo manual.
- Edición de Android 3.1.3 con la misma interfaz; su actualizador propio no cambia.
- 47 suites de pruebas automatizadas superadas.

## 3.1.2

- Actualizador propio en Android: comprueba solo las versiones `-android.` de GitHub, descarga la APK desde dentro de la app verificando su huella SHA-256 y abre el instalador del sistema, que siempre pide confirmación (permiso `REQUEST_INSTALL_PACKAGES` y proveedor propio para servir la APK descargada). La 3.1.1 instalada seguirá abriendo GitHub; desde la 3.1.2 las actualizaciones serán dentro de la app. El actualizador de escritorio también reconoce el portable en 7z.
- Botón Borrar en cada posición de Mi cartera: elimina la posición entera (compras, ventas, dividendos, splits, alertas y cotización de ese valor) con confirmación que cuenta lo que se borra e instantánea previa en el historial local; si la instantánea no se puede guardar, no se borra nada.
- Nueva sección Posiciones cerradas en el menú lateral: cada ciclo vendido del todo con compras, ventas netas, dividendos, plusvalía/minusvalía realizada y rentabilidad, con filtro por ejercicio de cierre. Si un valor se recompró, el ciclo cerrado queda en el histórico y la posición abierta sigue en Mi cartera.
- Las bandas de Cartera personal y Google Drive conectado solo aparecen en Panel principal; el aviso de conflicto y el bloqueo de solo lectura siguen visibles en cualquier pestaña. El desplegable de lotes ya no lleva el encabezado «Lotes abiertos de…».
- Retiradas las pestañas Buscar valores y Cotizaciones: el buscador sigue en Nueva compra y Seguimiento, la cotización se ve en Mi cartera y vincular o actualizar un valor queda en el detalle Ver de Mi cartera.
- Edición de Android 3.1.2 con la misma interfaz.
- 46 suites de pruebas automatizadas superadas.

## 3.1.1

- Catálogo ampliado: 21 ETF/ETC de Lyxor (hoy Amundi) e iShares y 24 ETF Vanguard UCITS verificados por ISIN, incluidos los del Euro Stoxx 50, con cotizaciones en euros.
- 18 criptomonedas como nuevo tipo de activo «Cripto», con cantidades fraccionarias: Bitcoin, Ethereum, XRP, BNB, Solana, Cardano, Polkadot, Litecoin, Bitcoin Cash, Uniswap y Stellar cotizan en euros con Google Finance; Dogecoin, TRON, Chainlink, Avalanche, Shiba Inu, Toncoin y NEAR, vía EODHD. Si la hoja de Google no devuelve la divisa de un par cripto en euros, BURTSA la deduce del símbolo sin tocar el Apps Script.
- Asistente de conexión con Google en Configuración: guía paso a paso para crear los Apps Script de cotizaciones y de copias, genera la clave en el dispositivo, copia el código con un botón y verifica la URL antes de guardar la conexión cifrada. Si ya tienes un script creado, permite reconectarlo con tu clave actual sin pegar código ni redesplegar. Solo quedan manuales la autorización y el despliegue en tu cuenta de Google.
- Edición de Android 3.1.1 con la misma interfaz.
- 42 suites de pruebas automatizadas superadas.

## 3.1.0

- Versión local no publicada: primera compilación con el catálogo ampliado, las criptomonedas y el asistente de conexión, sustituida por la 3.1.1 con la reconexión usando la clave actual.

## 3.0.9

- Corrección de coherencia del precio en divisa extranjera: un precio original en divisa que no cuadra con el precio en euros y el tipo de cambio registrado ya no se conserva ni se muestra. El precio original solo se deriva cuando el cambio de la fecha exacta de compra lo hace matemáticamente coherente, marcado como calculado; sin ese cambio, el resultado principal en euros sigue funcionando sin inventar ningún cambio.
- Edición de Android 3.0.9 con la misma interfaz.
- 38 suites de pruebas automatizadas superadas.

## 3.0.8

- Formulario de compra simplificado: ya no se pide el precio unitario. Se introducen el número de títulos y el importe total pagado en euros (comisiones incluidas) y BURTSA calcula automáticamente el precio por título y el coste total de adquisición, en nueva compra y en edición.
- En divisa extranjera, el precio original solo se deriva si consta el tipo de cambio de la fecha exacta de compra, marcado como calculado; sin ese cambio, el resultado principal en euros sigue funcionando sin inventar ningún cambio.
- Edición de Android 3.0.8 con la misma interfaz.
- 38 suites de pruebas automatizadas superadas.

## 3.0.7

- Corrección: la banda de estado de Drive podía aparecer vacía en Mi cartera por una colisión de nombres interna (`historyRows`) introducida con el historial de copias; las instantáneas locales pasan a usar `snapshotRows` y la banda permanece oculta hasta tener contenido.
- Edición de Android 3.0.7 con la misma interfaz.
- 38 suites de pruebas automatizadas superadas.

## 3.0.6

- Historial de copias locales con rotación: una instantánea al día como máximo y otra antes de cambios importantes (importar, restaurar, eliminar una compra, sobrescribir en un conflicto o emparejar por QR), conservando las últimas 10 en cada dispositivo, restaurables desde Configuración → Copias. Sin tocar la copia única de Drive ni el Apps Script.
- Claves cifradas con la protección del sistema: las conexiones de Drive, Google Finance y EODHD se guardan cifradas (DPAPI en Windows, Keystore en Android) y las guardadas en claro por versiones anteriores se migran automáticamente al abrir.
- Notificaciones de alertas de precio en el sistema (Windows y Android), desactivadas por defecto y activables en Configuración, agrupadas y sin repetirse en cada refresco.
- Edición de Android 3.0.6 con la misma interfaz.
- 38 suites de pruebas automatizadas superadas.

## 3.0.5

- Catálogo español completado: 227 valores (122 del mercado continuo y 105 de BME Growth), con Reig Jofre y correcciones de ISIN de Aena y Ferrovial.
- Valores añadidos por ISIN: iShares Global Clean Energy Transition (IE00B1XNHC34), iShares Electric Vehicles and Driving Technology (IE00BGL86Z12), iShares Physical Gold ETC en Londres (IE00B4ND3602) e iShares Physical Silver ETC (IE00B4NCWG09).
- Protección de conflictos entre dispositivos: si la copia de Drive es más reciente que la conocida por este equipo, BURTSA avisa antes de sobrescribirla, ofrece importarla al abrir y pausa el guardado automático mientras se decide.
- Actualización automática de cotizaciones al abrir y periódicamente según el proveedor, con ajuste para desactivarla.
- Edición de Android 3.0.5 con la misma interfaz.
- 35 suites de pruebas automatizadas superadas.

## 3.0.4

- Resultado y rentabilidad en euros para posiciones en divisa extranjera: el valor actual se convierte con el tipo de cambio vigente y se compara con el coste en euros, incluyendo el efecto divisa, aunque falte el precio original de compra en esa divisa. La línea secundaria sigue mostrando el resultado en la divisa del valor cuando ese precio consta, y se indica el tipo de cambio aplicado y su fecha. Si no se puede obtener un cambio nuevo se usa el último conocido, señalado como tal; sin ningún cambio conocido el resultado queda en blanco.
- Edición de Android 3.0.4 con la misma interfaz.
- 32 suites de pruebas automatizadas superadas.

## 3.0.3

- Eliminar una compra concreta (un lote) desde Mi cartera, con confirmación y recálculo de posición, coste medio y FIFO. La eliminación se bloquea si hay ventas o splits que dependan de esa compra.
- Emparejamiento con QR para conectar el móvil: en el PC, Configuración → Conectar otro dispositivo muestra un código QR generado localmente; al escanearlo con la cámara, BURTSA en Android guarda la conexión de copias e importa automáticamente la última copia de Drive, sin teclear la URL ni la clave. El QR contiene la conexión de copias: trátalo como una contraseña y no compartas capturas. También se puede pegar el código manualmente en Configuración → Conectar con código.
- Edición de Android 3.0.3 con la misma interfaz, esquema burtsa://connect e importación automática al conectar.
- 31 suites de pruebas automatizadas superadas.

## 3.0.2

- Aplicación de escritorio independiente basada en Electron para Windows 10 y 11 de 64 bits, sin necesidad de abrir Edge, Chrome ni el sitio web de BURTSA.
- Edición de compras previamente registradas, con recálculo automático de posiciones, rentabilidad y resultados FIFO.
- Copia única automática en Google Drive: sobrescribe la copia anterior sin acumular archivos, con recuperación de copias de seguridad. Es necesario actualizar el proyecto de Apps Script de copias a la versión V3 desde la configuración de BURTSA.
- Comprobación automática de nuevas versiones en GitHub.
- Probada en Windows y con 29 suites de pruebas automatizadas superadas.

## 2.16.2

- Corrección de cotizaciones de iShares Physical Gold ETC (PPFB.XETRA): consulta directa del cierre del instrumento exacto.

- Conexión alternativa a EODHD mediante la aplicación propia de Apps Script y prueba de conectividad.

- Exportación del código fuente para ejecución local, con documentación y sin el manifiesto privado de alojamiento ni datos del usuario.

## 2.16.1

- EODHD como respaldo opcional de Google Finance y conservación de cotizaciones previas ante fallos.

- Identificación por símbolo, bolsa e ISIN; diagnóstico para ETC de oro.

## Versiones anteriores

- Cartera agrupada, FIFO, rentabilidad, informes, dividendos históricos, divisas, copias en Drive, splits, alertas, lista de seguimiento, simulador de ventas y catálogo ampliado.
