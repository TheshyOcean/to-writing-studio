package com.towritingstudio.app

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Message
import android.util.Base64
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.JsPromptResult
import android.webkit.JsResult
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.File
import java.io.FileInputStream
import java.net.HttpURLConnection
import java.net.URL
import kotlin.math.roundToInt

class MainActivity : AppCompatActivity() {

    private lateinit var container: FrameLayout
    private lateinit var webView: WebView
    private lateinit var assetLoader: WebViewAssetLoader
    private lateinit var updater: AppUpdater

    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private var pendingExportBytes: ByteArray? = null
    private var topInsetDp: Int = 0
    private var bottomInsetDp: Int = 0
    private var imeOpen: Boolean = false
    private var lastBackAt: Long = 0L
    private var autoCheckScheduled: Boolean = false

    private val fileChooserLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            val callback = filePathCallback
            filePathCallback = null
            if (callback == null) return@registerForActivityResult

            val uris: Array<Uri>? = when {
                result.resultCode != Activity.RESULT_OK -> null
                result.data?.clipData != null -> {
                    val clip = result.data!!.clipData!!
                    Array(clip.itemCount) { i -> clip.getItemAt(i).uri }
                }
                result.data?.data != null -> arrayOf(result.data!!.data!!)
                else -> WebChromeClient.FileChooserParams.parseResult(result.resultCode, result.data)
            }
            callback.onReceiveValue(uris)
        }

    private val saveFileLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            val bytes = pendingExportBytes
            pendingExportBytes = null
            val uri = result.data?.data
            if (result.resultCode != Activity.RESULT_OK || uri == null || bytes == null) return@registerForActivityResult
            try {
                contentResolver.openOutputStream(uri)?.use { stream ->
                    stream.write(bytes)
                    stream.flush()
                }
                Toast.makeText(this, "已保存文件", Toast.LENGTH_SHORT).show()
            } catch (e: Exception) {
                Toast.makeText(this, "保存失败：${e.message}", Toast.LENGTH_LONG).show()
            }
        }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            window.attributes = window.attributes.apply {
                layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
            }
        }

        val bundledHandler = WebViewAssetLoader.AssetsPathHandler(this)
        val hotOverlayHandler = HotUpdatePathHandler(File(filesDir, "web-update"), bundledHandler)

        assetLoader = WebViewAssetLoader.Builder()
            .setDomain(APP_HOST)
            .addPathHandler("/assets/", hotOverlayHandler)
            .build()

        updater = AppUpdater(this) {
            webView.clearCache(true)
            webView.loadUrl(ENTRY_URL)
        }

        container = FrameLayout(this).apply {
            setBackgroundColor(Color.parseColor("#141317"))
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }

        webView = WebView(this).apply {
            setBackgroundColor(Color.parseColor("#141317"))
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
            overScrollMode = WebView.OVER_SCROLL_NEVER
        }

        configureWebView(webView)
        container.addView(webView)
        setContentView(container)

        setupWindowInsets()
        setupBackNavigation()

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState)
        } else {
            webView.loadUrl(ENTRY_URL)
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun configureWebView(wv: WebView) {
        wv.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = false
            allowContentAccess = true
            mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
            mediaPlaybackRequiresUserGesture = false
            useWideViewPort = true
            loadWithOverviewMode = true
            setSupportZoom(false)
            builtInZoomControls = false
            displayZoomControls = false
            textZoom = 100
            setSupportMultipleWindows(true)
            javaScriptCanOpenWindowsAutomatically = true
        }

        wv.addJavascriptInterface(AndroidBridge(), "TWSAndroid")

        wv.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView,
                request: WebResourceRequest
            ): WebResourceResponse? {
                val url = request.url
                if (url.host == APP_HOST && url.path == "/assets/sw.js") {
                    val stub = "self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',()=>self.clients.claim());\n"
                    return WebResourceResponse(
                        "application/javascript",
                        "utf-8",
                        ByteArrayInputStream(stub.toByteArray(Charsets.UTF_8))
                    )
                }
                if (url.host == APP_HOST && isWelcomePath(url.path)) {
                    return assetLoader.shouldInterceptRequest(Uri.parse(ENTRY_URL))
                }
                return assetLoader.shouldInterceptRequest(url)
            }

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val url = request.url
                if (url.host == APP_HOST) {
                    if (isWelcomePath(url.path)) {
                        view.loadUrl(ENTRY_URL)
                        return true
                    }
                    return false
                }
                openExternal(url)
                return true
            }

            override fun onPageFinished(view: WebView, url: String?) {
                super.onPageFinished(view, url)
                injectInsets()
                injectBridgeHelpers()
                if (!autoCheckScheduled) {
                    autoCheckScheduled = true
                    view.postDelayed({ updater.checkForUpdate(manual = false) }, 2500L)
                }
            }
        }

        wv.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                webView: WebView,
                filePathCallback: ValueCallback<Array<Uri>>,
                fileChooserParams: FileChooserParams
            ): Boolean {
                this@MainActivity.filePathCallback?.onReceiveValue(null)
                this@MainActivity.filePathCallback = filePathCallback
                return try {
                    val intent = fileChooserParams.createIntent().apply {
                        if (fileChooserParams.mode == FileChooserParams.MODE_OPEN_MULTIPLE) {
                            putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
                        }
                    }
                    fileChooserLauncher.launch(intent)
                    true
                } catch (_: Exception) {
                    this@MainActivity.filePathCallback = null
                    Toast.makeText(this@MainActivity, "无法打开文件选择器", Toast.LENGTH_SHORT).show()
                    false
                }
            }

            override fun onCreateWindow(
                view: WebView,
                isDialog: Boolean,
                isUserGesture: Boolean,
                resultMsg: Message?
            ): Boolean {
                val href = view.hitTestResult.extra
                if (!href.isNullOrBlank()) {
                    val uri = Uri.parse(href)
                    if (uri.host == APP_HOST) {
                        view.loadUrl(if (isWelcomePath(uri.path)) ENTRY_URL else href)
                    } else {
                        openExternal(uri)
                    }
                }
                return false
            }

            override fun onJsAlert(
                view: WebView,
                url: String?,
                message: String?,
                result: JsResult
            ): Boolean {
                AlertDialog.Builder(this@MainActivity)
                    .setTitle(R.string.app_name)
                    .setMessage(message ?: "")
                    .setPositiveButton("好") { _, _ -> result.confirm() }
                    .setOnCancelListener { result.cancel() }
                    .show()
                return true
            }

            override fun onJsConfirm(
                view: WebView,
                url: String?,
                message: String?,
                result: JsResult
            ): Boolean {
                AlertDialog.Builder(this@MainActivity)
                    .setTitle(R.string.app_name)
                    .setMessage(message ?: "")
                    .setPositiveButton("确定") { _, _ -> result.confirm() }
                    .setNegativeButton("取消") { _, _ -> result.cancel() }
                    .setOnCancelListener { result.cancel() }
                    .show()
                return true
            }

            override fun onJsPrompt(
                view: WebView,
                url: String?,
                message: String?,
                defaultValue: String?,
                result: JsPromptResult
            ): Boolean {
                val input = EditText(this@MainActivity).apply {
                    setText(defaultValue ?: "")
                    setSelection(text.length)
                }
                val pad = (20 * resources.displayMetrics.density).roundToInt()
                val box = FrameLayout(this@MainActivity).apply {
                    setPadding(pad, pad / 2, pad, 0)
                    addView(input)
                }
                AlertDialog.Builder(this@MainActivity)
                    .setTitle(R.string.app_name)
                    .setMessage(message ?: "")
                    .setView(box)
                    .setPositiveButton("确定") { _, _ -> result.confirm(input.text.toString()) }
                    .setNegativeButton("取消") { _, _ -> result.cancel() }
                    .setOnCancelListener { result.cancel() }
                    .show()
                return true
            }
        }
    }

    private fun setupWindowInsets() {
        ViewCompat.setOnApplyWindowInsetsListener(container) { view, insets ->
            val density = resources.displayMetrics.density.coerceAtLeast(1f)
            val safe = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
            )
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())

            topInsetDp = (safe.top / density).roundToInt()
            bottomInsetDp = (safe.bottom / density).roundToInt()
            imeOpen = ime.bottom > 0

            val padBottom = if (imeOpen) ime.bottom else 0
            if (view.paddingBottom != padBottom) {
                view.setPadding(0, 0, 0, padBottom)
            }
            injectInsets()
            insets
        }
    }

    private fun injectInsets() {
        val bottom = if (imeOpen) 0 else bottomInsetDp
        val js = """
            (function(){
              var r = document.documentElement;
              r.style.setProperty('--android-st', '${topInsetDp}px');
              r.style.setProperty('--android-sb', '${bottom}px');
              if (window.__mMeasure) window.__mMeasure();
            })();
        """.trimIndent()
        webView.evaluateJavascript(js, null)
    }

    private fun injectBridgeHelpers() {
        val js = """
            (function(){
              if (window.__twsAndroidBridgeReady) return;
              window.__twsAndroidBridgeReady = true;

              function pushTheme() {
                try {
                  var t = document.documentElement.getAttribute('data-theme') || 'dark';
                  if (window.TWSAndroid && window.TWSAndroid.setTheme) window.TWSAndroid.setTheme(t);
                } catch (e) {}
              }
              pushTheme();
              new MutationObserver(pushTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

              var origClick = HTMLAnchorElement.prototype.click;
              HTMLAnchorElement.prototype.click = function() {
                if (this.download && typeof this.href === 'string' && this.href.indexOf('blob:') === 0 && window.TWSAndroid && window.TWSAndroid.saveFile) {
                  var name = this.download || 'export.txt';
                  var href = this.href;
                  fetch(href).then(function(r) { return r.blob(); }).then(function(blob) {
                    var reader = new FileReader();
                    reader.onloadend = function() {
                      var dataUrl = String(reader.result || '');
                      var comma = dataUrl.indexOf(',');
                      var b64 = comma >= 0 ? dataUrl.slice(comma + 1) : '';
                      window.TWSAndroid.saveFile(name, blob.type || 'application/octet-stream', b64);
                    };
                    reader.readAsDataURL(blob);
                  }).catch(function() {});
                  return;
                }
                return origClick.apply(this, arguments);
              };
            })();
        """.trimIndent()
        webView.evaluateJavascript(js, null)
    }

    private fun setupBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                webView.evaluateJavascript(
                    "(function(){ return !!(window.__TWS_ANDROID_BACK__ && window.__TWS_ANDROID_BACK__()); })()"
                ) { raw ->
                    if (raw == "true") return@evaluateJavascript
                    val now = System.currentTimeMillis()
                    if (now - lastBackAt < 2000L) {
                        finish()
                    } else {
                        lastBackAt = now
                        Toast.makeText(this@MainActivity, "再按一次退出 To Writing Studio", Toast.LENGTH_SHORT).show()
                    }
                }
            }
        })
    }

    private fun isWelcomePath(path: String?): Boolean {
        val p = (path ?: "").lowercase()
        return p.isEmpty() || p == "/" || p == "/assets" || p == "/assets/" || p == "/assets/index.html" || p == "/assets/index.htm" || p == "/index.html" || p == "/index.htm"
    }

    private fun openExternal(uri: Uri) {
        try {
            startActivity(Intent(Intent.ACTION_VIEW, uri))
        } catch (_: Exception) {
            Toast.makeText(this, "无法打开链接", Toast.LENGTH_SHORT).show()
        }
    }

    override fun onResume() {
        super.onResume()
        updater.onHostResume()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onDestroy() {
        webView.destroy()
        super.onDestroy()
    }

    inner class AndroidBridge {
        @JavascriptInterface
        fun checkUpdate() {
            updater.checkForUpdate(manual = true)
        }

        @JavascriptInterface
        fun appVersion(): String {
            return updater.currentVersionLabel()
        }

        @JavascriptInterface
        fun setTheme(theme: String) {
            runOnUiThread {
                val light = theme == "light"
                val bg = if (light) Color.parseColor("#efeef6") else Color.parseColor("#141317")
                container.setBackgroundColor(bg)
                webView.setBackgroundColor(bg)
                val controller = WindowInsetsControllerCompat(window, window.decorView)
                controller.isAppearanceLightStatusBars = light
                controller.isAppearanceLightNavigationBars = light
            }
        }

        @JavascriptInterface
        fun requestAccount(callbackId: String, urlStr: String, method: String, headersJson: String, body: String?) {
            Thread {
                val res = JSONObject()
                var conn: HttpURLConnection? = null
                try {
                    val parsed = URL(urlStr)
                    if (parsed.protocol != "https" && parsed.protocol != "http") {
                        throw IllegalArgumentException("Unsupported scheme")
                    }
                    val connection = (parsed.openConnection() as HttpURLConnection).apply {
                        requestMethod = method.uppercase()
                        connectTimeout = 10_000
                        readTimeout = 15_000
                        instanceFollowRedirects = true
                        setRequestProperty("User-Agent", "ToWritingStudio-Android/${BuildConfig.VERSION_NAME}")
                        setRequestProperty("Cache-Control", "no-store")
                    }
                    conn = connection
                    val hdrs = try { JSONObject(headersJson) } catch (_: Exception) { JSONObject() }
                    val keys = hdrs.keys()
                    while (keys.hasNext()) {
                        val k = keys.next()
                        if (!k.equals("Origin", ignoreCase = true)) {
                            connection.setRequestProperty(k, hdrs.optString(k, ""))
                        }
                    }
                    if (body != null && method.uppercase() !in listOf("GET", "HEAD")) {
                        connection.doOutput = true
                        connection.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
                    }
                    val code = connection.responseCode
                    val stream = if (code in 200..299) connection.inputStream else (connection.errorStream ?: connection.inputStream)
                    val text = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() } ?: ""
                    res.put("ok", code in 200..299)
                    res.put("status", code)
                    res.put("body", text)
                } catch (e: Exception) {
                    res.put("ok", false)
                    res.put("status", 0)
                    res.put("network", true)
                    res.put("timeout", e is java.net.SocketTimeoutException)
                    res.put("error", e.message ?: "network")
                } finally {
                    conn?.disconnect()
                }
                val payload = JSONObject.quote(res.toString())
                val idQuoted = JSONObject.quote(callbackId)
                runOnUiThread {
                    webView.evaluateJavascript(
                        "window.__twsNativeAccountResolve && window.__twsNativeAccountResolve($idQuoted, $payload);",
                        null
                    )
                }
            }.start()
        }

        @JavascriptInterface
        fun saveFile(filename: String, mimeType: String, base64Data: String) {
            val bytes = try {
                Base64.decode(base64Data, Base64.DEFAULT)
            } catch (_: Exception) {
                runOnUiThread { Toast.makeText(this@MainActivity, "导出数据解析失败", Toast.LENGTH_SHORT).show() }
                return
            }
            runOnUiThread {
                pendingExportBytes = bytes
                val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = mimeType.ifBlank { "application/octet-stream" }
                    putExtra(Intent.EXTRA_TITLE, filename.ifBlank { "export.txt" })
                }
                try {
                    saveFileLauncher.launch(intent)
                } catch (_: Exception) {
                    pendingExportBytes = null
                    Toast.makeText(this@MainActivity, "无法打开保存面板", Toast.LENGTH_SHORT).show()
                }
            }
        }
    }

    private class HotUpdatePathHandler(
        private val overlayDir: File,
        private val fallback: WebViewAssetLoader.PathHandler
    ) : WebViewAssetLoader.PathHandler {

        override fun handle(path: String): WebResourceResponse? {
            if (overlayDir.isDirectory) {
                val clean = path.trimStart('/')
                if (clean.isNotEmpty()) {
                    try {
                        val candidate = File(overlayDir, clean)
                        val rootCanonical = overlayDir.canonicalPath + File.separator
                        if (candidate.canonicalPath.startsWith(rootCanonical) && candidate.isFile) {
                            val mime = guessMime(candidate.name)
                            val encoding = if (mime.startsWith("text/") || mime.contains("javascript") || mime.contains("json") || mime.contains("svg")) "utf-8" else null
                            return WebResourceResponse(mime, encoding, FileInputStream(candidate))
                        }
                    } catch (_: Exception) {
                        // Fall through to bundled APK assets
                    }
                }
            }
            return fallback.handle(path)
        }

        private fun guessMime(name: String): String {
            return when (name.substringAfterLast('.', "").lowercase()) {
                "html", "htm" -> "text/html"
                "js", "mjs" -> "application/javascript"
                "css" -> "text/css"
                "json" -> "application/json"
                "webmanifest" -> "application/manifest+json"
                "svg" -> "image/svg+xml"
                "png" -> "image/png"
                "jpg", "jpeg" -> "image/jpeg"
                "webp" -> "image/webp"
                "ico" -> "image/x-icon"
                "woff2" -> "font/woff2"
                "woff" -> "font/woff"
                "gz" -> "application/gzip"
                "txt" -> "text/plain"
                else -> "application/octet-stream"
            }
        }
    }

    companion object {
        private const val APP_HOST = "appassets.androidplatform.net"
        private const val ENTRY_URL = "https://$APP_HOST/assets/mobile.html"
    }
}
