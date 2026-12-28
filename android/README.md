# BURTSA Portfolio 3.1.1 — Android (código fuente)

Código fuente de la edición de Android de
[BURTSA Portfolio](https://github.com/corros12-alt/BURTSA-Portfolio),
correspondiente a la APK 3.1.1-android.1. Incluye el catálogo ampliado de ETF Lyxor/Amundi, iShares y Vanguard, las 18 criptomonedas, el asistente de conexión con Google con reconexión usando la clave actual, la corrección de coherencia del precio en divisa extranjera, el formulario de compra simplificado sin precio unitario, el historial de copias
locales con rotación, las claves cifradas con Android Keystore, las
notificaciones de alertas de precio, el catálogo español completo, la
protección de conflictos entre PC y móvil con la copia de Drive y la
actualización automática de cotizaciones. Licencia GPL-3.0.

Aplicación nativa mínima en Java con WebView que empaqueta la interfaz web
3.1.1. Paquete `com.burtsa.portfolio`, versión `3.1.1-android.1`,
Android 8.0 (API 26) o superior; permiso de Internet y, solo si activas
las notificaciones de alertas, POST_NOTIFICATIONS (Android 13+).

## Estructura

- `src/com/burtsa/portfolio/MainActivity.java` — app nativa: WebView,
  puente `window.BurtsaNative`, relay HTTPS con destinos autorizados,
  almacenamiento privado de la cartera, importación y exportaciones.
- `assets/web/` — interfaz de BURTSA 3.1.1 con las adaptaciones de Android
  (`android-bridge.js`, origen `https://burtsa.local/`, textos de
  actualizaciones).
- `res/` y `AndroidManifest.xml` — recursos y manifiesto.
- `build.sh` — compilación sin Gradle con aapt2, javac, d8, zipalign y
  apksigner.

## Recompilar

Requisitos: JDK 17 y Android SDK con platform 34 y build-tools 34.0.0.

La clave de firma no se publica. Antes de compilar, crea la tuya:

```bash
mkdir -p keystore
keytool -genkeypair -v -keystore keystore/burtsa-release.jks \
  -alias burtsa -keyalg RSA -keysize 2048 -validity 10000
cat > keystore/signing.properties <<'EOF'
storePassword=TU_CONTRASEÑA
keyPassword=TU_CONTRASEÑA
keyAlias=burtsa
EOF
./build.sh
```

`build.sh` deja la APK en el directorio padre. Usa por defecto
`~/workspace/android-toolchain/jdk` y `~/workspace/android-toolchain/sdk`;
se pueden cambiar con `JAVA_HOME` y `ANDROID_HOME`.

Ten en cuenta que una APK firmada con una clave distinta no puede instalarse
encima de otra firmada con la clave original conservando los datos: Android lo impide. Guarda bien
tu clave si vas a publicar actualizaciones de tu propia compilación, y no la
subas nunca al repositorio (el `.gitignore` de esta carpeta ya la excluye).
