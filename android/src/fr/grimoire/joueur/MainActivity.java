package fr.grimoire.joueur;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.util.Base64;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.Locale;

/**
 * Enveloppe Android du Grimoire du joueur : l'application web, embarquée dans l'APK (assets/www),
 * est servie localement à une adresse https réservée à cet usage. Rien n'est lu sur Internet,
 * sauf la sauvegarde en ligne si le joueur s'y connecte.
 */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/index.html";
    private static final int PICK_FILE = 1;
    private static final int SAVE_FILE = 2;

    private WebView web;
    private ValueCallback<Uri[]> picking; // choix d'un fichier (portrait, import) en cours
    private boolean saving;               // la page affichée attend la réponse d'un enregistrement

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        fullScreen();
        web = new WebView(this);
        web.setBackgroundColor(0xff331b17); // cuir, pas d'éclair blanc au démarrage
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setTextZoom(100); // la mise en page gère elle-même la taille des textes

        web.setWebViewClient(new LocalClient());
        web.setWebChromeClient(new FileClient());
        web.addJavascriptInterface(new Bridge(), "GrimoireAndroid");

        String page = state == null ? null : state.getString("page");
        web.loadUrl(page == null ? HOME : page);
    }

    /**
     * Plein écran : barre d'état et barre de navigation masquées (un glissement depuis le bord les montre un instant).
     * La mise en page reste celle d'Android : elle évite l'appareil photo et laisse la place au clavier.
     */
    private void fullScreen() {
        WindowManager.LayoutParams lp = getWindow().getAttributes();
        try { // Android 9 et plus : occuper aussi la bande de l'appareil photo (LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES)
            WindowManager.LayoutParams.class.getField("layoutInDisplayCutoutMode").setInt(lp, 1);
            getWindow().setAttributes(lp);
        } catch (Exception e) { /* versions plus anciennes : pas d'encoche */ }
        hideBars();
        getWindow().getDecorView().setOnSystemUiVisibilityChangeListener(new View.OnSystemUiVisibilityChangeListener() {
            @Override
            public void onSystemUiVisibilityChange(int visible) {
                if ((visible & View.SYSTEM_UI_FLAG_FULLSCREEN) == 0) hideBars();
            }
        });
    }

    private void hideBars() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) hideBars(); // retour du clavier, d'un sélecteur de fichiers ou d'une autre application
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        String url = web.getUrl();
        if (url != null && isLocal(Uri.parse(url))) out.putString("page", url);
    }

    @Override
    protected void onPause() {
        // enregistre tout de suite : Android peut fermer l'application en arrière-plan
        web.evaluateJavascript("window.__grimoire && window.__grimoire.db && window.__grimoire.flush(); 0", null);
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }

    /** Retour : ferme la boîte ouverte, sinon revient à l'écran précédent, sinon quitte. */
    @Override
    public void onBackPressed() {
        web.evaluateJavascript("(function () { if (!document.querySelector('.modal-back')) return false;"
                + " document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return true; })()",
                new ValueCallback<String>() {
                    @Override
                    public void onReceiveValue(String closed) {
                        if ("true".equals(closed) || isFinishing()) return;
                        if (web.canGoBack()) web.goBack();
                        else finish();
                    }
                });
    }

    private static boolean isLocal(Uri u) {
        return "https".equals(u.getScheme()) && HOST.equals(u.getHost());
    }

    /** Sert les fichiers embarqués ; tout lien vers l'extérieur s'ouvre dans le navigateur. */
    private class LocalClient extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (!isLocal(u)) return null; // réseau : sauvegarde en ligne
            String path = u.getPath();
            if (path == null || path.isEmpty() || "/".equals(path)) path = "/index.html";
            try {
                String mime = mime(path);
                InputStream in = getAssets().open("www" + path);
                return new WebResourceResponse(mime, mime.startsWith("image/") || mime.startsWith("font/") ? null : "utf-8", in);
            } catch (IOException e) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
            }
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView v, String url) {
            Uri u = Uri.parse(url);
            if (isLocal(u)) return false;
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, u));
            } catch (ActivityNotFoundException e) { /* aucune application pour ce lien */ }
            return true;
        }
    }

    private static String mime(String path) {
        String p = path.toLowerCase(Locale.ROOT);
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".js")) return "text/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".webp")) return "image/webp";
        if (p.endsWith(".woff2")) return "font/woff2";
        if (p.endsWith(".webmanifest")) return "application/manifest+json";
        return "application/octet-stream";
    }

    /** Sélecteur de fichiers du téléphone pour les champs « fichier » de la page. */
    private class FileClient extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams params) {
            if (picking != null) picking.onReceiveValue(null);
            picking = cb;
            String[] types = params.getAcceptTypes();
            boolean image = types != null && types.length > 0 && types[0].startsWith("image/");
            // un fichier .json est souvent sans type reconnu : tous les fichiers sont proposés
            Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(image ? "image/*" : "*/*");
            try {
                startActivityForResult(i, PICK_FILE);
            } catch (ActivityNotFoundException e) {
                picking = null;
                return false;
            }
            return true;
        }
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (request == PICK_FILE) {
            if (picking != null) picking.onReceiveValue(uri == null ? null : new Uri[] { uri });
            else if (uri != null) toast("Application relancée par Android : choisissez de nouveau le fichier.");
            picking = null;
        } else if (request == SAVE_FILE) {
            boolean ok = uri != null && export(uri);
            pending().delete();
            // application relancée par Android pendant le choix : la page n'attend plus de réponse
            if (saving) saved(uri == null ? "cancel" : ok ? "ok" : "error");
            else if (uri != null) toast(ok ? "Fichier enregistré." : "Enregistrement échoué : recommencez l'export.");
            saving = false;
        } else {
            super.onActivityResult(request, result, data);
        }
    }

    /** Contenu en attente de l'emplacement choisi : dans un fichier, car Android peut fermer l'application pendant le choix. */
    private File pending() {
        return new File(getCacheDir(), "export.tmp");
    }

    private boolean export(Uri uri) {
        try (InputStream in = new FileInputStream(pending()); OutputStream out = open(uri)) {
            if (out == null) return false;
            byte[] part = new byte[65536];
            for (int n; (n = in.read(part)) > 0; ) out.write(part, 0, n);
        } catch (Exception e) {
            return false;
        }
        return true;
    }

    /** « wt » vide le fichier remplacé : depuis Android 10, « w » peut laisser la fin de l'ancien contenu. */
    private OutputStream open(Uri uri) throws IOException {
        try {
            return getContentResolver().openOutputStream(uri, "wt");
        } catch (Exception e) { // mode refusé par certains fournisseurs de fichiers
            return getContentResolver().openOutputStream(uri);
        }
    }

    private void toast(String text) {
        Toast.makeText(this, text, Toast.LENGTH_LONG).show();
    }

    /** Répond à la page (js/core/files.js) : ok, cancel ou error. */
    private void saved(String state) {
        web.evaluateJavascript("window.grimoireSaved && window.grimoireSaved('" + state + "')", null);
    }

    /** Ce que la page peut demander au téléphone. Seules les pages embarquées sont chargées ici. */
    private class Bridge {
        @JavascriptInterface
        public void save(final String name, final String mime, final String base64) throws IOException {
            try (OutputStream out = new FileOutputStream(pending())) { // une erreur ici est signalée à la page
                out.write(Base64.decode(base64, Base64.DEFAULT));
            }
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    saving = true;
                    Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                            .setType(mime).putExtra(Intent.EXTRA_TITLE, name);
                    try {
                        startActivityForResult(i, SAVE_FILE);
                    } catch (ActivityNotFoundException e) {
                        saving = false;
                        saved("error");
                    }
                }
            });
        }

        @JavascriptInterface
        public void print(final String title) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    PrintManager pm = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                    if (pm == null) return;
                    pm.print(title, web.createPrintDocumentAdapter(title),
                            new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build());
                }
            });
        }
    }
}
