package vn.io.amek.admin

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.View
import android.webkit.CookieManager
import android.webkit.GeolocationPermissions
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

class MainActivity : AppCompatActivity() {

    private val siteOrigin = "https://www.amek.io.vn"
    private val adminHomeUrl = "$siteOrigin/admin/dashboard"

    private lateinit var webView: WebView
    private lateinit var swipeRefresh: SwipeRefreshLayout
    private lateinit var progressBar: ProgressBar
    private lateinit var offlineView: LinearLayout

    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private var pendingGeoOrigin: String? = null
    private var pendingGeoCallback: GeolocationPermissions.Callback? = null
    private var lastBackPressedMs: Long = 0L
    private var safeTopDp: Int = 0
    private var safeBottomDp: Int = 0

    private fun injectSafeAreaCss() {
        if (!::webView.isInitialized) return
        val js = "document.documentElement.style.setProperty('--safe-top','${safeTopDp}px');document.documentElement.style.setProperty('--safe-bottom','${safeBottomDp}px');"
        webView.post { webView.evaluateJavascript(js, null) }
    }

    private val pollExecutor = Executors.newSingleThreadExecutor()
    private val mainHandler = Handler(Looper.getMainLooper())
    private val livePollRunnable = object : Runnable {
        override fun run() {
            pollExecutor.execute { PushPollWorker.pollNow(applicationContext) }
            mainHandler.postDelayed(this, 20_000L)
        }
    }

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val callback = filePathCallback
        filePathCallback = null
        if (callback == null) return@registerForActivityResult

        if (result.resultCode == Activity.RESULT_OK && result.data != null) {
            val data = result.data!!
            val clip = data.clipData
            val uris = when {
                clip != null && clip.itemCount > 0 -> Array(clip.itemCount) { i -> clip.getItemAt(i).uri }
                data.data != null -> arrayOf(data.data!!)
                else -> emptyArray()
            }
            callback.onReceiveValue(uris)
        } else {
            callback.onReceiveValue(null)
        }
    }

    private val locationPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { grants ->
        val granted = grants[Manifest.permission.ACCESS_FINE_LOCATION] == true ||
            grants[Manifest.permission.ACCESS_COARSE_LOCATION] == true
        pendingGeoCallback?.invoke(pendingGeoOrigin, granted, false)
        pendingGeoCallback = null
        pendingGeoOrigin = null
    }

    private val notificationPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        val effectiveGranted = granted && NotificationHelper.hasNotificationPermission(this)
        if (effectiveGranted) {
            scheduleBackgroundPolling()
            pollExecutor.execute { PushPollWorker.pollNow(applicationContext) }
        }
        webView.post {
            webView.evaluateJavascript(
                "window.__tuAudioPushPermissionUpdated && window.__tuAudioPushPermissionUpdated($effectiveGranted);",
                null
            )
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        setContentView(R.layout.activity_main)

        NotificationHelper.ensureChannel(this)

        val rootContainer: View = findViewById(R.id.rootContainer)
        val insetsController = WindowInsetsControllerCompat(window, window.decorView)
        insetsController.isAppearanceLightStatusBars = true
        insetsController.isAppearanceLightNavigationBars = true

        ViewCompat.setOnApplyWindowInsetsListener(rootContainer) { view, windowInsets ->
            val sysBars = windowInsets.getInsets(
                WindowInsetsCompat.Type.systemBars() or
                    WindowInsetsCompat.Type.displayCutout()
            )
            val imeBars = windowInsets.getInsets(WindowInsetsCompat.Type.ime())
            val density = resources.displayMetrics.density.coerceAtLeast(1f)
            safeTopDp = (sysBars.top / density).toInt()
            safeBottomDp = (sysBars.bottom / density).toInt()
            // Tràn viền 100% lên sát mép status bar (giống Xanh SM / Google Maps), chỉ đẩy lên khi mở bàn phím
            view.setPadding(0, 0, 0, imeBars.bottom)
            injectSafeAreaCss()
            WindowInsetsCompat.CONSUMED
        }

        webView = findViewById(R.id.webView)
        swipeRefresh = findViewById(R.id.swipeRefresh)
        progressBar = findViewById(R.id.progressBar)
        offlineView = findViewById(R.id.offlineView)
        val retryButton: Button = findViewById(R.id.retryButton)

        val cookieManager = CookieManager.getInstance()
        cookieManager.setAcceptCookie(true)
        cookieManager.setAcceptThirdPartyCookies(webView, true)

        with(webView.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = true
            allowContentAccess = true
            setGeolocationEnabled(true)
            loadsImagesAutomatically = true
            mediaPlaybackRequiresUserGesture = false
            mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
            cacheMode = WebSettings.LOAD_DEFAULT
            userAgentString = "$userAgentString TuAudioAdminApp/1.2"
        }

        // Cầu nối Javascript <-> Android Native cho thông báo Popup (Heads-Up Notifications)
        webView.addJavascriptInterface(AndroidBridge(), "TuAudioAndroid")

        // Khóa kéo-tải-lại trên màn Bản đồ / Facebook chat (tránh cấn khi kéo bản đồ hoặc cuộn tin nhắn)
        swipeRefresh.setOnChildScrollUpCallback { _, _ ->
            val currentUrl = webView.url ?: ""
            val isInteractiveCanvas = currentUrl.contains("/admin/customer-map") ||
                currentUrl.contains("/admin/facebook-care")
            isInteractiveCanvas || webView.scrollY > 0
        }
        swipeRefresh.setColorSchemeColors(0xFF00B1A9.toInt(), 0xFF059669.toInt())
        swipeRefresh.setOnRefreshListener {
            offlineView.visibility = View.GONE
            webView.reload()
        }

        retryButton.setOnClickListener {
            offlineView.visibility = View.GONE
            webView.loadUrl(webView.url ?: adminHomeUrl)
        }

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                val uri = request?.url ?: return false
                val scheme = uri.scheme?.lowercase() ?: ""
                val host = uri.host?.lowercase() ?: ""

                // Mở trực tiếp ứng dụng Gọi điện, SMS, Email
                if (scheme == "tel" || scheme == "mailto" || scheme == "sms") {
                    openExternalIntent(Intent(Intent.ACTION_VIEW, uri))
                    return true
                }

                // Mở trực tiếp Zalo, Messenger, Facebook, Google Maps, YouTube bằng ứng dụng ngoài
                val externalHosts = listOf(
                    "zalo.me", "zaloapp.com", "chat.zalo.me",
                    "m.me", "facebook.com", "www.facebook.com", "fb.com",
                    "maps.app.goo.gl", "maps.google.com", "youtube.com", "www.youtube.com", "youtu.be",
                    "github.com"
                )
                if (scheme == "intent" || externalHosts.any { host == it || host.endsWith(".$it") } ||
                    (host == "www.google.com" && uri.path?.startsWith("/maps") == true)
                ) {
                    openExternalIntent(Intent(Intent.ACTION_VIEW, uri))
                    return true
                }

                return false
            }

            override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
                progressBar.visibility = View.VISIBLE
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                progressBar.visibility = View.GONE
                swipeRefresh.isRefreshing = false
                CookieManager.getInstance().flush()
                injectSafeAreaCss()
            }

            override fun onReceivedError(
                view: WebView?,
                request: WebResourceRequest?,
                error: WebResourceError?
            ) {
                if (request?.isForMainFrame == true) {
                    swipeRefresh.isRefreshing = false
                    progressBar.visibility = View.GONE
                    offlineView.visibility = View.VISIBLE
                }
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                progressBar.progress = newProgress
                progressBar.visibility = if (newProgress in 1..99) View.VISIBLE else View.GONE
            }

            override fun onShowFileChooser(
                webView: WebView?,
                callback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                filePathCallback?.onReceiveValue(null)
                filePathCallback = callback
                return try {
                    val intent = fileChooserParams?.createIntent()
                        ?: Intent(Intent.ACTION_GET_CONTENT).apply {
                            addCategory(Intent.CATEGORY_OPENABLE)
                            type = "*/*"
                        }
                    fileChooserLauncher.launch(intent)
                    true
                } catch (e: Exception) {
                    filePathCallback = null
                    Toast.makeText(this@MainActivity, "Không thể mở trình chọn tệp trên máy.", Toast.LENGTH_SHORT).show()
                    false
                }
            }

            override fun onGeolocationPermissionsShowPrompt(
                origin: String?,
                callback: GeolocationPermissions.Callback?
            ) {
                val hasFine = ContextCompat.checkSelfPermission(
                    this@MainActivity, Manifest.permission.ACCESS_FINE_LOCATION
                ) == PackageManager.PERMISSION_GRANTED
                val hasCoarse = ContextCompat.checkSelfPermission(
                    this@MainActivity, Manifest.permission.ACCESS_COARSE_LOCATION
                ) == PackageManager.PERMISSION_GRANTED
                if (hasFine || hasCoarse) {
                    callback?.invoke(origin, true, false)
                } else {
                    pendingGeoOrigin = origin
                    pendingGeoCallback = callback
                    locationPermissionLauncher.launch(
                        arrayOf(
                            Manifest.permission.ACCESS_FINE_LOCATION,
                            Manifest.permission.ACCESS_COARSE_LOCATION
                        )
                    )
                }
            }
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    val now = System.currentTimeMillis()
                    if (now - lastBackPressedMs < 2000L) {
                        finish()
                    } else {
                        lastBackPressedMs = now
                        Toast.makeText(this@MainActivity, "Bấm quay lại thêm lần nữa để thoát ứng dụng", Toast.LENGTH_SHORT).show()
                    }
                }
            }
        })

        val initialUrl = resolveTargetUrl(intent?.getStringExtra(NotificationHelper.EXTRA_TARGET_URL))
        if (savedInstanceState != null && intent?.getStringExtra(NotificationHelper.EXTRA_TARGET_URL).isNullOrBlank()) {
            webView.restoreState(savedInstanceState)
        } else {
            webView.loadUrl(initialUrl)
        }

        if (NotificationHelper.getAuthToken(this).isNotBlank()) {
            scheduleBackgroundPolling()
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val target = intent.getStringExtra(NotificationHelper.EXTRA_TARGET_URL)
        if (!target.isNullOrBlank()) {
            webView.loadUrl(resolveTargetUrl(target))
        }
    }

    override fun onResume() {
        super.onResume()
        mainHandler.removeCallbacks(livePollRunnable)
        mainHandler.postDelayed(livePollRunnable, 3_000L)
    }

    override fun onPause() {
        super.onPause()
        CookieManager.getInstance().flush()
        mainHandler.removeCallbacks(livePollRunnable)
    }

    override fun onDestroy() {
        mainHandler.removeCallbacks(livePollRunnable)
        pollExecutor.shutdownNow()
        super.onDestroy()
    }

    private fun resolveTargetUrl(raw: String?): String {
        val clean = raw?.trim().orEmpty()
        if (clean.isBlank()) return adminHomeUrl
        if (clean.startsWith("https://") || clean.startsWith("http://")) return clean
        return if (clean.startsWith("/")) "$siteOrigin$clean" else "$siteOrigin/$clean"
    }

    private fun scheduleBackgroundPolling() {
        val constraints = Constraints.Builder()
            .setRequiredNetworkType(NetworkType.CONNECTED)
            .build()

        val request = PeriodicWorkRequestBuilder<PushPollWorker>(15, TimeUnit.MINUTES)
            .setConstraints(constraints)
            .build()

        WorkManager.getInstance(applicationContext).enqueueUniquePeriodicWork(
            PushPollWorker.UNIQUE_WORK_NAME,
            ExistingPeriodicWorkPolicy.KEEP,
            request
        )
    }

    private fun cancelBackgroundPolling() {
        WorkManager.getInstance(applicationContext).cancelUniqueWork(PushPollWorker.UNIQUE_WORK_NAME)
    }

    private inner class AndroidBridge {
        @JavascriptInterface
        fun saveAuthToken(token: String?) {
            val clean = token?.trim().orEmpty()
            if (clean.isBlank()) return
            NotificationHelper.saveAuthToken(applicationContext, clean)
            scheduleBackgroundPolling()
            pollExecutor.execute { PushPollWorker.pollNow(applicationContext) }
        }

        @JavascriptInterface
        fun clearAuthToken() {
            NotificationHelper.clearAuthToken(applicationContext)
            cancelBackgroundPolling()
        }

        @JavascriptInterface
        fun hasNotificationPermission(): Boolean {
            return NotificationHelper.hasNotificationPermission(applicationContext)
        }

        @JavascriptInterface
        fun requestNotificationPermission() {
            runOnUiThread {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    val granted = ContextCompat.checkSelfPermission(
                        this@MainActivity,
                        Manifest.permission.POST_NOTIFICATIONS
                    ) == PackageManager.PERMISSION_GRANTED
                    if (granted) {
                        scheduleBackgroundPolling()
                        webView.evaluateJavascript(
                            "window.__tuAudioPushPermissionUpdated && window.__tuAudioPushPermissionUpdated(true);",
                            null
                        )
                    } else {
                        notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                    }
                } else {
                    scheduleBackgroundPolling()
                    webView.evaluateJavascript(
                        "window.__tuAudioPushPermissionUpdated && window.__tuAudioPushPermissionUpdated(true);",
                        null
                    )
                }
            }
        }

        @JavascriptInterface
        fun showNotification(title: String?, body: String?, url: String?) {
            NotificationHelper.markLocalTestShown(applicationContext)
            NotificationHelper.showHeadsUpNotification(
                context = applicationContext,
                title = title?.ifBlank { "Tú Audio Admin" } ?: "Tú Audio Admin",
                body = body ?: "",
                targetUrl = url?.ifBlank { "/admin/dashboard" } ?: "/admin/dashboard"
            )
        }
    }

    private fun openExternalIntent(intent: Intent) {
        try {
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            startActivity(intent)
        } catch (_: Exception) {
            Toast.makeText(this, "Không tìm thấy ứng dụng phù hợp để mở liên kết này.", Toast.LENGTH_SHORT).show()
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }
}
