package ru.akur.tv;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.ConnectivityManager;
import android.net.NetworkInfo;
import android.net.Uri;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

/** AKUR для Android TV: полноэкранный WebView с сайтом. Пульт работает через клавиши, как в браузере. */
public class MainActivity extends Activity {
    private WebView web;
    private FrameLayout root;
    private View customView;
    private WebChromeClient.CustomViewCallback customCb;
    private boolean failed = false;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        setContentView(root);

        buildWeb();
        load();
    }


    /** Мост для сайта: переход к обновлению Android System WebView. */
    public class AkurBridge {
        private void go(final String url) {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    try {
                        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(i);
                    } catch (Exception ex) { }
                }
            });
        }
        @JavascriptInterface public void openWebViewUpdate() {
            go("market://details?id=com.google.android.webview");
        }
    }

    /** Создаёт WebView. Вынесено отдельно, чтобы при падении отрисовщика (нехватка памяти на слабом ТВ) пересоздать его, а не потерять всё приложение. */
    private void buildWeb() {
        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        // ВАЖНО: setLayerType(HARDWARE) у WebView НЕ ставим — это лишняя полноэкранная копия кадра и главный источник лагов на приставках.
        // Ускорение видеочипом и так включено в манифесте (hardwareAccelerated).
        if (android.os.Build.VERSION.SDK_INT >= 26) web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
        web.setFocusableInTouchMode(true);
        web.addJavascriptInterface(new AkurBridge(), "AkurNative");
        WebView.setWebContentsDebuggingEnabled(true);        // отладка с компьютера: chrome://inspect
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setUseWideViewPort(true);          // страница сама задаёт ширину раскладки (width=1600), на любом ТВ
        s.setLoadWithOverviewMode(true);
        s.setSupportMultipleWindows(false);
        s.setLoadsImagesAutomatically(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        s.setUserAgentString(s.getUserAgentString() + " AKUR-TV/1.0");
        CookieManager cm = CookieManager.getInstance();
        cm.setAcceptCookie(true);
        cm.setAcceptThirdPartyCookies(web, true);   // нужно для плеера VK и входа

        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return false; }
            // Отрисовщик убит системой (мало памяти): без этого обработчика падает всё приложение и всё грузится с нуля
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                try { root.removeView(web); web.destroy(); } catch (Exception ex) { }
                customView = null; customCb = null;
                buildWeb(); load();
                return true;
            }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (r.isForMainFrame()) { failed = true; showOffline(); }
            }
            @Override public void onPageFinished(WebView v, String url) { if (!failed) v.requestFocus(); }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onShowCustomView(View v, CustomViewCallback cb) {
                if (customView != null) { cb.onCustomViewHidden(); return; }
                customView = v; customCb = cb;
                root.addView(v, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
                web.setVisibility(View.GONE);
            }
            @Override public void onHideCustomView() { hideCustom(); }
            @Override public android.graphics.Bitmap getDefaultVideoPoster() { return android.graphics.Bitmap.createBitmap(1, 1, android.graphics.Bitmap.Config.ARGB_8888); }
        });
        web.setFocusable(true);
        web.requestFocus();
    }

    private void load() { failed = false; web.loadUrl(BuildConfig.SITE_URL); }

    private void showOffline() {
        String html = "<html><body style='background:#07120d;color:#fff;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;text-align:center'>"
                + "<div><h1>Нет соединения</h1><p style='opacity:.7;font-size:22px'>Проверьте интернет.<br>Нажмите OK на пульте, чтобы повторить.</p>"
                + "<button autofocus onclick=\"location.href='" + BuildConfig.SITE_URL + "'\" style='font-size:26px;padding:14px 40px;border-radius:12px;border:0;background:#2f9e6b;color:#fff'>Повторить</button></div></body></html>";
        web.loadDataWithBaseURL(null, html, "text/html", "utf-8", null);
    }

    private void hideCustom() {
        if (customView == null) return;
        root.removeView(customView); customView = null;
        if (customCb != null) { customCb.onCustomViewHidden(); customCb = null; }
        web.setVisibility(View.VISIBLE); web.requestFocus();
    }

    /** «Назад» спрашивает сайт (он закрывает окна и возвращается по меню), если закрывать нечего — выход. Долгое «Назад» — выход сразу. */
    @Override public boolean onKeyLongPress(int code, KeyEvent e) {
        if (code == KeyEvent.KEYCODE_BACK) { finish(); return true; }
        return super.onKeyLongPress(code, e);
    }
    @Override public boolean onKeyDown(int code, KeyEvent e) {
        if (code == KeyEvent.KEYCODE_BACK) { e.startTracking(); return true; }
        return super.onKeyDown(code, e);
    }
    @Override public boolean onKeyUp(int code, KeyEvent e) {
        if (code == KeyEvent.KEYCODE_BACK && !e.isCanceled()) {
            if (customView != null) { hideCustom(); return true; }
            if (failed) { finish(); return true; }
            // сначала спрашиваем сайт: он закроет окно или вернётся по меню; если закрывать нечего — выходим
            web.evaluateJavascript("(function(){try{return !!(window.AKUR_BACK&&window.AKUR_BACK());}catch(e){return false;}})()",
                    v -> { if (!"true".equals(v)) finish(); });
            return true;
        }
        return super.onKeyUp(code, e);
    }

    @Override protected void onPause() { super.onPause(); web.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onDestroy() { if (web != null) { web.destroy(); } super.onDestroy(); }
}
