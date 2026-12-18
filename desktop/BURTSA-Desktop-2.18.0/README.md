# BURTSA Portfolio 2.18.0 – Escritorio para Windows

**Edición beta de escritorio (Windows 10/11, x64).**

<img src="web/logo-burtsa.png" alt="BURTSA Portfolio" width="380">

Novedades de 2.18.0: logotipo aprobado en la barra lateral, favicon e icono de Windows de varias resoluciones en el ejecutable e instalador. Se conservan el almacenamiento local, el protocolo de escritorio y el comprobador de versiones de 2.17.0.

Adaptación autónoma de BURTSA Portfolio 2.18.0. Contiene la aplicación completa y el servicio local dentro del ejecutable. No requiere instalar Node.js. Utiliza Microsoft Edge en modo aplicación si está disponible; si no, abre el navegador habitual.

Incluye compras agrupadas, precio medio ponderado, ventas FIFO, cotizaciones y divisas, dividendos históricos, informes, simulaciones, alertas, lista de seguimiento, evolución, splits, ETF y ETC, y copias a Google Drive.

## Uso

Consulta [el manual](Manual-BURTSA-2.18.0.txt). Los dos ejecutables comparten el archivo de cartera del usuario en `%LOCALAPPDATA%\BURTSA Portfolio\cartera.json`. La conexión personal a Drive y las fuentes de precios se configuran desde la aplicación, nunca mediante credenciales incluidas en el código.

## Actualizaciones

Desde la versión 2.17.0, el programa comprueba automáticamente las últimas 30 Releases del [repositorio oficial](https://github.com/corros12-alt/BURTSA-Portfolio/releases) al iniciar y cada hora mientras está abierto. Se puede buscar manualmente desde Configuración y elegir si incluir betas. El acceso HTTPS está restringido al endpoint público de Releases; no se envía la cartera ni se requieren credenciales de GitHub.

Cuando el usuario elige descargar una versión compatible, el servicio local guarda y verifica `cartera-preactualizacion-2.18.0.json` antes de abrir el enlace al archivo oficial. La instalación sigue siendo manual: cerrar BURTSA antes de instalar o sustituir el ejecutable. La copia previa es independiente de las copias de Drive.

Publica la Release con etiqueta `v2.18.0-desktop.1` y los assets `BURTSA-Setup-2.18.0-Windows-x64.exe` y `BURTSA-Portable-2.18.0-Windows-x64.zip` (y el archivo de huellas). Para futuras versiones actualiza la constante CURRENT de `web/updates.js`, las referencias de versión y los nombres en el backend/build. El comprobador solo ofrece Releases publicadas con archivos de escritorio válidos y versiones posteriores.

## Estructura

- `web/`: interfaz y lógica de cartera (HTML/CSS/JavaScript).
- `src/`: servicio nativo en C, transporte HTTPS local, adaptador del worker y el instalador por usuario.
- `tools/build.py`: empaquetado PE x64 autónomo, con recursos e importaciones de DLL del sistema.
- `tests/`: pruebas del gestor, pasarelas de precios y servicio local, con datos ficticios.
- `apps-script/`: indicaciones para conexión individual a Google.

## Construcción y pruebas

Construcción cruzada desde Linux x86_64 con Python 3, GCC y GNU binutils:

```bash
python3 tools/build.py
```

Genera en `output/` el ejecutable de BURTSA y el instalador. No necesita instalar paquetes npm. Para probar el servicio equivalente en Linux también se necesitan los encabezados de libcurl y Node.js 22+:

```bash
python3 tools/run_tests.py
```

El servicio solo escucha en 127.0.0.1:38641. La pasarela nativa limita los destinos HTTPS a proveedores admitidos. Las pruebas de integración usan respuestas simuladas, no claves reales. La compilación no sustituye una prueba de instalación, apertura, persistencia, configuración de cotizaciones y desinstalación en un equipo Windows.

## Estado y privacidad

Los binarios son beta, compilados de forma cruzada y sin firma digital. Antes de distribuir como versión estable, validar en Windows x64, revisar seguridad, compatibilidad, copias y fuentes reales. Windows puede advertir sobre ejecutables no firmados. No desactives protecciones para ejecutarlos.

No publicar carteras, copias JSON, claves privadas, URL de Apps Script ni credenciales. Los datos se almacenan localmente y, si el usuario lo configura, en su propio Drive. Las cotizaciones pueden tener retraso o faltar. Los informes fiscales son orientativos.

**Licencia:** GPL-3.0, conforme al [repositorio del proyecto](https://github.com/corros12-alt/BURTSA-Portfolio/blob/main/LICENSE).
