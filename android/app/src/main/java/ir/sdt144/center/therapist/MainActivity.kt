package ir.sdt144.center.therapist

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Context
import android.graphics.Color
import android.os.Bundle
import android.util.Base64
import android.util.Log
import android.view.ViewGroup
import android.webkit.ConsoleMessage
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.webkit.WebViewAssetLoader
import java.io.File

/**
 * پوستهٔ «مرکز جامع» روی اندروید — موج ۶ (پورت شاخهٔ main)
 * کل سایت (HTML/CSS/JS + باندل واقعی worker) داخل WebView کاملاً آفلاین اجرا می‌شود؛
 * درخواست‌های /api/ در همان صفحه به باندل worker می‌رسند و D1 روی SQLite واقعی گوشی
 * از طریق پل AndroidBridge پایدار می‌ماند. UI حرف‌به‌حرف همان سایت است.
 */
class MainActivity : Activity() {
    private var webView: WebView? = null

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val assetLoader = WebViewAssetLoader.Builder()
            .setDomain("app.internal")
            .addPathHandler("/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        val view = WebView(this)
        view.setBackgroundColor(Color.parseColor("#F7F3EA"))
        setContentView(
            view,
            ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
        )

        view.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            cacheMode = WebSettings.LOAD_DEFAULT
            useWideViewPort = true
            loadWithOverviewMode = true
            allowFileAccess = false
        }
        view.addJavascriptInterface(Bridge(this), "AndroidBridge")
        view.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView,
                request: WebResourceRequest
            ): WebResourceResponse? = assetLoader.shouldInterceptRequest(mapDirectoryUrl(request.url))

            /**
             * صفحات بازی با URL دایرکتوری بار می‌شوند: /arcade/<slug>/?embed=1 و /play/sd/ —
             * وب‌سرور ابر index.html دایرکتوری را می‌دهد، اما AssetsPathHandler فقط فایل دقیق
             * را سرو می‌کند. اگر نگاشت به index.html در دارایی‌ها موجود بود، همان را می‌دهیم.
             */
            private fun mapDirectoryUrl(url: android.net.Uri): android.net.Uri {
                val path = url.path ?: return url
                val last = path.substringAfterLast('/')
                if (last.contains('.')) return url
                val mapped = if (path.endsWith("/")) path + "index.html" else "$path/index.html"
                return try {
                    assets.open(mapped.trimStart('/')).close()
                    url.buildUpon().path(mapped).build()
                } catch (_: Exception) {
                    url
                }
            }
        }
        view.webChromeClient = object : WebChromeClient() {
            override fun onConsoleMessage(m: ConsoleMessage): Boolean {
                Log.d("CenterEngine", m.message() ?: "")
                return true
            }
        }
        webView = view
        view.loadUrl("https://app.internal/index.html")
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        val v = webView
        if (v != null && v.canGoBack()) v.goBack() else super.onBackPressed()
    }

    /** پل پایداری D1 — دیتابیس SQLite واقعی روی حافظهٔ گوشی */
    class Bridge(private val context: Context) {
        private fun dbFile(): File = File(context.filesDir, "center-d1.db")

        @JavascriptInterface
        fun loadDb(): String {
            val f = dbFile()
            return if (f.exists() && f.length() > 0L) {
                Base64.encodeToString(f.readBytes(), Base64.NO_WRAP)
            } else ""
        }

        @JavascriptInterface
        fun saveDb(b64: String) {
            try {
                dbFile().writeBytes(Base64.decode(b64, Base64.NO_WRAP))
            } catch (e: Exception) {
                Log.e("CenterEngine", "saveDb", e)
            }
        }
    }
}
