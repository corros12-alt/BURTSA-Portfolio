package com.burtsa.portfolio;

import android.Manifest;
import android.app.Activity;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Semaphore;
import java.util.regex.Pattern;

import java.security.KeyStore;
import java.security.MessageDigest;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * BURTSA Portfolio for Android: a minimal native shell around the BURTSA
 * 3.0.3 web interface (assets/web), served locally as https://burtsa.local/
 * so localStorage/IndexedDB persist in the app's private data.
 *
 * The web layer expects window.BurtsaNative (see assets/web/android-bridge.js),
 * which is backed by the BurtsaAndroid JavascriptInterface below:
 *  - load/save/backupForUpdate: cartera.json in private storage, mirroring
 *    the desktop storage.cjs rules (never overwrite a malformed file).
 *  - relay: outbound HTTPS with the same destination allow-list as the
 *    desktop relay.cjs; redirects are returned, not followed.
 *  - secretEncrypt/secretDecrypt: connection secrets encrypted at rest with
 *    an AES/GCM key held in the Android Keystore (see assets/web/secrets.js);
 *    only ciphertext reaches WebView storage.
 *  - notificationStatus/requestNotifications/notifyAlerts: price-alert
 *    notifications on their own channel; POST_NOTIFICATIONS (Android 13+)
 *    is requested only when the user turns them on in Configuración.
 *  - installUpdate/openInstallSettings/versionName: in-app update. The APK
 *    of the exact GitHub -android. release is downloaded natively, its
 *    SHA-256 verified when GitHub provides a digest, and the system
 *    installer is opened from inside the app (Android always asks the user
 *    to confirm, and the per-app unknown-sources setting may be needed).
 *  - openData/saveFile: exports to the Downloads folder.
 *  - quit/printPage: close the app / Android print framework.
 */
public class MainActivity extends Activity {
    private static final String APP_HOST = "burtsa.local";
    private static final String APP_URL = "https://" + APP_HOST + "/index.html";
    private static final int FILE_CHOOSER_REQUEST = 4711;
    private static final int NOTIFICATION_PERMISSION_REQUEST = 4712;
    private static final String ALERTS_CHANNEL = "burtsa.alerts";
    private static final String EXTRA_OPEN_ALERTS = "burtsa.openAlerts";
    private static final long MAX_BOOK_BYTES = 16_000_000L;
    private static final int MAX_RESPONSE_BYTES = 17_000_000;

    private WebView webView;
    private String pendingPairingLink;
    private boolean pendingOpenAlerts;
    private boolean pageReady;
    private ValueCallback<Uri[]> filePathCallback;
    private final ExecutorService relayExecutor = Executors.newCachedThreadPool();
    private final ExecutorService updateExecutor = Executors.newSingleThreadExecutor();
    private final Semaphore relayPermits = new Semaphore(12);

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        webView = new WebView(this);
        setContentView(webView);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setSupportMultipleWindows(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(true);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        settings.setBuiltInZoomControls(true);
        settings.setDisplayZoomControls(false);
        settings.setTextZoom(100);

        webView.addJavascriptInterface(new NativeBridge(), "BurtsaAndroid");
        webView.setWebViewClient(new AppWebViewClient());
        webView.setWebChromeClient(new AppWebChromeClient());
        webView.setDownloadListener((url, userAgent, contentDisposition, mimeType, contentLength) -> {
            // blob:/data: exports are handled by android-bridge.js; anything
            // else is an external download for the system browser.
            if (url != null && (url.startsWith("http://") || url.startsWith("https://"))) {
                openExternal(Uri.parse(url));
            }
        });

        pendingPairingLink = pairingLinkFrom(getIntent());
        pendingOpenAlerts = getIntent() != null && getIntent().getBooleanExtra(EXTRA_OPEN_ALERTS, false);
        if (savedInstanceState != null && webView.restoreState(savedInstanceState) != null) {
            return;
        }
        webView.loadUrl(APP_URL);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        pendingPairingLink = pairingLinkFrom(intent);
        if (intent != null && intent.getBooleanExtra(EXTRA_OPEN_ALERTS, false)) pendingOpenAlerts = true;
        deliverPairingLink();
        deliverOpenAlerts();
    }

    // Only burtsa://connect links generated by BURTSA on the user's PC are
    // accepted. The link carries the backup connection; it is handed to the
    // web layer once and never logged or stored by native code.
    private String pairingLinkFrom(Intent intent) {
        if (intent == null || !Intent.ACTION_VIEW.equals(intent.getAction())) return null;
        Uri uri = intent.getData();
        if (uri == null || !"burtsa".equals(uri.getScheme()) || !"connect".equals(uri.getHost())) return null;
        String link = uri.toString();
        return link.length() <= 1024 ? link : null;
    }

    private void deliverPairingLink() {
        if (!pageReady || pendingPairingLink == null || webView == null) return;
        String link = pendingPairingLink;
        pendingPairingLink = null;
        String js = "window.BurtsaPairingConnect && window.BurtsaPairingConnect("
                + JSONObject.quote(link) + ");";
        webView.evaluateJavascript(js, null);
    }

    // Tapping a price-alert notification opens BURTSA on the alerts view.
    private void deliverOpenAlerts() {
        if (!pageReady || !pendingOpenAlerts || webView == null) return;
        pendingOpenAlerts = false;
        webView.evaluateJavascript("window.BurtsaOpenAlerts && window.BurtsaOpenAlerts();", null);
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) webView.saveState(outState);
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == FILE_CHOOSER_REQUEST && filePathCallback != null) {
            Uri[] results = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
            filePathCallback.onReceiveValue(results);
            filePathCallback = null;
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == NOTIFICATION_PERMISSION_REQUEST && webView != null) {
            String js = "window.BurtsaNotificationPermission && window.BurtsaNotificationPermission("
                    + JSONObject.quote(notificationStatus()) + ");";
            webView.evaluateJavascript(js, null);
        }
    }

    @Override
    protected void onDestroy() {
        relayExecutor.shutdownNow();
        updateExecutor.shutdownNow();
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    private void openExternal(Uri uri) {
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, uri);
            intent.addCategory(Intent.CATEGORY_BROWSABLE);
            startActivity(intent);
        } catch (ActivityNotFoundException e) {
            toast("No hay ninguna aplicación para abrir este enlace.");
        }
    }

    private void toast(String message) {
        runOnUiThread(() -> Toast.makeText(this, message, Toast.LENGTH_LONG).show());
    }

    // ---------------------------------------------------------------- assets

    private class AppWebViewClient extends WebViewClient {
        @Override
        public void onPageFinished(WebView view, String url) {
            super.onPageFinished(view, url);
            if (url != null && url.startsWith(APP_URL)) {
                pageReady = true;
                deliverPairingLink();
                deliverOpenAlerts();
            }
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (APP_HOST.equals(uri.getHost())) return false;
            String scheme = uri.getScheme();
            if ("http".equals(scheme) || "https".equals(scheme)
                    || "mailto".equals(scheme) || "tel".equals(scheme)) {
                openExternal(uri);
                return true;
            }
            return false;
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (!APP_HOST.equals(uri.getHost())) return null;
            String path = uri.getPath();
            if (path == null || path.equals("/")) path = "/index.html";
            // Reject any attempt to escape the asset root.
            if (path.contains("..")) return notFound();
            String assetPath = "web" + path;
            try {
                InputStream in = getAssets().open(assetPath);
                Map<String, String> headers = new HashMap<>();
                headers.put("Cache-Control", "no-store");
                headers.put("X-Content-Type-Options", "nosniff");
                headers.put("Referrer-Policy", "no-referrer");
                return new WebResourceResponse(mimeFor(path), "UTF-8", 200, "OK", headers, in);
            } catch (IOException e) {
                return notFound();
            }
        }

        private WebResourceResponse notFound() {
            Map<String, String> headers = new HashMap<>();
            headers.put("Cache-Control", "no-store");
            return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", headers,
                    new java.io.ByteArrayInputStream("No encontrado".getBytes(StandardCharsets.UTF_8)));
        }

        private String mimeFor(String path) {
            String p = path.toLowerCase(Locale.ROOT);
            if (p.endsWith(".html")) return "text/html";
            if (p.endsWith(".css")) return "text/css";
            if (p.endsWith(".js")) return "text/javascript";
            if (p.endsWith(".json")) return "application/json";
            if (p.endsWith(".png")) return "image/png";
            if (p.endsWith(".ico")) return "image/x-icon";
            if (p.endsWith(".svg")) return "image/svg+xml";
            return "application/octet-stream";
        }
    }

    private class AppWebChromeClient extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                         FileChooserParams params) {
            if (filePathCallback != null) {
                filePathCallback.onReceiveValue(null);
            }
            filePathCallback = callback;
            Intent intent = params.createIntent();
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            try {
                startActivityForResult(intent, FILE_CHOOSER_REQUEST);
            } catch (ActivityNotFoundException e) {
                filePathCallback = null;
                callback.onReceiveValue(null);
                toast("No hay ninguna aplicación para elegir archivos.");
                return false;
            }
            return true;
        }

        @Override
        public boolean onCreateWindow(WebView view, boolean isDialog, boolean isUserGesture,
                                      android.os.Message resultMsg) {
            // target=_blank links go to the system browser, not a second WebView.
            WebView transport = new WebView(MainActivity.this);
            transport.setWebViewClient(new WebViewClient() {
                @Override
                public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request) {
                    Uri uri = request.getUrl();
                    if (!APP_HOST.equals(uri.getHost())) openExternal(uri);
                    return true;
                }
            });
            WebView.WebViewTransport t = (WebView.WebViewTransport) resultMsg.obj;
            t.setWebView(transport);
            resultMsg.sendToTarget();
            return true;
        }
    }

    // ------------------------------------------------------------ native API

    private File bookFile() {
        return new File(getFilesDir(), "cartera.json");
    }

    private static void validateBook(String raw) throws Exception {
        if (raw == null || raw.getBytes(StandardCharsets.UTF_8).length > MAX_BOOK_BYTES) {
            throw new Exception("Archivo de cartera demasiado grande o no válido.");
        }
        JSONObject book = new JSONObject(raw);
        String mode = book.optString("mode", "");
        if (!mode.equals("real") && !mode.equals("demo")) {
            throw new Exception("Archivo de cartera no válido.");
        }
        JSONObject real = book.optJSONObject("real");
        JSONObject demo = book.optJSONObject("demo");
        if (real == null || demo == null
                || !(real.opt("purchases") instanceof JSONArray)
                || !(demo.opt("purchases") instanceof JSONArray)) {
            throw new Exception("Archivo de cartera no válido.");
        }
    }

    private String readBookRaw() throws IOException {
        File file = bookFile();
        if (!file.exists()) return null;
        if (file.length() > MAX_BOOK_BYTES) throw new IOException("Archivo demasiado grande.");
        try (InputStream in = new FileInputStream(file)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) != -1) out.write(buf, 0, n);
            return out.toString("UTF-8");
        }
    }

    private void atomicWrite(File dest, String raw) throws Exception {
        validateBook(raw);
        File tmp = new File(dest.getParentFile(), ".cartera-" + System.nanoTime() + ".tmp");
        try {
            try (FileOutputStream out = new FileOutputStream(tmp)) {
                out.write(raw.getBytes(StandardCharsets.UTF_8));
                out.flush();
                out.getFD().sync();
            }
            if (!tmp.renameTo(dest)) {
                // renameTo can fail across filesystems; same dir here, so treat as error.
                throw new IOException("No se pudo guardar la cartera.");
            }
        } finally {
            if (tmp.exists()) tmp.delete();
        }
    }

    /** Saves bytes into Downloads (MediaStore on API 29+, app documents dir before). */
    private String saveToDownloads(String name, String mime, byte[] bytes) throws IOException {
        String safeName = name.replaceAll("[\\\\/:*?\"<>|]", "_");
        if (safeName.isEmpty()) safeName = "burtsa-descarga";
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ContentValues values = new ContentValues();
            values.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
            values.put(MediaStore.Downloads.MIME_TYPE, mime);
            values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
            values.put(MediaStore.Downloads.IS_PENDING, 1);
            Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
            if (uri == null) throw new IOException("No se pudo crear el archivo en Descargas.");
            try (OutputStream out = getContentResolver().openOutputStream(uri)) {
                if (out == null) throw new IOException("No se pudo escribir en Descargas.");
                out.write(bytes);
            }
            values.clear();
            values.put(MediaStore.Downloads.IS_PENDING, 0);
            getContentResolver().update(uri, values, null, null);
            return "Descargas/" + safeName;
        }
        File dir = getExternalFilesDir(Environment.DIRECTORY_DOCUMENTS);
        if (dir == null) dir = getFilesDir();
        File dest = new File(dir, safeName);
        try (OutputStream out = new FileOutputStream(dest)) {
            out.write(bytes);
        }
        return dest.getAbsolutePath();
    }


    // Connection secrets (Drive/Google Finance/EODHD keys) are encrypted with
    // an AES-256/GCM key that never leaves the Android Keystore. The stored
    // value is base64(IV || ciphertext); plaintext exists only in memory.
    private static final String SECRET_KEY_ALIAS = "burtsa.secrets.v1";

    private SecretKey secretKey() throws Exception {
        KeyStore keyStore = KeyStore.getInstance("AndroidKeyStore");
        keyStore.load(null);
        if (keyStore.containsAlias(SECRET_KEY_ALIAS)) {
            return (SecretKey) keyStore.getKey(SECRET_KEY_ALIAS, null);
        }
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(SECRET_KEY_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build());
        return generator.generateKey();
    }

    private String encryptSecret(String plain) throws Exception {
        if (plain == null || plain.isEmpty() || plain.length() > 4096) {
            throw new IllegalArgumentException("Secreto no válido.");
        }
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, secretKey());
        byte[] iv = cipher.getIV();
        byte[] body = cipher.doFinal(plain.getBytes(StandardCharsets.UTF_8));
        byte[] packed = new byte[iv.length + body.length];
        System.arraycopy(iv, 0, packed, 0, iv.length);
        System.arraycopy(body, 0, packed, iv.length, body.length);
        return Base64.encodeToString(packed, Base64.NO_WRAP);
    }

    private String decryptSecret(String encoded) throws Exception {
        if (encoded == null || encoded.isEmpty() || encoded.length() > 8192) {
            throw new IllegalArgumentException("Secreto cifrado no válido.");
        }
        byte[] packed = Base64.decode(encoded, Base64.NO_WRAP);
        if (packed.length <= 12) throw new IllegalArgumentException("Secreto cifrado no válido.");
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, secretKey(), new GCMParameterSpec(128, packed, 0, 12));
        byte[] plain = cipher.doFinal(packed, 12, packed.length - 12);
        return new String(plain, StandardCharsets.UTF_8);
    }

    // Price-alert notifications on their own channel, so the user can mute
    // them in system settings without affecting anything else. The runtime
    // permission is requested only from Configuración, never at install.
    private NotificationManager notificationManager() {
        return (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
    }

    private void ensureAlertsChannel() {
        NotificationManager manager = notificationManager();
        if (manager == null || manager.getNotificationChannel(ALERTS_CHANNEL) != null) return;
        NotificationChannel channel = new NotificationChannel(
                ALERTS_CHANNEL, "Alertas de precio", NotificationManager.IMPORTANCE_DEFAULT);
        channel.setDescription("Avisos cuando una alerta de precio alcanza su objetivo.");
        manager.createNotificationChannel(channel);
    }

    private String notificationStatus() {
        NotificationManager manager = notificationManager();
        if (manager == null) return "unavailable";
        NotificationChannel channel = manager.getNotificationChannel(ALERTS_CHANNEL);
        if (channel != null && channel.getImportance() == NotificationManager.IMPORTANCE_NONE) {
            return "denied";
        }
        if (Build.VERSION.SDK_INT >= 33
                && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                        != PackageManager.PERMISSION_GRANTED) {
            boolean asked = getSharedPreferences("burtsa", MODE_PRIVATE)
                    .getBoolean("notificationsAsked", false);
            return asked ? "denied" : "prompt";
        }
        return manager.areNotificationsEnabled() ? "granted" : "denied";
    }

    private String requestNotifications() {
        String status = notificationStatus();
        if (!"prompt".equals(status)) return status;
        SharedPreferences prefs = getSharedPreferences("burtsa", MODE_PRIVATE);
        prefs.edit().putBoolean("notificationsAsked", true).apply();
        requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},
                NOTIFICATION_PERMISSION_REQUEST);
        return "prompt";
    }

    private boolean notifyAlerts(String title, String body, String tag) {
        if (title == null || title.isEmpty() || title.length() > 120
                || body == null || body.isEmpty() || body.length() > 600
                || tag == null || !tag.matches("^[a-z0-9-]{1,40}$")) {
            return false;
        }
        if (!"granted".equals(notificationStatus())) return false;
        NotificationManager manager = notificationManager();
        if (manager == null) return false;
        ensureAlertsChannel();
        Intent intent = new Intent(this, MainActivity.class);
        intent.putExtra(EXTRA_OPEN_ALERTS, true);
        intent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pending = PendingIntent.getActivity(this, tag.hashCode(), intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        int icon = getResources().getIdentifier("ic_launcher", "mipmap", getPackageName());
        if (icon == 0) icon = android.R.drawable.stat_notify_more;
        Notification notification = new Notification.Builder(this, ALERTS_CHANNEL)
                .setSmallIcon(icon)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new Notification.BigTextStyle().bigText(body))
                .setContentIntent(pending)
                .setAutoCancel(true)
                .build();
        // Same tag replaces the previous alert notification instead of stacking.
        manager.notify(tag, tag.hashCode(), notification);
        return true;
    }

    // ------------------------------------------------------------- updates
    // In-app update: only the exact APK asset of a BURTSA -android. release
    // on GitHub, downloaded natively, SHA-256 verified when GitHub provides
    // a digest, then handed to the system installer. The user never has to
    // browse GitHub; Android still asks them to confirm the installation.

    private static final Pattern UPDATE_ASSET = Pattern.compile(
            "^BURTSA-Portfolio-(\\d+\\.\\d+\\.\\d+)-android\\.apk$");
    private static final long MAX_APK_BYTES = 64_000_000L;

    private String appVersionName() {
        try {
            String name = getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
            return name == null ? "" : name;
        } catch (Exception e) {
            return "";
        }
    }

    private boolean canInstallPackages() {
        // minSdk is 26, so canRequestPackageInstalls always exists.
        return getPackageManager().canRequestPackageInstalls();
    }

    private void openInstallSettings() {
        Intent intent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:" + getPackageName()));
        try {
            startActivity(intent);
        } catch (ActivityNotFoundException e) {
            toast("Abre Ajustes → Aplicaciones → BURTSA Portfolio → Instalar aplicaciones desconocidas.");
        }
    }

    private static String sha256Hex(File file) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        try (InputStream in = new FileInputStream(file)) {
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) != -1) digest.update(buf, 0, n);
        }
        StringBuilder hex = new StringBuilder();
        for (byte b : digest.digest()) hex.append(String.format(Locale.ROOT, "%02x", b));
        return hex.toString();
    }

    private void downloadApk(String url, File dest) throws Exception {
        String current = url;
        for (int hop = 0; hop <= 5; hop++) {
            URL u = new URL(current);
            String host = u.getHost();
            // GitHub release downloads redirect to its asset CDN; nowhere else.
            if (!"https".equals(u.getProtocol())
                    || !(host.equals("github.com")
                         || host.equals("objects.githubusercontent.com")
                         || host.equals("release-assets.githubusercontent.com"))) {
                throw new Exception("Destino de descarga no autorizado.");
            }
            HttpURLConnection conn = (HttpURLConnection) u.openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(60000);
            conn.setRequestProperty("User-Agent", "BURTSA-Portfolio-Android");
            conn.setRequestProperty("Accept-Encoding", "identity");
            int status = conn.getResponseCode();
            if (status >= 300 && status < 400) {
                String location = conn.getHeaderField("Location");
                conn.disconnect();
                if (location == null || location.isEmpty()) {
                    throw new Exception("La descarga no se pudo completar.");
                }
                current = new URL(u, location).toString();
                continue;
            }
            if (status != 200) {
                conn.disconnect();
                throw new Exception("GitHub respondió " + status + " al descargar la actualización.");
            }
            File tmp = new File(dest.getParentFile(), dest.getName() + ".part");
            try (InputStream in = conn.getInputStream();
                 FileOutputStream out = new FileOutputStream(tmp)) {
                byte[] buf = new byte[16384];
                long total = 0;
                int n;
                while ((n = in.read(buf)) != -1) {
                    total += n;
                    if (total > MAX_APK_BYTES) {
                        throw new Exception("La actualización descargada es demasiado grande.");
                    }
                    out.write(buf, 0, n);
                }
                out.flush();
                out.getFD().sync();
            } finally {
                conn.disconnect();
            }
            if (dest.exists() && !dest.delete()) {
                tmp.delete();
                throw new Exception("No se pudo guardar la actualización descargada.");
            }
            if (!tmp.renameTo(dest)) {
                tmp.delete();
                throw new Exception("No se pudo guardar la actualización descargada.");
            }
            return;
        }
        throw new Exception("La descarga no se pudo completar.");
    }

    /** Returns "installing" or "needs-permission". Runs off the UI thread. */
    private String installUpdate(String url, String name, String digest) throws Exception {
        java.util.regex.Matcher m = name == null ? null : UPDATE_ASSET.matcher(name);
        if (m == null || !m.matches()) throw new Exception("Actualización no válida.");
        String expectedPrefix = "https://github.com/corros12-alt/BURTSA-Portfolio/releases/download/v"
                + m.group(1) + "-android.";
        if (url == null || !url.startsWith(expectedPrefix)
                || !url.endsWith("/" + name)
                || !url.substring(expectedPrefix.length(), url.length() - name.length() - 1)
                        .matches("[1-9]\\d*")) {
            throw new Exception("Actualización no válida.");
        }
        String expectedDigest = digest == null ? "" : digest.trim().toLowerCase(Locale.ROOT);
        if (!expectedDigest.isEmpty() && !expectedDigest.matches("[0-9a-f]{64}")) {
            throw new Exception("Actualización no válida.");
        }
        File dir = UpdateFileProvider.updateDir(this);
        if (!dir.isDirectory() && !dir.mkdirs()) {
            throw new Exception("No se pudo preparar la descarga de la actualización.");
        }
        File dest = new File(dir, name);
        // Reuse an already downloaded, verified APK (e.g. after the user
        // grants the unknown-sources setting and taps install again).
        boolean reuse = dest.isFile() && dest.length() > 0
                && (expectedDigest.isEmpty() || expectedDigest.equals(sha256Hex(dest)));
        if (!reuse) {
            downloadApk(url, dest);
            if (!expectedDigest.isEmpty() && !expectedDigest.equals(sha256Hex(dest))) {
                dest.delete();
                throw new Exception("La huella SHA-256 de la actualización no coincide; se ha descartado la descarga.");
            }
        }
        if (!canInstallPackages()) return "needs-permission";
        runOnUiThread(() -> {
            Intent intent = new Intent(Intent.ACTION_VIEW);
            intent.setDataAndType(UpdateFileProvider.uriFor(name), UpdateFileProvider.APK_MIME);
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            try {
                startActivity(intent);
            } catch (ActivityNotFoundException e) {
                toast("Android no encontró el instalador de aplicaciones.");
            }
        });
        return "installing";
    }

    public class NativeBridge {
        @JavascriptInterface
        public String load() {
            try {
                String raw = readBookRaw();
                return raw == null ? "" : raw;
            } catch (Exception e) {
                return "ERROR:" + e.getMessage();
            }
        }

        @JavascriptInterface
        public String save(String raw) {
            try {
                // A malformed or unreadable existing file must never be replaced.
                String existing = readBookRaw();
                if (existing != null) validateBook(existing);
                atomicWrite(bookFile(), raw);
                return "OK";
            } catch (Exception e) {
                return "ERROR:" + e.getMessage();
            }
        }

        @JavascriptInterface
        public String backupForUpdate() {
            try {
                String raw = readBookRaw();
                if (raw == null) return "ERROR:No hay cartera guardada.";
                File dest = new File(getFilesDir(), "cartera-preactualizacion-android.json");
                atomicWrite(dest, raw);
                if (!raw.equals(readFile(dest))) {
                    return "ERROR:No se pudo verificar la copia.";
                }
                return "OK";
            } catch (Exception e) {
                return "ERROR:" + e.getMessage();
            }
        }

        private String readFile(File file) throws IOException {
            try (InputStream in = new FileInputStream(file)) {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buf = new byte[8192];
                int n;
                while ((n = in.read(buf)) != -1) out.write(buf, 0, n);
                return out.toString("UTF-8");
            }
        }

        /** Android equivalent of "open data folder": export cartera.json to Downloads. */
        @JavascriptInterface
        public String openData() {
            try {
                String raw = readBookRaw();
                if (raw == null) return "ERROR:Todavía no hay cartera guardada.";
                String stamp = new SimpleDateFormat("yyyyMMdd-HHmmss", Locale.ROOT).format(new Date());
                String where = saveToDownloads("cartera-burtsa-" + stamp + ".json",
                        "application/json", raw.getBytes(StandardCharsets.UTF_8));
                toast("Cartera exportada a " + where);
                return "OK";
            } catch (Exception e) {
                return "ERROR:" + e.getMessage();
            }
        }

        @JavascriptInterface
        public String saveFile(String name, String mime, String base64) {
            try {
                if (base64 == null || base64.length() > 48_000_000) {
                    return "ERROR:Archivo demasiado grande.";
                }
                byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
                String where = saveToDownloads(name == null ? "burtsa-descarga" : name,
                        mime == null || mime.isEmpty() ? "application/octet-stream" : mime, bytes);
                toast("Guardado en " + where);
                return "OK";
            } catch (Exception e) {
                return "ERROR:" + e.getMessage();
            }
        }

        @JavascriptInterface
        public boolean secretAvailable() {
            try {
                secretKey();
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public String secretEncrypt(String plain) {
            try {
                return encryptSecret(plain);
            } catch (Exception e) {
                return "ERROR:" + e.getMessage();
            }
        }

        @JavascriptInterface
        public String secretDecrypt(String cipher) {
            try {
                return decryptSecret(cipher);
            } catch (Exception e) {
                return "ERROR:" + e.getMessage();
            }
        }

        @JavascriptInterface
        public String notificationStatus() {
            return MainActivity.this.notificationStatus();
        }

        @JavascriptInterface
        public String requestNotifications() {
            // Permission dialogs must run on the UI thread.
            runOnUiThread(() -> MainActivity.this.requestNotifications());
            return MainActivity.this.notificationStatus();
        }

        @JavascriptInterface
        public boolean notifyAlerts(String title, String body, String tag) {
            try {
                return MainActivity.this.notifyAlerts(title, body, tag);
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public void quit() {
            runOnUiThread(() -> finish());
        }

        @JavascriptInterface
        public void printPage() {
            runOnUiThread(() -> {
                if (webView == null) return;
                PrintManager manager = (PrintManager) getSystemService(PRINT_SERVICE);
                if (manager == null) return;
                PrintDocumentAdapter adapter = webView.createPrintDocumentAdapter("BURTSA Portfolio");
                manager.print("BURTSA Portfolio", adapter, new PrintAttributes.Builder().build());
            });
        }

        @JavascriptInterface
        public String versionName() {
            return appVersionName();
        }

        @JavascriptInterface
        public String openInstallSettings() {
            runOnUiThread(() -> MainActivity.this.openInstallSettings());
            return "OK";
        }

        @JavascriptInterface
        public void installUpdate(final int id, final String url,
                                  final String name, final String digest) {
            updateExecutor.execute(() -> {
                try {
                    String result = MainActivity.this.installUpdate(url, name, digest);
                    String js = "window.__burtsaUpdateResolve(" + id + ","
                            + JSONObject.quote(JSONObject.quote(result)) + ")";
                    runOnUiThread(() -> {
                        if (webView != null) webView.evaluateJavascript(js, null);
                    });
                } catch (Exception e) {
                    String msg = e.getMessage();
                    String js = "window.__burtsaUpdateReject(" + id + ","
                            + JSONObject.quote(msg == null || msg.isEmpty()
                                    ? "No se pudo descargar la actualización." : msg) + ")";
                    runOnUiThread(() -> {
                        if (webView != null) webView.evaluateJavascript(js, null);
                    });
                }
            });
        }

        @JavascriptInterface
        public void relay(final int id, final String requestJson) {
            relayExecutor.execute(() -> {
                if (!relayPermits.tryAcquire()) {
                    relayReject(id, "Demasiadas consultas simultáneas.");
                    return;
                }
                try {
                    JSONObject result = doRelay(new JSONObject(requestJson));
                    relayResolve(id, result.toString());
                } catch (Exception e) {
                    String msg = e.getMessage();
                    relayReject(id, msg == null || msg.isEmpty() ? "Consulta externa no disponible." : msg);
                } finally {
                    relayPermits.release();
                }
            });
        }

        private void relayResolve(int id, String json) {
            String js = "window.__burtsaRelayResolve(" + id + "," + JSONObject.quote(json) + ")";
            runOnUiThread(() -> {
                if (webView != null) webView.evaluateJavascript(js, null);
            });
        }

        private void relayReject(int id, String message) {
            String js = "window.__burtsaRelayReject(" + id + "," + JSONObject.quote(message) + ")";
            runOnUiThread(() -> {
                if (webView != null) webView.evaluateJavascript(js, null);
            });
        }
    }

    // ------------------------------------------------------------------ relay
    // Port of src/relay.cjs validateRelay/relay from BURTSA Desktop 3.0.2.

    private static final String GITHUB_API =
            "/repos/corros12-alt/BURTSA-Portfolio/releases?per_page=30";
    private static final Pattern SCRIPT_EXEC =
            Pattern.compile("^/macros/s/[A-Za-z0-9_-]{10,250}/exec$");
    private static final Pattern EODHD_PATH =
            Pattern.compile("^/api/(search|eod|div)/.*", Pattern.DOTALL);

    private JSONObject doRelay(JSONObject r) throws Exception {
        String url = r.optString("url", null);
        String method = r.optString("method", "GET");
        String type = r.optString("type", null);
        String accept = r.optString("accept", null);
        String body = r.optString("body", null);
        if (url == null || url.length() > 4096 || !url.matches("^https://[\\x21-\\x7e]+$")
                || body == null || type == null || accept == null) {
            throw new Exception("Consulta externa no válida.");
        }
        URL u = new URL(url);
        String host = u.getHost();
        String path = u.getPath() + (u.getQuery() != null ? "?" + u.getQuery() : "");
        byte[] bodyBytes = body.getBytes(StandardCharsets.UTF_8);
        boolean get = method.equals("GET");
        boolean post = method.equals("POST");
        if (!"https".equals(u.getProtocol()) || u.getPort() != -1
                || u.getUserInfo() != null || url.contains("#")
                || !(accept.equals("application/json") || accept.equals("text/plain")
                     || accept.equals("text/csv"))
                || type.contains("\r") || type.contains("\n") || type.length() > 100) {
            throw new Exception("Destino externo no autorizado.");
        }
        boolean ok = false;
        if (host.equals("script.google.com")) {
            ok = post && SCRIPT_EXEC.matcher(path).matches()
                    && bodyBytes.length <= 16_000_000 && type.startsWith("text/plain");
        } else if (host.equals("script.googleusercontent.com")) {
            ok = get && bodyBytes.length == 0 && path.startsWith("/macros/echo?");
        } else if (host.equals("api.openfigi.com")) {
            ok = post && (path.equals("/v3/search") || path.equals("/v3/mapping"))
                    && bodyBytes.length <= 4096 && type.startsWith("application/json");
        } else if (get && bodyBytes.length == 0) {
            if (host.equals("api.github.com")) ok = path.equals(GITHUB_API) && accept.equals("application/json");
            if (host.equals("api.frankfurter.dev")) ok = path.startsWith("/v1/");
            if (host.equals("data-api.ecb.europa.eu")) ok = path.startsWith("/service/data/EXR/D.");
            if (host.equals("www.nasdaqtrader.com")) {
                ok = path.equals("/dynamic/SymDir/nasdaqlisted.txt")
                        || path.equals("/dynamic/SymDir/otherlisted.txt");
            }
            if (host.equals("eodhd.com")) ok = EODHD_PATH.matcher(path).matches();
        }
        if (!ok) throw new Exception("Destino externo no autorizado.");

        HttpURLConnection conn = (HttpURLConnection) u.openConnection();
        conn.setRequestMethod(method);
        conn.setInstanceFollowRedirects(false);
        conn.setConnectTimeout(15000);
        conn.setReadTimeout(36000);
        conn.setRequestProperty("Accept", accept);
        conn.setRequestProperty("User-Agent", "BURTSA-Portfolio/3.0.2");
        conn.setRequestProperty("Accept-Encoding", "identity");
        if (post) {
            conn.setDoOutput(true);
            conn.setRequestProperty("Content-Type", type);
            conn.setFixedLengthStreamingMode(bodyBytes.length);
            try (OutputStream out = conn.getOutputStream()) {
                out.write(bodyBytes);
            }
        }
        int status = conn.getResponseCode();
        InputStream in = status >= 400 ? conn.getErrorStream() : conn.getInputStream();
        if (in != null && "gzip".equalsIgnoreCase(conn.getContentEncoding())) {
            in = new java.util.zip.GZIPInputStream(in);
        }
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        if (in != null) {
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) != -1) {
                if (out.size() + n > MAX_RESPONSE_BYTES) {
                    conn.disconnect();
                    throw new Exception("Respuesta demasiado grande.");
                }
                out.write(buf, 0, n);
            }
            in.close();
        }
        String contentType = conn.getContentType();
        Charset charset = StandardCharsets.UTF_8;
        if (contentType != null) {
            for (String part : contentType.split(";")) {
                String p = part.trim().toLowerCase(Locale.ROOT);
                if (p.startsWith("charset=")) {
                    try {
                        charset = Charset.forName(p.substring(8).replace("\"", ""));
                    } catch (Exception ignored) {
                        charset = StandardCharsets.UTF_8;
                    }
                }
            }
        }
        JSONObject result = new JSONObject();
        result.put("status", status);
        result.put("body", new String(out.toByteArray(), charset));
        String location = conn.getHeaderField("Location");
        result.put("location", location == null ? "" : location);
        result.put("type", contentType == null ? "application/json" : contentType);
        conn.disconnect();
        return result;
    }
}
