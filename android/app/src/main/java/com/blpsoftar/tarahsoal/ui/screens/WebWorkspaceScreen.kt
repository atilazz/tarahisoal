package com.blpsoftar.tarahsoal.ui.screens

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.print.PrintAttributes
import android.print.PrintManager
import android.util.Base64
import android.view.View
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.JsResult
import android.webkit.MimeTypeMap
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Dns
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.WifiOff
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import com.blpsoftar.tarahsoal.config.ApiConfig
import com.blpsoftar.tarahsoal.config.WebSection
import com.blpsoftar.tarahsoal.data.FileStorageHelper
import com.blpsoftar.tarahsoal.data.SavedFileResult
import com.blpsoftar.tarahsoal.data.SessionState
import com.blpsoftar.tarahsoal.ui.components.AnimatedEntrance
import com.blpsoftar.tarahsoal.ui.components.AnimatedWebProgressBar
import com.blpsoftar.tarahsoal.ui.components.LivelyLoadingOverlay
import com.blpsoftar.tarahsoal.ui.i18n.LocalAppStrings
import com.blpsoftar.tarahsoal.ui.theme.EduColors
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import okhttp3.OkHttpClient
import okhttp3.Request
import java.net.URLDecoder
import java.util.concurrent.TimeUnit

@Stable
class WebWorkspaceController {
    internal var webView: WebView? = null
    var activeSection by mutableStateOf(WebSection.DASHBOARD)
    var activeExamId by mutableStateOf<String?>(null)
    var currentUrl by mutableStateOf("")
    var isLoading by mutableStateOf(true)
    var loadProgress by mutableIntStateOf(0)

    fun loadUrl(url: String) {
        webView?.post { webView?.loadUrl(url) }
    }

    fun navigateTo(baseUrl: String, section: WebSection, examId: String? = null) {
        activeSection = section
        if (!examId.isNullOrBlank()) activeExamId = examId
        val target = ApiConfig.panelUrl(baseUrl, section, examId ?: if (section == WebSection.BUILDER) activeExamId else null)
        loadUrl(target)
    }

    fun reload() {
        webView?.post { webView?.reload() }
    }

    fun goBack(): Boolean {
        val wv = webView ?: return false
        return if (wv.canGoBack()) {
            wv.goBack()
            true
        } else {
            false
        }
    }

    fun printCurrentPage(jobName: String = "tarahsoal-exam") {
        val wv = webView ?: return
        wv.post {
            val context = wv.context
            val printManager = context.getSystemService(Context.PRINT_SERVICE) as? PrintManager ?: return@post
            val safeName = jobName.ifBlank { "tarahsoal-exam" }.take(48)
            val adapter = wv.createPrintDocumentAdapter(safeName)
            val attrs = PrintAttributes.Builder()
                .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                .build()
            printManager.print(safeName, adapter, attrs)
        }
    }

    fun exportExcelFromPage() {
        val wv = webView ?: return
        // Extract visible exam questions / tables into UTF-8 BOM CSV compatible with Excel
        val script = """
            (function() {
              try {
                function clean(s) {
                  return String(s || '').replace(/\s+/g, ' ').trim();
                }
                function esc(v) {
                  var s = String(v == null ? '' : v).replace(/"/g, '""');
                  return '"' + s + '"';
                }
                var rows = [];
                var qRows = document.querySelectorAll('[data-question-row-id], .q-card, .question-row, .print-sheet tr');
                var tables = document.querySelectorAll('table');
                var foundStructured = false;

                if (tables && tables.length > 0) {
                  var bestTable = tables[0];
                  var bestCount = 0;
                  for (var ti = 0; ti < tables.length; ti++) {
                    var cnt = tables[ti].querySelectorAll('tr').length;
                    if (cnt > bestCount) { bestCount = cnt; bestTable = tables[ti]; }
                  }
                  if (bestCount >= 2) {
                    var trs = bestTable.querySelectorAll('tr');
                    for (var i = 0; i < trs.length; i++) {
                      var cells = trs[i].querySelectorAll('th, td');
                      if (cells.length === 0) continue;
                      var line = [];
                      for (var c = 0; c < cells.length; c++) {
                        line.push(esc(clean(cells[c].innerText)));
                      }
                      rows.push(line.join(','));
                    }
                    foundStructured = rows.length > 0;
                  }
                }

                if (!foundStructured && qRows && qRows.length > 0) {
                  rows.push([esc('ردیف'), esc('متن سوال')].join(','));
                  for (var q = 0; q < qRows.length; q++) {
                    var txt = clean(qRows[q].innerText);
                    if (txt) rows.push([esc(q + 1), esc(txt)].join(','));
                  }
                }

                if (rows.length === 0) {
                  rows.push([esc('عنوان صفحه'), esc('محتوا')].join(','));
                  rows.push([esc(clean(document.title)), esc(clean(document.body ? document.body.innerText : '').slice(0, 8000))].join(','));
                }

                var csv = '\uFEFF' + rows.join('\r\n');
                var b64 = btoa(unescape(encodeURIComponent(csv)));
                var safeTitle = (clean(document.title) || 'tarahsoal').replace(/[\\\/:*?"<>|\s]+/g, '_').slice(0, 40);
                var fname = safeTitle + '_' + (new Date().toISOString().slice(0, 10)) + '.csv';
                if (window.TarahBridge && window.TarahBridge.saveBase64File) {
                  window.TarahBridge.saveBase64File(fname, 'text/csv', b64);
                }
              } catch (e) {
                console.error('excel export error', e);
              }
            })();
        """.trimIndent()
        wv.post { wv.evaluateJavascript(script, null) }
    }

    fun triggerLogoutAndClearCookies(baseUrl: String) {
        val wv = webView ?: return
        wv.post {
            val logout = ApiConfig.logoutUrl(baseUrl)
            wv.loadUrl(logout)
            Handler(Looper.getMainLooper()).postDelayed({
                CookieManager.getInstance().removeAllCookies(null)
                CookieManager.getInstance().flush()
                wv.clearCache(true)
                wv.loadUrl(ApiConfig.loginUrl(baseUrl))
            }, 900)
        }
    }

    fun downloadDirectUrl(url: String, fallbackName: String, mimeType: String, session: SessionState, context: Context, onSaved: (SavedFileResult, String) -> Unit, onError: (String) -> Unit) {
        downloadUrlWithCookies(
            context = context,
            url = url,
            contentDisposition = null,
            mimeType = mimeType,
            userAgent = webView?.settings?.userAgentString,
            fallbackName = fallbackName,
            session = session,
            onSaved = onSaved,
            onError = onError
        )
    }
}

/**
 * Exposed to JavaScript inside WebView via @JavascriptInterface.
 * Protected from R8 shrinking inside proguard-rules.pro!
 */
class TarahBridge(
    private val context: Context,
    private val getSession: () -> SessionState,
    private val onFileSaved: (SavedFileResult, String) -> Unit,
    private val onError: (String) -> Unit,
    private val onPrintRequested: (String) -> Unit,
    private val onSectionChanged: (String, String) -> Unit
) {
    private val mainHandler = Handler(Looper.getMainLooper())

    @JavascriptInterface
    fun saveBase64File(fileName: String, mimeType: String, base64Data: String) {
        CoroutineScope(Dispatchers.IO).launch {
            runCatching {
                val cleanB64 = if (base64Data.contains(",")) {
                    base64Data.substringAfter(",")
                } else {
                    base64Data
                }
                val bytes = Base64.decode(cleanB64, Base64.DEFAULT)
                val resolvedMime = mimeType.ifBlank { guessMimeType(fileName) }
                val saved = FileStorageHelper.saveBytes(
                    context = context,
                    fileName = fileName.ifBlank { "tarahsoal_export" },
                    mimeType = resolvedMime,
                    bytes = bytes,
                    target = getSession().storageTarget
                ).getOrThrow()
                mainHandler.post { onFileSaved(saved, resolvedMime) }
            }.onFailure { err ->
                mainHandler.post { onError(err.message ?: "خطا در ذخیره فایل") }
            }
        }
    }

    @JavascriptInterface
    fun printPage(jobName: String) {
        mainHandler.post { onPrintRequested(jobName) }
    }

    @JavascriptInterface
    fun notifySection(tab: String, examId: String) {
        mainHandler.post { onSectionChanged(tab, examId) }
    }

    @JavascriptInterface
    fun openExternalUrl(url: String) {
        mainHandler.post {
            runCatching {
                val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                context.startActivity(intent)
            }
        }
    }
}

private val httpDownloaderClient: OkHttpClient by lazy {
    OkHttpClient.Builder()
        .connectTimeout(25, TimeUnit.SECONDS)
        .readTimeout(60, TimeUnit.SECONDS)
        .followRedirects(true)
        .followSslRedirects(true)
        .build()
}

private fun downloadUrlWithCookies(
    context: Context,
    url: String,
    contentDisposition: String?,
    mimeType: String?,
    userAgent: String?,
    fallbackName: String? = null,
    session: SessionState,
    onSaved: (SavedFileResult, String) -> Unit,
    onError: (String) -> Unit
) {
    val mainHandler = Handler(Looper.getMainLooper())
    CoroutineScope(Dispatchers.IO).launch {
        runCatching {
            if (url.startsWith("data:", ignoreCase = true)) {
                val header = url.substringBefore(",")
                val data = url.substringAfter(",")
                val inferredMime = header.removePrefix("data:").substringBefore(";").ifBlank { "application/octet-stream" }
                val ext = MimeTypeMap.getSingleton().getExtensionFromMimeType(inferredMime) ?: "bin"
                val bytes = if (header.contains(";base64")) {
                    Base64.decode(data, Base64.DEFAULT)
                } else {
                    URLDecoder.decode(data, "UTF-8").toByteArray(Charsets.UTF_8)
                }
                val name = fallbackName ?: "tarahsoal_export.$ext"
                val saved = FileStorageHelper.saveBytes(context, name, inferredMime, bytes, session.storageTarget).getOrThrow()
                mainHandler.post { onSaved(saved, inferredMime) }
                return@launch
            }

            val cookie = CookieManager.getInstance().getCookie(url)
            val reqBuilder = Request.Builder().url(url)
            if (!cookie.isNullOrBlank()) reqBuilder.header("Cookie", cookie)
            if (!userAgent.isNullOrBlank()) reqBuilder.header("User-Agent", userAgent)
            val resp = httpDownloaderClient.newCall(reqBuilder.build()).execute()
            if (!resp.isSuccessful) {
                throw IllegalStateException("خطای سرور (${resp.code})")
            }
            val bytes = resp.body?.bytes() ?: throw IllegalStateException("فایل خالی دریافت شد")
            val headerDisp = resp.header("Content-Disposition") ?: contentDisposition
            val respMime = resp.header("Content-Type")?.substringBefore(";")?.trim()
                ?: mimeType
                ?: "application/octet-stream"
            val guessedName = fallbackName
                ?: extractFileName(headerDisp, url, respMime)
            val finalMime = respMime.ifBlank { guessMimeType(guessedName) }

            val saved = FileStorageHelper.saveBytes(
                context = context,
                fileName = guessedName,
                mimeType = finalMime,
                bytes = bytes,
                target = session.storageTarget
            ).getOrThrow()
            mainHandler.post { onSaved(saved, finalMime) }
        }.onFailure { err ->
            mainHandler.post { onError(err.message ?: "خطا در دانلود فایل") }
        }
    }
}

private fun extractFileName(contentDisposition: String?, url: String, mimeType: String?): String {
    if (!contentDisposition.isNullOrBlank()) {
        val utf8Match = Regex("filename\\*=UTF-8''([^;]+)", RegexOption.IGNORE_CASE).find(contentDisposition)
        if (utf8Match != null) {
            return runCatching { URLDecoder.decode(utf8Match.groupValues[1].trim(), "UTF-8") }
                .getOrDefault(utf8Match.groupValues[1].trim())
        }
        val plainMatch = Regex("filename=\"?([^\";]+)\"?", RegexOption.IGNORE_CASE).find(contentDisposition)
        if (plainMatch != null) {
            return plainMatch.groupValues[1].trim()
        }
    }
    return URLUtil.guessFileName(url, contentDisposition, mimeType)
        .ifBlank { "tarahsoal_export" }
}

private fun guessMimeType(fileName: String): String {
    val ext = fileName.substringAfterLast('.', "").lowercase()
    return when (ext) {
        "docx" -> "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        "doc" -> "application/msword"
        "xlsx" -> "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        "xls" -> "application/vnd.ms-excel"
        "csv" -> "text/csv"
        "pdf" -> "application/pdf"
        "json" -> "application/json"
        "html", "htm" -> "text/html"
        "zip" -> "application/zip"
        "png" -> "image/png"
        "jpg", "jpeg" -> "image/jpeg"
        else -> MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext) ?: "application/octet-stream"
    }
}

private fun parseUrlSection(url: String): Pair<WebSection?, String?> {
    val uri = runCatching { Uri.parse(url) }.getOrNull() ?: return null to null
    val tab = uri.getQueryParameter("tab")
    val examId = uri.getQueryParameter("exam_id")
    val section = when {
        !tab.isNullOrBlank() -> WebSection.fromTab(tab)
        url.contains("panel.php") -> WebSection.DASHBOARD
        else -> null
    }
    return section to examId
}

/**
 * Injects:
 * 1) Blob/Data download interception -> TarahBridge.saveBase64File
 * 2) window.print() override -> TarahBridge.printPage (Android A4 PDF)
 * 3) Lively GPU-accelerated CSS animations across cards, modals, buttons & toasts
 *    (strictly skipped on @media print and .print-sheet exports)
 * 4) Sync current tab/exam_id back to native Compose Drawer & Bottom Bar
 */
private fun buildInjectedJs(darkMode: Boolean): String {
    val themeFlag = if (darkMode) "dark" else "light"
    return """
    (function() {
      // 1. Report current section back to Kotlin shell
      try {
        var params = new URLSearchParams(window.location.search || '');
        var tab = params.get('tab') || (location.pathname.indexOf('panel.php') >= 0 ? 'dashboard' : '');
        var eid = params.get('exam_id') || '';
        if (window.TarahBridge && window.TarahBridge.notifySection) {
          window.TarahBridge.notifySection(tab, eid);
        }
      } catch (e) {}

      // 2. Intercept window.print() -> Android PrintManager A4 PDF
      if (!window.__tarahPrintHooked) {
        window.__tarahPrintHooked = true;
        var origPrint = window.print ? window.print.bind(window) : null;
        window.print = function() {
          if (window.TarahBridge && window.TarahBridge.printPage) {
            window.TarahBridge.printPage(document.title || 'tarahsoal-exam');
          } else if (origPrint) {
            origPrint();
          }
        };
      }

      // 3. Intercept blob:/data: downloads from <a download> & programmatic clicks
      if (!window.__tarahDownloadHooked) {
        window.__tarahDownloadHooked = true;
        function handleBlobUrl(href, fileName) {
          if (!href) return false;
          if (href.indexOf('blob:') === 0) {
            fetch(href).then(function(r) { return r.blob(); }).then(function(blob) {
              var reader = new FileReader();
              reader.onloadend = function() {
                if (window.TarahBridge && window.TarahBridge.saveBase64File) {
                  window.TarahBridge.saveBase64File(fileName || 'tarahsoal_export', blob.type || '', reader.result || '');
                }
              };
              reader.readAsDataURL(blob);
            }).catch(function(err){ console.error('blob fetch fail', err); });
            return true;
          }
          if (href.indexOf('data:') === 0) {
            var mime = (href.split(';')[0] || '').replace('data:', '');
            if (window.TarahBridge && window.TarahBridge.saveBase64File) {
              window.TarahBridge.saveBase64File(fileName || 'tarahsoal_export', mime, href);
            }
            return true;
          }
          return false;
        }

        document.addEventListener('click', function(ev) {
          var a = ev.target && ev.target.closest ? ev.target.closest('a[download], a[href^="blob:"], a[href^="data:"]') : null;
          if (!a) return;
          var href = a.getAttribute('href') || '';
          if (href.indexOf('blob:') === 0 || href.indexOf('data:') === 0) {
            ev.preventDefault();
            ev.stopPropagation();
            handleBlobUrl(href, a.getAttribute('download') || 'tarahsoal_export');
          }
        }, true);

        var origAnchorClick = HTMLAnchorElement.prototype.click;
        HTMLAnchorElement.prototype.click = function() {
          var href = this.getAttribute('href') || this.href || '';
          var hasDownload = this.hasAttribute('download');
          if ((href.indexOf('blob:') === 0 || href.indexOf('data:') === 0) && hasDownload) {
            handleBlobUrl(href, this.getAttribute('download') || 'tarahsoal_export');
            return;
          }
          return origAnchorClick.apply(this, arguments);
        };
      }

      // 4. Lively, smooth micro-animations inside WebView pages (never touches print/PDF)
      try {
        var styleId = 'tarah-native-motion-css';
        var el = document.getElementById(styleId);
        if (!el) {
          el = document.createElement('style');
          el.id = styleId;
          el.textContent =
            '@media screen {' +
            '  @keyframes tarahSlideRise { from { opacity: 0; transform: translateY(14px) scale(0.985); } to { opacity: 1; transform: translateY(0) scale(1); } }' +
            '  @keyframes tarahPopSpring { from { opacity: 0; transform: scale(0.93) translateY(8px); } to { opacity: 1; transform: scale(1) translateY(0); } }' +
            '  @keyframes tarahFadeSoft { from { opacity: 0; } to { opacity: 1; } }' +
            '  main, .content-wrap, .panel-main, .tab-content, .page-wrap, .container { animation: tarahFadeSoft 260ms ease-out both; }' +
            '  .card, .stat-card, .exam-card, .q-card, .question-card, .bank-card, .plan-card, .metric-card, .panel-card, .holo-card, section > div.bg-white {' +
            '    animation: tarahSlideRise 380ms cubic-bezier(0.22, 1, 0.36, 1) both;' +
            '    transition: transform 200ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 200ms ease;' +
            '  }' +
            '  .card:nth-child(2), .stat-card:nth-child(2), .exam-card:nth-child(2) { animation-delay: 45ms; }' +
            '  .card:nth-child(3), .stat-card:nth-child(3), .exam-card:nth-child(3) { animation-delay: 90ms; }' +
            '  .card:nth-child(4), .stat-card:nth-child(4), .exam-card:nth-child(4) { animation-delay: 135ms; }' +
            '  .card:nth-child(5), .stat-card:nth-child(5), .exam-card:nth-child(5) { animation-delay: 180ms; }' +
            '  .modal-card, .modal-box, .modal-dialog, [role="dialog"] > div { animation: tarahPopSpring 260ms cubic-bezier(0.22, 1, 0.36, 1) both; }' +
            '  button, .btn, a.btn { transition: transform 140ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 180ms ease, filter 160ms ease; }' +
            '  button:active, .btn:active, a.btn:active { transform: scale(0.955); }' +
            '  html.is-pdf-exporting * { animation: none !important; transition: none !important; }' +
            '}' +
            '@media (prefers-reduced-motion: reduce) {' +
            '  * { animation: none !important; transition: none !important; }' +
            '}';
          document.head.appendChild(el);
        }
        document.documentElement.setAttribute('data-tarah-app-theme', '$themeFlag');
      } catch (e) {}
    })();
    """.trimIndent()
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun WebWorkspaceScreen(
    session: SessionState,
    controller: WebWorkspaceController,
    onFileSaved: (SavedFileResult, String) -> Unit,
    onError: (String) -> Unit,
    onOpenServerSettings: () -> Unit,
    modifier: Modifier = Modifier
) {
    val s = LocalAppStrings.current
    val context = LocalContext.current

    var hasError by remember { mutableStateOf(false) }
    var errorDetail by remember { mutableStateOf("") }
    var jsAlertMsg by remember { mutableStateOf<String?>(null) }
    var jsAlertResult by remember { mutableStateOf<JsResult?>(null) }
    var jsConfirmMsg by remember { mutableStateOf<String?>(null) }
    var jsConfirmResult by remember { mutableStateOf<JsResult?>(null) }
    var fileUploadCallback by remember { mutableStateOf<ValueCallback<Array<Uri>>?>(null) }
    var initialLoaded by remember { mutableStateOf(false) }

    val fileChooserLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val cb = fileUploadCallback
        fileUploadCallback = null
        if (cb == null) return@rememberLauncherForActivityResult
        if (result.resultCode == Activity.RESULT_OK && result.data != null) {
            val data = result.data!!
            val clipData = data.clipData
            val uris = when {
                clipData != null && clipData.itemCount > 0 -> {
                    Array(clipData.itemCount) { i -> clipData.getItemAt(i).uri }
                }
                data.data != null -> arrayOf(data.data!!)
                else -> null
            }
            cb.onReceiveValue(uris)
        } else {
            cb.onReceiveValue(null)
        }
    }

    val startUrl = remember(session.baseUrl) {
        ApiConfig.panelUrl(session.baseUrl, controller.activeSection, controller.activeExamId)
    }

    // Back navigation is handled centrally by MainActivity (previous page -> dashboard -> double-back exit)

    // Re-sync animations / dark flag when darkMode toggles
    LaunchedEffect(session.darkMode) {
        controller.webView?.evaluateJavascript(buildInjectedJs(session.darkMode), null)
    }

    // Reload when server URL changes
    LaunchedEffect(session.baseUrl) {
        if (initialLoaded) {
            hasError = false
            controller.loadUrl(startUrl)
        }
    }

    DisposableEffect(Unit) {
        onDispose {
            fileUploadCallback?.onReceiveValue(null)
            fileUploadCallback = null
            controller.webView?.destroy()
            controller.webView = null
        }
    }

    Box(modifier = modifier.fillMaxSize()) {
        AndroidView(
            modifier = Modifier.fillMaxSize(),
            factory = { ctx ->
                WebView(ctx).apply {
                    controller.webView = this
                    setLayerType(View.LAYER_TYPE_HARDWARE, null)

                    settings.apply {
                        javaScriptEnabled = true
                        domStorageEnabled = true
                        databaseEnabled = true
                        allowFileAccess = true
                        allowContentAccess = true
                        loadsImagesAutomatically = true
                        javaScriptCanOpenWindowsAutomatically = true
                        setSupportMultipleWindows(false)
                        setSupportZoom(true)
                        builtInZoomControls = true
                        displayZoomControls = false
                        useWideViewPort = true
                        loadWithOverviewMode = true
                        mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
                        cacheMode = WebSettings.LOAD_DEFAULT
                        userAgentString = "$userAgentString TarahSoalAndroid/${ApiConfig.APP_VERSION}"
                    }

                    val cm = CookieManager.getInstance()
                    cm.setAcceptCookie(true)
                    cm.setAcceptThirdPartyCookies(this, true)

                    addJavascriptInterface(
                        TarahBridge(
                            context = ctx.applicationContext,
                            getSession = { session },
                            onFileSaved = onFileSaved,
                            onError = onError,
                            onPrintRequested = { title -> controller.printCurrentPage(title) },
                            onSectionChanged = { tab, eid ->
                                WebSection.fromTab(tab)?.let { controller.activeSection = it }
                                if (eid.isNotBlank()) controller.activeExamId = eid
                            }
                        ),
                        "TarahBridge"
                    )

                    setDownloadListener { url, userAgent, contentDisposition, mimeType, _ ->
                        downloadUrlWithCookies(
                            context = ctx.applicationContext,
                            url = url,
                            contentDisposition = contentDisposition,
                            mimeType = mimeType,
                            userAgent = userAgent,
                            session = session,
                            onSaved = onFileSaved,
                            onError = onError
                        )
                    }

                    webChromeClient = object : WebChromeClient() {
                        override fun onProgressChanged(view: WebView?, newProgress: Int) {
                            controller.loadProgress = newProgress
                            if (newProgress >= 95) {
                                controller.isLoading = false
                            }
                        }

                        override fun onShowFileChooser(
                            webView: WebView?,
                            filePathCallback: ValueCallback<Array<Uri>>?,
                            fileChooserParams: FileChooserParams?
                        ): Boolean {
                            fileUploadCallback?.onReceiveValue(null)
                            fileUploadCallback = filePathCallback
                            return runCatching {
                                val intent = fileChooserParams?.createIntent()
                                    ?: Intent(Intent.ACTION_GET_CONTENT).apply {
                                        addCategory(Intent.CATEGORY_OPENABLE)
                                        type = "image/*"
                                    }
                                fileChooserLauncher.launch(intent)
                                true
                            }.getOrElse {
                                fileUploadCallback?.onReceiveValue(null)
                                fileUploadCallback = null
                                false
                            }
                        }

                        override fun onJsAlert(view: WebView?, url: String?, message: String?, result: JsResult?): Boolean {
                            jsAlertMsg = message.orEmpty()
                            jsAlertResult = result
                            return true
                        }

                        override fun onJsConfirm(view: WebView?, url: String?, message: String?, result: JsResult?): Boolean {
                            jsConfirmMsg = message.orEmpty()
                            jsConfirmResult = result
                            return true
                        }
                    }

                    webViewClient = object : WebViewClient() {
                        override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                            val reqUrl = request?.url?.toString() ?: return false
                            val lower = reqUrl.lowercase()

                            // Direct download endpoints inside PHP server
                            val isDownloadScript = listOf(
                                "export_word.php",
                                "export_excel.php",
                                "export_json.php",
                                "export_answer_word.php",
                                "export_sheet_word.php",
                                "action=download_backup"
                            ).any { lower.contains(it) }

                            if (isDownloadScript || lower.startsWith("blob:") || lower.startsWith("data:")) {
                                downloadUrlWithCookies(
                                    context = ctx.applicationContext,
                                    url = reqUrl,
                                    contentDisposition = null,
                                    mimeType = null,
                                    userAgent = view?.settings?.userAgentString,
                                    session = session,
                                    onSaved = onFileSaved,
                                    onError = onError
                                )
                                return true
                            }

                            if (lower.startsWith("mailto:") || lower.startsWith("tel:")) {
                                runCatching {
                                    ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(reqUrl)))
                                }
                                return true
                            }

                            return false
                        }

                        override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
                            super.onPageStarted(view, url, favicon)
                            controller.isLoading = true
                            hasError = false
                            url?.let {
                                controller.currentUrl = it
                                val (sec, eid) = parseUrlSection(it)
                                if (sec != null) controller.activeSection = sec
                                if (!eid.isNullOrBlank()) controller.activeExamId = eid
                            }
                        }

                        override fun onPageFinished(view: WebView?, url: String?) {
                            super.onPageFinished(view, url)
                            controller.isLoading = false
                            controller.loadProgress = 100
                            url?.let {
                                controller.currentUrl = it
                                val (sec, eid) = parseUrlSection(it)
                                if (sec != null) controller.activeSection = sec
                                if (!eid.isNullOrBlank()) controller.activeExamId = eid
                            }
                            CookieManager.getInstance().flush()
                            view?.evaluateJavascript(buildInjectedJs(session.darkMode), null)
                        }

                        override fun onReceivedError(
                            view: WebView?,
                            request: WebResourceRequest?,
                            error: WebResourceError?
                        ) {
                            if (request?.isForMainFrame == true) {
                                hasError = true
                                controller.isLoading = false
                                errorDetail = error?.description?.toString().orEmpty()
                            }
                        }
                    }

                    initialLoaded = true
                    loadUrl(startUrl)
                }
            }
        )

        // Glowing progress bar at top edge while loading
        AnimatedVisibility(
            visible = controller.isLoading && controller.loadProgress < 100,
            enter = fadeIn(),
            exit = fadeOut(),
            modifier = Modifier.align(Alignment.TopCenter)
        ) {
            AnimatedWebProgressBar(progress = controller.loadProgress)
        }

        // Lively floating loading overlay on initial page load
        AnimatedVisibility(
            visible = controller.isLoading && controller.loadProgress < 45 && !hasError,
            enter = fadeIn() + scaleIn(initialScale = 0.96f),
            exit = fadeOut() + scaleOut(targetScale = 1.03f),
            modifier = Modifier.fillMaxSize()
        ) {
            LivelyLoadingOverlay(
                label = s.loading,
                modifier = Modifier.fillMaxSize()
            )
        }

        // Friendly animated error card if unreachable
        AnimatedVisibility(
            visible = hasError,
            enter = fadeIn() + scaleIn(initialScale = 0.94f),
            exit = fadeOut(),
            modifier = Modifier.fillMaxSize()
        ) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(24.dp),
                contentAlignment = Alignment.Center
            ) {
                AnimatedEntrance {
                    Surface(
                        shape = RoundedCornerShape(26.dp),
                        color = MaterialTheme.colorScheme.surface,
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                        tonalElevation = 4.dp
                    ) {
                        Column(
                            modifier = Modifier.padding(24.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.WifiOff,
                                contentDescription = null,
                                tint = EduColors.Terracotta,
                                modifier = Modifier.size(48.dp)
                            )
                            Text(
                                text = s.webErrorTitle,
                                style = MaterialTheme.typography.titleLarge,
                                fontWeight = FontWeight.Bold,
                                textAlign = TextAlign.Center
                            )
                            Text(
                                text = s.webErrorSubtitle,
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                textAlign = TextAlign.Center
                            )
                            if (errorDetail.isNotBlank()) {
                                Text(
                                    text = errorDetail,
                                    style = MaterialTheme.typography.labelSmall,
                                    color = EduColors.Terracotta,
                                    textAlign = TextAlign.Center
                                )
                            }
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                OutlinedButton(
                                    onClick = onOpenServerSettings,
                                    shape = RoundedCornerShape(14.dp),
                                    modifier = Modifier.weight(1f)
                                ) {
                                    Icon(Icons.Rounded.Dns, null, modifier = Modifier.size(16.dp))
                                    Spacer(Modifier.width(6.dp))
                                    Text(s.serverSettings, maxLines = 1)
                                }
                                Button(
                                    onClick = {
                                        hasError = false
                                        controller.loadUrl(ApiConfig.panelUrl(session.baseUrl, controller.activeSection))
                                    },
                                    shape = RoundedCornerShape(14.dp),
                                    modifier = Modifier.weight(1f)
                                ) {
                                    Icon(Icons.Rounded.Refresh, null, modifier = Modifier.size(16.dp))
                                    Spacer(Modifier.width(6.dp))
                                    Text(s.retry, maxLines = 1)
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    // Native Compose dialogs for JS alert() / confirm()
    jsAlertMsg?.let { msg ->
        AlertDialog(
            onDismissRequest = {
                jsAlertResult?.confirm()
                jsAlertMsg = null
                jsAlertResult = null
            },
            title = { Text(s.appName) },
            text = { Text(msg) },
            confirmButton = {
                TextButton(onClick = {
                    jsAlertResult?.confirm()
                    jsAlertMsg = null
                    jsAlertResult = null
                }) { Text(s.close) }
            }
        )
    }

    jsConfirmMsg?.let { msg ->
        AlertDialog(
            onDismissRequest = {
                jsConfirmResult?.cancel()
                jsConfirmMsg = null
                jsConfirmResult = null
            },
            title = { Text(s.appName) },
            text = { Text(msg) },
            confirmButton = {
                Button(onClick = {
                    jsConfirmResult?.confirm()
                    jsConfirmMsg = null
                    jsConfirmResult = null
                }) { Text(s.save) }
            },
            dismissButton = {
                TextButton(onClick = {
                    jsConfirmResult?.cancel()
                    jsConfirmMsg = null
                    jsConfirmResult = null
                }) { Text(s.cancel) }
            }
        )
    }
}
