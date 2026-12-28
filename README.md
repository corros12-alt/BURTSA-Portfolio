<div align="center">
  <img src="BURTSA-Desktop-3.0.2/web/logo-burtsa.png" alt="BURTSA Portfolio" width="430">

  <h1>BURTSA Portfolio</h1>

  <p><strong>Tu cartera de inversiones, bajo control.</strong></p>
  <p>Gestor personal de acciones, ETF y otros productos cotizados. Registra tus operaciones, sigue los precios de mercado y conoce la rentabilidad de tus inversiones desde un único lugar.</p>

  <p>
    <a href="https://github.com/corros12-alt/BURTSA-Portfolio/releases/tag/v3.1.1-desktop.1"><img alt="Versión 3.1.1" src="https://img.shields.io/badge/versi%C3%B3n-3.1.1-10b981"></a>
    <img alt="Windows 10 y 11 x64" src="https://img.shields.io/badge/Windows-10%20%2F%2011%20x64-0078D4">
    <a href="LICENSE"><img alt="Licencia GPL-3.0" src="https://img.shields.io/badge/licencia-GPL--3.0-blue"></a>
    <img alt="Idioma español" src="https://img.shields.io/badge/idioma-espa%C3%B1ol-64748b">
  </p>

  <p>
    <a href="#descargas"><strong>Descargar</strong></a> ·
    <a href="#funcionalidades">Funcionalidades</a> ·
    <a href="#primeros-pasos">Primeros pasos</a> ·
    <a href="#para-desarrolladores">Desarrollo</a> ·
    <a href="https://github.com/corros12-alt/BURTSA-Portfolio/issues">Reportar un problema</a>
  </p>
</div>

---

## Descargas

**BURTSA Portfolio 3.1.1 — edición de escritorio**  
Aplicación de escritorio independiente basada en Electron: incluye su propio Chromium y Node.js, sin necesidad de abrir Edge, Chrome ni el sitio web de BURTSA. Para Windows 10 y 11 de 64 bits. No requiere instalar Node.js.

Novedades de la 3.1.1:

- Catálogo ampliado: ETF principales de Lyxor (hoy Amundi), iShares y Vanguard UCITS verificados por ISIN, incluidos los del Euro Stoxx 50, y 18 criptomonedas como nuevo tipo de activo «Cripto» con cantidades fraccionarias. Bitcoin, Ethereum, XRP, BNB, Solana, Cardano, Polkadot, Litecoin, Bitcoin Cash, Uniswap y Stellar cotizan en euros con Google Finance; Dogecoin, TRON, Chainlink, Avalanche, Shiba Inu, Toncoin y NEAR, vía EODHD.
- Asistente de conexión con Google en Configuración: guía paso a paso para crear los Apps Script de cotizaciones y de copias, genera la clave en tu dispositivo, copia el código con un botón y verifica la URL antes de guardar la conexión cifrada. Si ya tienes un script creado, permite reconectarlo con tu clave actual sin pegar código ni redesplegar. Solo quedan manuales la autorización y el despliegue en tu cuenta de Google.

- Historial de copias locales con rotación (últimas 10, una al día y antes de cambios importantes), claves cifradas con la protección del sistema y notificaciones de alertas de precio en Windows y Android.
- Catálogo español completado (227 valores), protección de conflictos entre dispositivos y actualización automática de cotizaciones.
- Resultado y rentabilidad en euros para posiciones en divisa extranjera, con el tipo de cambio aplicado y su fecha, aunque falte el precio original de compra en esa divisa.
- Eliminar una compra concreta (un lote) desde Mi cartera, con confirmación y recálculo de posición, coste medio y FIFO. La eliminación se bloquea si hay ventas o splits que dependan de esa compra.
- Emparejamiento con QR para conectar el móvil sin teclear la URL ni la clave de copias: en el PC, Configuración → Conectar otro dispositivo; escanea el QR con la cámara y BURTSA en Android importa automáticamente tu última copia de Drive.
- Copia única automática en Google Drive: sobrescribe la copia anterior sin acumular archivos, con recuperación de copias de seguridad.
- Comprobación automática de nuevas versiones en GitHub.
- Probada en Windows y con 42 suites de pruebas automatizadas superadas.

| Edición | Descripción | Descarga |
|---|---|---|
| 🖥️ **Instalador** | Instala BURTSA en tu equipo y crea un acceso directo en el menú Inicio. | **[Descargar EXE](https://github.com/corros12-alt/BURTSA-Portfolio/releases/download/v3.1.1-desktop.1/BURTSA-Setup-3.1.1-Windows-x64.exe)** |
| 📦 **Portable** | Sin instalación: descomprime el archivo 7z en una carpeta y ejecuta BURTSA.exe. | **[Descargar portable 7z](https://github.com/corros12-alt/BURTSA-Portfolio/releases/download/v3.1.1-desktop.1/BURTSA-Portable-3.1.1-Windows-x64.7z)** |
| 💻 Código fuente de escritorio | Para consultar, modificar o compilar el proyecto. | [Código fuente ZIP](https://github.com/corros12-alt/BURTSA-Portfolio/releases/download/v3.1.1-desktop.1/BURTSA-Desktop-3.1.1-Codigo.zip) |
| 📖 Manual de usuario | Instalación, configuración, copias y publicación. | [Manual](https://github.com/corros12-alt/BURTSA-Portfolio/releases/download/v3.1.1-desktop.1/Manual-BURTSA-3.1.1.txt) |
| ☁️ Apps Script de copias V3 | Código del proyecto de copias de seguridad de Google Drive. | [BURTSA-AppsScript-Copias-V3.gs](https://github.com/corros12-alt/BURTSA-Portfolio/releases/download/v3.1.1-desktop.1/BURTSA-AppsScript-Copias-V3.gs) |
| 🔐 Integridad | Huellas SHA-256 de los archivos de la release. | [SHA256SUMS](https://github.com/corros12-alt/BURTSA-Portfolio/releases/download/v3.1.1-desktop.1/SHA256SUMS-BURTSA-3.1.1.txt) |
| 📱 **Android** | Aplicación para Android 8.0 o superior, con la misma interfaz 3.1.1. Instalación manual, fuera de Google Play. | **[Descargar APK](https://github.com/corros12-alt/BURTSA-Portfolio/releases/download/v3.1.1-android.1/BURTSA-Portfolio-3.1.1-android.apk)** |

**[Ver todas las versiones publicadas →](https://github.com/corros12-alt/BURTSA-Portfolio/releases)**

> [!IMPORTANT]
> Si actualizas desde una versión anterior, guarda primero una copia de seguridad de tu cartera. Para las copias en Google Drive es necesario actualizar el proyecto de Apps Script a la versión V3 desde la configuración de BURTSA. El instalador no dispone todavía de firma digital de código: comprueba los archivos con las huellas SHA-256 y no desactives las protecciones de tu sistema.

### Android: instalación y puesta en marcha

La edición de Android (`3.1.1-android.1`) requiere Android 8.0 o superior, pide permiso de Internet y, solo si activas las notificaciones de alertas, el de notificaciones; se instala manualmente, porque no está publicada en Google Play.

1. Descarga la APK desde la tabla anterior, directamente en el móvil o pasándola desde el PC.
2. Ábrela. Android pedirá permitir «instalar aplicaciones desconocidas» para la app desde la que la abras (Archivos, Chrome…): actívalo solo para esa app.
3. Instala y abre **BURTSA Portfolio**. Puedes explorarla primero con la cartera de demostración, sin introducir datos personales.
4. Para usar tu cartera real, la vía más fácil es el **emparejamiento con QR**: en el PC abre **Configuración → Conectar otro dispositivo** y escanea el código QR con la cámara del móvil. BURTSA se abrirá en Android, guardará la conexión de copias e importará automáticamente tu última copia de Drive, sin teclear la URL ni la clave. Trata ese QR como una contraseña: no compartas capturas y cierra la ventana del PC tras escanear. Si la cámara no lo reconoce, copia el código en el PC y pégalo en el móvil en **Configuración → Conectar con código**.
   - Alternativas: **copia JSON** (en el PC, **Configuración → Descargar copia JSON**; en el móvil, **Configuración → Importar copia JSON**) o configurar a mano la conexión de copias de Google Drive y restaurar la copia única.
5. Configura las cotizaciones en el móvil desde **Configuración**, con tu propio Apps Script de Google Finance o tu clave de EODHD. Las claves del PC no se transfieren solas.

Ten en cuenta que la cartera del móvil es independiente de la del PC y no se sincroniza automáticamente. Si usas la copia única de Drive desde ambos equipos, BURTSA detecta si la copia de Drive es más reciente que la conocida por ese equipo: avisa antes de sobrescribirla, ofrece importarla al abrir y pausa el guardado automático mientras decides. Las actualizaciones de Android también son manuales: instala la APK nueva encima de la anterior y los datos se conservan; antes, descarga una copia JSON por seguridad. Desinstalar la app borra su cartera local si no tienes copia en Drive o un JSON exportado.

Huella SHA-256 de la APK: `a3410844ad691eae92c01f4b407c5c72795abea370b72afe27144855c7c2b8ae`.

El código fuente de la edición de Android está en la carpeta [`android/`](android/), con instrucciones para recompilar la APK con tu propia clave de firma.

## ¿Qué es BURTSA?

BURTSA centraliza el seguimiento de tus inversiones personales, tanto si realizas una única compra como si construyes tus posiciones mediante varias operaciones en distintas fechas. Permite controlar qué has comprado, a qué precio, qué has vendido y cómo evoluciona tu cartera.

Es un gestor de seguimiento y registro, **no un bróker**. No realiza órdenes de compra o venta ni necesita acceso a tu cuenta en un intermediario financiero.

## Funcionalidades

| Área | Qué permite hacer |
|---|---|
| 📊 **Mi cartera** | Agrupar las compras de un mismo activo, consultar sus lotes y calcular el precio medio ponderado de adquisición. |
| 🚦 **Rentabilidad** | Comparar el coste de compra con la cotización, identificar ganancias y pérdidas mediante colores y consultar los resultados por activo. |
| 🌍 **Mercados y cotizaciones** | Buscar acciones, ETF, ETC y ETN de distintos mercados europeos e internacionales, incluidas materias primas cotizadas. |
| 💱 **Multidivisa** | Registrar el precio de compra en moneda original y el importe real liquidado en euros. Mostrar la cotización en su moneda cuando falte el cambio a EUR. |
| 💶 **Ventas e informes** | Registrar ventas parciales o totales, calcular el resultado realizado mediante FIFO y consultar informes anuales orientativos. |
| 💰 **Dividendos** | Detectar pagos históricos cuando el proveedor dispone de datos válidos y confirmarlos antes de contabilizarlos. |
| 📈 **Evolución y resultados** | Consultar la evolución histórica de la cartera, rentabilidad por empresa y simulación de ventas. |
| 🔔 **Alertas y seguimiento** | Añadir valores a una lista de seguimiento, establecer precios objetivo y recibir avisos en la aplicación cuando se alcancen. |
| 🔄 **Operaciones societarias** | Registrar splits y contrasplits y ajustar las posiciones correspondientes. |
| ☁️ **Copias de seguridad** | Crear una copia única automática en tu Google Drive al modificar la cartera, sobrescribiendo la anterior sin acumular archivos; recuperar una copia desde la aplicación. |
| 🔄 **Actualizaciones** | Comprueba automáticamente nuevas Releases y crea una copia local verificada antes de descargar una actualización. La instalación es manual. |

## Primeros pasos

### 1. Instala o abre BURTSA

**Instalador:** descarga el EXE de la sección anterior y sigue el asistente de instalación.


BURTSA 3.1.1 es una aplicación de escritorio independiente basada en Electron: se abre en su propia ventana, sin necesidad de Edge, Chrome ni ningún navegador.

### 2. Protege tu cartera con Google Drive

Puedes explorar el programa con la cartera de demostración, sin introducir información personal. Para trabajar con tu cartera real, configura una conexión de copias de seguridad con tu propio Google Drive:

1. Abre **Configuración → Configurar Google Drive**.
2. Sigue el asistente para configurar y autorizar tu propio proyecto de Google Apps Script.
3. Introduce la URL de la aplicación web y tu clave privada.
4. Verifica y activa la conexión.
5. Comprueba en Drive que se ha creado una copia y revisa cómo restaurarla.

Las copias de cada usuario se realizan en su propia cuenta de Google. No compartas la URL privada o la clave de conexión.

### 3. Conecta las cotizaciones

BURTSA admite Google Finance a través de Google Sheets y Apps Script. EODHD puede usarse de forma opcional como proveedor de respaldo.

En **Configuración**, sigue el asistente de cotizaciones y utiliza tus propias credenciales. Para más información, consulta las [instrucciones de Google Drive y Google Finance](apps-script/README.md).

> Las cotizaciones no son necesariamente en tiempo real. Su disponibilidad y retraso dependen del activo, el mercado y el proveedor. En modo respaldo, EODHD puede consultar el último cierre disponible. Algunos servicios o mercados pueden requerir una suscripción.

### 4. Registra tus operaciones

Añade tus compras con la fecha, el número de títulos, el precio y las comisiones. Para compras en divisa extranjera, registra también el importe real pagado en euros. BURTSA agrupará las posiciones y mostrará su rentabilidad.

### ¿Ya tienes una cartera en la versión web?

1. Guarda una copia JSON de tu cartera real o comprueba que existe una copia válida en tu Google Drive.
2. Abre la edición de escritorio y configura tu conexión a Drive.
3. Utiliza la opción **Restaurar copia** y comprueba los datos.
4. Vuelve a configurar las fuentes de cotizaciones y las credenciales personales.

Los datos y las claves de la versión web no se transfieren automáticamente al escritorio. No vuelvas a introducir operaciones que ya estén incluidas en la copia recuperada.

## Almacenamiento y privacidad

- El ejecutable de escritorio guarda la cartera en el perfil de Windows, en `%LOCALAPPDATA%\BURTSA Portfolio\cartera.json`. La interfaz también utiliza almacenamiento del navegador.
- La conexión a Google Drive permite guardar y recuperar copias en la cuenta del usuario. Mantén una copia externa verificada.
- Las fuentes de mercado y Apps Script reciben las consultas necesarias; la copia de Drive se envía al proyecto configurado por el usuario.
- En las ediciones de escritorio y Android, las claves de Drive, Google Finance y EODHD se guardan cifradas con la protección del sistema (DPAPI en Windows y Keystore en Android); las guardadas en claro por versiones anteriores se migran automáticamente al abrir. Solo la versión web histórica 2.16.2 puede guardarlas sin cifrar en el navegador. No las compartas ni las incluyas en incidencias, commits o archivos públicos.
- Para cerrar el servicio de escritorio, utiliza **Configuración → Cerrar BURTSA**. La desinstalación conserva la cartera local.

## Para desarrolladores

El repositorio incluye dos formas de ejecutar el proyecto.

### Versión web local (histórica, 2.16.2)

> [!WARNING]
> La raíz del repositorio conserva la versión web antigua 2.16.2, sin edición de compras ni copia única en Drive. La versión vigente es la 3.0.9 de escritorio y de Android de la sección de descargas. Esta modalidad se mantiene solo como referencia histórica.

Requiere [Node.js 22 o superior](https://nodejs.org/).

```bash
git clone https://github.com/corros12-alt/BURTSA-Portfolio.git
cd BURTSA-Portfolio
npm start
```

Abre [http://127.0.0.1:4173/](http://127.0.0.1:4173/) y conserva abierta la terminal. En Windows, también puedes usar `Iniciar-BURTSA.bat`. Esta modalidad no requiere dependencias npm externas.

Para compilar y verificar:

```bash
npm run build
npm test
npm run validate
```

### Edición de escritorio

El [código de escritorio](BURTSA-Desktop-3.0.2/) es una aplicación Electron independiente para Windows x64, con su propio Chromium y Node.js. Para desarrollo se necesitan Node.js 24 LTS y npm (no hacen falta en el equipo del usuario), y NSIS 3 para compilar el instalador.

```bash
cd BURTSA-Desktop-3.0.2
npm ci
npm test
npm start
```

En Windows, `npm run dist` genera la aplicación x64, el instalador y las huellas SHA-256 en `release/`. Consulta la [documentación técnica de escritorio](BURTSA-Desktop-3.0.2/README.md). GitHub Pages por sí solo no ejecuta las pasarelas HTTP del proyecto.

### Estructura del repositorio

| Carpeta | Contenido |
|---|---|
| `web/` | Interfaz y modelos de cartera |
| `worker/` | Servicio HTTP y conexiones a fuentes de mercado |
| `scripts/` | Construcción y servidor local de la edición web |
| `tests/` | Pruebas automatizadas de la edición web |
| `BURTSA-Desktop-3.0.2/` | Edición de escritorio Electron vigente, instalador y pruebas |
| `desktop/` | Ediciones de escritorio antiguas (2.16.2, 2.17.0 y 2.18.0), históricas |
| `android/` | Código fuente de la edición de Android e instrucciones de recompilación |
| `apps-script/` | Configuración de los servicios personales de Google |
| `docs/` | Documentación del proyecto |

## Historial y colaboración

- **[Historial de versiones](CHANGELOG.md)** — cambios e incorporaciones del proyecto.
- **[Releases](https://github.com/corros12-alt/BURTSA-Portfolio/releases)** — descargas de las versiones publicadas.
- **[Issues](https://github.com/corros12-alt/BURTSA-Portfolio/issues)** — errores y propuestas de mejora.

Si detectas un problema, indica la versión de BURTSA, la edición (escritorio o Android), el sistema operativo y los pasos para reproducirlo. Usa datos ficticios en las capturas y ejemplos; no adjuntes tu cartera, claves ni copias reales.

## Licencia y alcance

El repositorio está publicado bajo la licencia **[GNU General Public License v3.0](LICENSE)**.

BURTSA es una herramienta de registro y seguimiento. No opera en bolsa ni ofrece asesoramiento de inversión. Los informes fiscales y las estimaciones de rentabilidad son orientativos y deben contrastarse con los extractos del intermediario y la normativa aplicable.

---

<div align="center">
  <strong>BURTSA Portfolio</strong><br>
  Desarrollado para facilitar el control de las inversiones personales.<br><br>
  <a href="https://github.com/corros12-alt/BURTSA-Portfolio">Proyecto en GitHub</a> ·
  <a href="https://github.com/corros12-alt/BURTSA-Portfolio/releases">Descargas</a>
</div>
