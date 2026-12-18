# BURTSA Portfolio 2.16.2 – Escritorio para Windows

**Edición beta de escritorio (Windows 10/11, x64).**

Adaptación autónoma de BURTSA Portfolio 2.16.2. Contiene la aplicación completa y el servicio local dentro del ejecutable. No requiere instalar Node.js. Utiliza Microsoft Edge en modo aplicación si está disponible; si no, abre el navegador habitual.

Incluye compras agrupadas, precio medio ponderado, ventas FIFO, cotizaciones y divisas, dividendos históricos, informes, simulaciones, alertas, lista de seguimiento, evolución, splits, ETF y ETC, y copias a Google Drive.

## Uso

Consulta [el manual](Manual-BURTSA-2.16.2.txt). Los dos ejecutables comparten el archivo de cartera del usuario en `%LOCALAPPDATA%\BURTSA Portfolio\cartera.json`. La conexión personal a Drive y las fuentes de precios se configuran desde la aplicación, nunca mediante credenciales incluidas en el código.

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

**Licencia:** pendiente de elección por el titular. No se asigna una licencia de código abierto automáticamente.
