package co.edu.comanda;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.DialogInterface;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.JsResult;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Contenedor nativo: carga la interfaz incluida en el paquete y conecta con funciones del teléfono. */
public class MainActivity extends Activity {
    private WebView web;

    @Override
    protected void onCreate(Bundle estado) {
        super.onCreate(estado);
        web = new WebView(this);
        setContentView(web);
        WebSettings ajustes = web.getSettings();
        ajustes.setJavaScriptEnabled(true);
        ajustes.setDomStorageEnabled(true);

        web.setWebViewClient(new WebViewClient() {
            @Override
            @SuppressWarnings("deprecation")
            public boolean shouldOverrideUrlLoading(WebView vista, String url) {
                if (url.startsWith("file:///android_asset/")) return false;
                // Teléfono y mapas se abren con las aplicaciones del celular.
                try {
                    if (url.startsWith("tel:")) startActivity(new Intent(Intent.ACTION_DIAL, Uri.parse(url)));
                    else if (url.startsWith("https:")) startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                } catch (ActivityNotFoundException sinAplicacion) {
                    // El celular no tiene una aplicación para este enlace.
                }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onJsConfirm(WebView vista, String url, String mensaje, final JsResult resultado) {
                new AlertDialog.Builder(MainActivity.this).setMessage(mensaje)
                    .setPositiveButton("Sí", new DialogInterface.OnClickListener() {
                        @Override public void onClick(DialogInterface d, int b) { resultado.confirm(); }
                    })
                    .setNegativeButton("No", new DialogInterface.OnClickListener() {
                        @Override public void onClick(DialogInterface d, int b) { resultado.cancel(); }
                    })
                    .setOnCancelListener(new DialogInterface.OnCancelListener() {
                        @Override public void onCancel(DialogInterface d) { resultado.cancel(); }
                    }).show();
                return true;
            }
        });
        web.loadUrl("file:///android_asset/index.html");
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack(); else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }
}
