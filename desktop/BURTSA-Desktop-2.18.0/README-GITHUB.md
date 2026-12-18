<div align="center">
  <img src="desktop/BURTSA-Desktop-2.18.0/web/logo-burtsa.png" alt="BURTSA Portfolio" width="430">

  <h1>BURTSA Portfolio</h1>

  <p><strong>Tu cartera de inversiones, bajo control.</strong></p>
  <p>Gestor personal de acciones, ETF y otros productos cotizados. Registra tus operaciones, sigue los precios de mercado y conoce la rentabilidad de tus inversiones desde un único lugar.</p>

  <p>
    <a href="https://github.com/corros12-alt/BURTSA-Portfolio/releases/tag/v2.18.0-desktop.1"><img alt="Versión 2.18.0 beta" src="https://img.shields.io/badge/versi%C3%B3n-2.18.0%20beta-10b981"></a>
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

**BURTSA Portfolio 2.18.0 — edición de escritorio (beta)**  
Nueva identidad visual oficial: logotipo en la interfaz e iconos en Windows. Compatible con las carteras y actualizaciones de 2.17.0.
Para Windows 10 y 11 de 64 bits. No requiere instalar Node.js.

| Edición | Descripción | Descarga |
|---|---|---|
| 🖥️ **Instalador** | Instala BURTSA en tu equipo y crea un acceso directo en el menú Inicio. | **[Descargar EXE](https://github.com/corros12-alt/BURTSA-Portfolio/releases/download/v2.18.0-desktop.1/BURTSA-Setup-2.18.0-Windows-x64.exe)** |
| 📦 **Portable** | Descomprime el ZIP y abre BURTSA.exe, sin instalación. | **[Descargar ZIP](https://github.com/corros12-alt/BURTSA-Portfolio/releases/download/v2.18.0-desktop.1/BURTSA-Portable-2.18.0-Windows-x64.zip)** |
| 💻 Código fuente de escritorio | Para consultar, modificar o compilar el proyecto. | [Código fuente ZIP](https://github.com/corros12-alt/BURTSA-Portfolio/releases/download/v2.18.0-desktop.1/BURTSA-Desktop-2.18.0-Codigo.zip) |
| 📖 Manual de usuario | Instalación, configuración, copias y publicación. | [Manual](https://github.com/corros12-alt/BURTSA-Portfolio/releases/download/v2.18.0-desktop.1/Manual-BURTSA-2.18.0.txt) |
| 🔐 Integridad | Huellas SHA-256 de los archivos de la release. | [SHA256SUMS](https://github.com/corros12-alt/BURTSA-Portfolio/releases/download/v2.18.0-desktop.1/SHA256SUMS-BURTSA-2.18.0.txt) |

**[Ver todas las versiones publicadas →](https://github.com/corros12-alt/BURTSA-Portfolio/releases)**

> [!IMPORTANT]
> La edición de escritorio está en fase beta. Los binarios se han compilado para Windows x64 y las pruebas automatizadas se han ejecutado en un entorno de verificación Linux; falta validar la instalación y la ejecución en Windows real. Los ejecutables no tienen firma digital. Conserva una copia de tu cartera, comprueba los archivos y no desactives las protecciones de tu sistema.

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
| ☁️ **Copias de seguridad** | Crear copias automáticas en tu Google Drive al modificar la cartera y copias diarias cuando corresponda durante el uso de BURTSA; recuperar una copia desde la aplicación. |
| 🔄 **Actualizaciones** | Comprueba automáticamente nuevas Releases y crea una copia local verificada antes de descargar una actualización. La instalación es manual. |

## Primeros pasos

### 1. Instala o abre BURTSA

**Instalador:** descarga el EXE de la sección anterior y sigue el asistente de instalación.

**Portable:** extrae todos los archivos del ZIP y abre BURTSA.exe.

La aplicación abre una ventana de Microsoft Edge en modo aplicación si está disponible; si no, utiliza el navegador habitual. El servicio integrado se ejecuta en tu ordenador, en la dirección local `http://127.0.0.1:38641/`.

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
- La edición instalada y la portable del mismo PC utilizan el mismo archivo local. La portable no lleva automáticamente tus datos a otro equipo.
- La conexión a Google Drive permite guardar y recuperar copias en la cuenta del usuario. Mantén una copia externa verificada.
- Las fuentes de mercado y Apps Script reciben las consultas necesarias; la copia de Drive se envía al proyecto configurado por el usuario.
- Las claves recordadas en el navegador pueden almacenarse sin cifrado. No las compartas ni las incluyas en incidencias, commits o archivos públicos.
- Para cerrar el servicio de escritorio, utiliza **Configuración → Cerrar BURTSA**. La desinstalación conserva la cartera local.

## Para desarrolladores

El repositorio incluye dos formas de ejecutar el proyecto.

### Versión web local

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

El [código de escritorio](desktop/BURTSA-Desktop-2.18.0/) integra la interfaz web y el servicio local en un PE Windows x64 autónomo. Se construye de forma cruzada desde Linux x86_64 con Python 3, GCC y GNU binutils.

```bash
cd desktop/BURTSA-Desktop-2.18.0
python3 tools/build.py
```

Los ejecutables se generan en `output/`. Para las pruebas del servicio equivalente en Linux también se necesitan los encabezados de libcurl y Node.js 22+:

```bash
python3 tools/run_tests.py
```

Consulta la [documentación técnica de escritorio](desktop/BURTSA-Desktop-2.18.0/README.md). GitHub Pages por sí solo no ejecuta las pasarelas HTTP del proyecto.

### Estructura del repositorio

| Carpeta | Contenido |
|---|---|
| `web/` | Interfaz y modelos de cartera |
| `worker/` | Servicio HTTP y conexiones a fuentes de mercado |
| `scripts/` | Construcción y servidor local de la edición web |
| `tests/` | Pruebas automatizadas de la edición web |
| `desktop/BURTSA-Desktop-2.18.0/` | Edición de escritorio, instalador y pruebas |
| `apps-script/` | Configuración de los servicios personales de Google |
| `docs/` | Documentación del proyecto |

## Historial y colaboración

- **[Historial de versiones](CHANGELOG.md)** — cambios e incorporaciones del proyecto.
- **[Releases](https://github.com/corros12-alt/BURTSA-Portfolio/releases)** — descargas de las versiones publicadas.
- **[Issues](https://github.com/corros12-alt/BURTSA-Portfolio/issues)** — errores y propuestas de mejora.

Si detectas un problema, indica la versión de BURTSA, la edición (web, instalada o portable), el sistema operativo y los pasos para reproducirlo. Usa datos ficticios en las capturas y ejemplos; no adjuntes tu cartera, claves ni copias reales.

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
