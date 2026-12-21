# Publicar una versión de BURTSA en GitHub

El repositorio ya es público y está bajo licencia GPL-3.0. Esta es la lista
de comprobación para publicar una versión nueva.

## Antes de publicar

1. Sube la versión en el código y en la documentación: `package.json` de la
   edición correspondiente, README principal, CHANGELOG y manual.
2. Ejecuta las pruebas de la edición que publiques y comprueba que pasan.
3. Compila los binarios (instalador y portable de Windows, o APK de Android)
   y genera las huellas SHA-256 en formato estándar, una por línea:
   `huella  nombre-del-archivo`, sin comas, para que `sha256sum -c` lo acepte.
4. Revisa que ningún archivo contenga claves, tokens, URLs privadas de
   Apps Script ni datos de cartera. La clave de firma de Android nunca se
   sube al repositorio ni a la release.

## Crear la release

1. Etiqueta con el patrón de la edición: `vX.Y.Z-desktop.N` para escritorio
   y `vX.Y.Z-android.N` para Android.
2. Título claro, por ejemplo «BURTSA Portfolio 3.0.2 — Android».
3. Notas con las novedades y, si la instalación no es trivial, el tutorial
   de instalación y puesta en marcha.
4. Adjunta los binarios, el código fuente cuando corresponda, el manual,
   el Apps Script de copias si cambia, y el archivo SHA256SUMS.
5. Marca la release como *prerelease* mientras la versión no se considere
   estable; quita la marca cuando lo sea, y unifica el mensaje en el README.

## Después de publicar

1. Actualiza los enlaces de descarga del README principal a la nueva release.
2. Comprueba en la página pública que los enlaces descargan y que el
   tutorial se lee bien.
3. Añade la entrada correspondiente al CHANGELOG si no estaba.
