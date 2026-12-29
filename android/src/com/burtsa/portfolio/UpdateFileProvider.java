package com.burtsa.portfolio;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;

import java.io.File;
import java.io.FileNotFoundException;

/**
 * Serves the downloaded update APK from the app's private cache directory
 * (cache/updates/) to the Android package installer. Self-contained
 * replacement for androidx FileProvider, which this no-Gradle build cannot
 * use. The provider is not exported; access happens only through the
 * temporary URI grant on the install intent. Only plain
 * BURTSA-Portfolio-X.Y.Z-android.apk names are served, read-only.
 */
public class UpdateFileProvider extends ContentProvider {
    static final String AUTHORITY = "com.burtsa.portfolio.updatefiles";
    static final String APK_MIME = "application/vnd.android.package-archive";

    static File updateDir(android.content.Context context) {
        return new File(context.getCacheDir(), "updates");
    }

    static Uri uriFor(String name) {
        return new Uri.Builder()
                .scheme("content")
                .authority(AUTHORITY)
                .appendPath(name)
                .build();
    }

    private File fileFor(Uri uri) throws FileNotFoundException {
        String name = uri.getLastPathSegment();
        if (name == null
                || !name.matches("^BURTSA-Portfolio-\\d+\\.\\d+\\.\\d+-android\\.apk$")) {
            throw new FileNotFoundException("Archivo no válido.");
        }
        File file = new File(updateDir(getContext()), name);
        if (!file.isFile()) throw new FileNotFoundException("Archivo no encontrado.");
        return file;
    }

    @Override
    public boolean onCreate() {
        return true;
    }

    @Override
    public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        if (!"r".equals(mode)) throw new FileNotFoundException("Solo lectura.");
        return ParcelFileDescriptor.open(fileFor(uri), ParcelFileDescriptor.MODE_READ_ONLY);
    }

    @Override
    public String getType(Uri uri) {
        return APK_MIME;
    }

    @Override
    public Cursor query(Uri uri, String[] projection, String selection,
                        String[] selectionArgs, String sortOrder) {
        return null;
    }

    @Override
    public Uri insert(Uri uri, ContentValues values) {
        throw new UnsupportedOperationException();
    }

    @Override
    public int delete(Uri uri, String selection, String[] selectionArgs) {
        throw new UnsupportedOperationException();
    }

    @Override
    public int update(Uri uri, ContentValues values, String selection, String[] selectionArgs) {
        throw new UnsupportedOperationException();
    }
}
