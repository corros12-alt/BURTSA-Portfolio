# BURTSA Portfolio

**Versión 2.16.2 · Código fuente para ejecución local**

BURTSA es una aplicación web en español para registrar y seguir inversiones personales. No ejecuta órdenes de bolsa ni se conecta a cuentas de intermediarios para operar.

## Funcionalidades

- Registro de compras y ventas, posiciones agrupadas y precio medio de compra ponderado.
- Cotizaciones y semáforo de rentabilidad, divisa original e importe de liquidación en euros.
- Cálculo FIFO de plusvalías y minusvalías, informe anual orientativo y exportación de datos.
- Registro y detección de dividendos históricos con confirmación, splits y contrasplits.
- Rentabilidad por activo, simulación de venta, evolución histórica, alertas y lista de seguimiento.
- Catálogo de acciones, ETF, ETC y ETN, con varios mercados europeos e internacionales.
- Google Finance vía Google Sheets y EODHD opcional como respaldo, incluido acceso mediante Apps Script.
- Copias automáticas locales y conexión personal a Google Drive para guardar y restaurar copias.

Las cotizaciones pueden tener retraso o faltar para determinados activos. EODHD en modo respaldo consulta el último cierre disponible. Las fuentes y sus límites dependen del proveedor y del plan de cada usuario. Los informes fiscales son orientativos: no sustituyen la comprobación de las normas y de los datos del intermediario.

## Ejecutar en Windows

1. Instala [Node.js](https://nodejs.org/) versión 22 o superior.
2. Descarga o clona este repositorio y abre su carpeta.
3. Haz doble clic en `Iniciar-BURTSA.bat`. Alternativamente, en una terminal ejecuta:

   ```bash
   npm start
   ```

4. Abre <http://127.0.0.1:4173/>. Deja abierta la ventana de terminal mientras uses BURTSA.
5. Puedes utilizar la demostración sin datos personales. Para tu cartera, configura tu propio Google Drive mediante las indicaciones que aparecen en la aplicación.

El proyecto está escrito en HTML, CSS y JavaScript, utiliza Node.js para servir la aplicación localmente y no necesita instalar dependencias npm externas. No es un instalador de escritorio ni un ejecutable autónomo.

## Configuración personal

Sigue los asistentes de la aplicación para conectar tu Google Drive, Google Sheets / Apps Script y, de forma opcional, tu clave EODHD. Los scripts se generan desde BURTSA con una clave individual. No utilices claves ni URL de otros usuarios. Lee [las indicaciones de configuración](apps-script/README.md).

La cartera se guarda en el navegador (por cada origen y perfil) y en copias que el usuario configura. Los datos del sitio alojado anteriormente no aparecen automáticamente en la instalación local: si tienes una copia válida, impórtala desde la interfaz de BURTSA. No incluyas esa copia en este repositorio.

## Estructura

| Directorio | Finalidad |
|---|---|
| `web/` | Interfaz, modelos de cartera, cotizaciones, configuración y copias |
| `worker/` | Servicio HTTP y pasarelas de datos |
| `scripts/` | Construcción, servidor local y validación |
| `tests/` | Pruebas automatizadas con datos ficticios |
| `apps-script/` | Instrucciones de Google Drive y cotizaciones |
| `docs/` | Información para publicar y contribuir |

## Comprobaciones de desarrollo

```bash
npm run build
npm test
npm run validate
```

Se generan los archivos de ejecución en `dist/`, que se excluyen del control de versiones. El servidor local escucha únicamente en la propia máquina. Para publicar la aplicación en Internet hace falta un alojamiento compatible con las funcionalidades HTTP del servidor; GitHub Pages por sí solo no ejecuta esas funciones.

## Privacidad y colaboración

No subas claves API, contraseñas, URL privadas, extractos de tu intermediario ni datos reales. El archivo `.gitignore` es una ayuda, no sustituye la revisión de los archivos antes de publicar. Puedes utilizar Issues para documentar errores sin datos personales.

**Licencia:** pendiente de elección por el titular del proyecto. Este paquete no incorpora una licencia de código abierto ni concede permisos adicionales. Antes de publicar el código para que terceros lo reutilicen, el titular debe elegir y añadir una licencia adecuada.
