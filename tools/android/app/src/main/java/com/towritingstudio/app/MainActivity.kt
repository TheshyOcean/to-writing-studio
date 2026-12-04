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
import java.io.ByteArrayInputStream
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

        assetLoader = WebViewAssetLoader.Builder()
            .setDomain(APP_HOST)
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()
        updater = AppUpdater(this)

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
                return assetLoader.shouldInterceptRequest(url)
            }

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val url = request.url
                if (url.host == APP_HOST) return false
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
                } catch (e: Exception) {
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
                    if (uri.host == APP_HOST) view.loadUrl(href) else openExternal(uri)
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
                        Toast.makeText(this@MainActivity, "再按一次退出 To写作工作台", Toast.LENGTH_SHORT).show()
                    }
                }
            }
        })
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
            return BuildConfig.VERSION_LABEL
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

    companion object {
        private const val APP_HOST = "appassets.androidplatform.net"
        private const val ENTRY_URL = "https://$APP_HOST/assets/mobile.html"
    }
}
