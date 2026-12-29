package com.example.ndsemu

import android.Manifest
import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.DocumentsContract
import android.provider.Settings
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.JsResult
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.lifecycle.lifecycleScope
import fi.iki.elonen.NanoHTTPD
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private var assetServer: AssetServer? = null

    private val REQUEST_FILE_PICKER = 1001
    private val REQUEST_OPEN_DOCUMENT_TREE = 1003
    private val REQUEST_CREATE_SAVE = 1004
    private val REQUEST_OPEN_SAVE = 1005

    // "Meus Jogos": pasta de ROMs escolhida pelo usuário (SAF, permissão persistente)
    private var romFolderUri: Uri? = null
    private var romList: List<RomEntry> = emptyList()
    private var pendingRomUri: Uri? = null

    // Updater de saves da bateria (export/import via SAF)
    private var pendingSaveExportCallback: String? = null
    private var pendingSaveImportCallback: String? = null
    private var pendingExportB64: String? = null

    /** Uma ROM da pasta "Meus Jogos" + capa opcional (mesmo nome base + .png/.jpg...). */
    data class RomEntry(val name: String, val uri: Uri, val coverUri: Uri? = null)
    private var pendingFolderCallback: String? = null

    private val ROM_EXTENSIONS = setOf("nds", "gba", "gbc", "gb", "sfc", "smc", "fig", "swc", "n64", "z64", "v64", "zip")

    // Configuração do repositório para update checker
    private val GITHUB_OWNER = "angelsivafenix-ai"
    private val GITHUB_REPO = "nd-emulator"
    private val CURRENT_VERSION_NAME = "3.19.1"

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Tela cheia: ocultar status bar e navigation bar
        window.setFlags(
            WindowManager.LayoutParams.FLAG_FULLSCREEN,
            WindowManager.LayoutParams.FLAG_FULLSCREEN
        )
        window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or
            View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN or
            View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION or
            View.SYSTEM_UI_FLAG_HIDE_NAVIGATION

        setContentView(R.layout.activity_main)

        webView = findViewById(R.id.webView)

        val ws: WebSettings = webView.settings
        ws.javaScriptEnabled = true
        ws.domStorageEnabled = true
        ws.allowFileAccess = true
        ws.allowFileAccessFromFileURLs = true
        ws.allowUniversalAccessFromFileURLs = true
        ws.cacheMode = WebSettings.LOAD_DEFAULT
        ws.userAgentString =
            "Mozilla/5.0 (Linux; Android 10; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36"

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                return false
            }

            // "/romstream/current": stream da ROM selecionada na pasta "Meus Jogos"
            // (interceptado antes do NetworkStack — não passa pelo NanoHTTPD)
            // "/romstream/cover?i=N": capa (imagem) da ROM N da lista
            override fun shouldInterceptRequest(
                view: WebView?, request: WebResourceRequest?
            ): WebResourceResponse? {
                val path = request?.url?.path
                if (path == "/romstream/cover") {
                    val idx = request.url.getQueryParameter("i")?.toIntOrNull() ?: -1
                    val cover = synchronized(this@MainActivity) {
                        if (idx in romList.indices) romList[idx].coverUri else null
                    }
                    if (cover == null) {
                        return WebResourceResponse(
                            "text/plain", "utf-8",
                            ByteArrayInputStream("Sem capa".toByteArray())
                        )
                    }
                    return try {
                        val stream = contentResolver.openInputStream(cover)
                            ?: throw IOException("Não foi possível abrir a capa")
                        val ext = cover.lastPathSegment?.substringAfterLast('.', "")?.lowercase()
                        val mime = when (ext) {
                            "png" -> "image/png"
                            "jpg", "jpeg" -> "image/jpeg"
                            "webp" -> "image/webp"
                            "bmp" -> "image/bmp"
                            else -> "application/octet-stream"
                        }
                        WebResourceResponse(mime, null, stream)
                    } catch (e: Exception) {
                        e.printStackTrace()
                        WebResourceResponse(
                            "text/plain", "utf-8",
                            ByteArrayInputStream("Erro ao ler a capa: ${e.message}".toByteArray())
                        )
                    }
                }
                if (path != "/romstream/current") return null
                val uri = synchronized(this@MainActivity) { pendingRomUri }
                if (uri == null) {
                    return WebResourceResponse(
                        "text/plain", "utf-8",
                        ByteArrayInputStream("Nenhuma ROM selecionada".toByteArray())
                    )
                }
                return try {
                    val stream = contentResolver.openInputStream(uri)
                        ?: throw IOException("Não foi possível abrir a ROM")
                    WebResourceResponse("application/octet-stream", null, stream)
                } catch (e: Exception) {
                    e.printStackTrace()
                    WebResourceResponse(
                        "text/plain", "utf-8",
                        ByteArrayInputStream("Erro ao ler a ROM: ${e.message}".toByteArray())
                    )
                }
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                webView: WebView,
                filePathCallback: ValueCallback<Array<Uri>>,
                fileChooserParams: WebChromeClient.FileChooserParams
            ): Boolean {
                this@MainActivity.filePathCallback = filePathCallback
                openFilePicker()
                return true
            }

            // Sem estes handlers, alert()/confirm() do JS somem silenciosamente.
            // Mensagem rolável + selecionável + botão Copiar (pra mandar o erro).
            override fun onJsAlert(
                view: WebView?, url: String?, message: String?, result: JsResult?
            ): Boolean {
                result?.confirm()
                val tv = android.widget.TextView(this@MainActivity).apply {
                    text = message
                    setPadding(48, 24, 48, 12)
                    setTextIsSelectable(true)
                }
                val scroll = android.widget.ScrollView(this@MainActivity).apply { addView(tv) }
                AlertDialog.Builder(this@MainActivity)
                    .setTitle("Aviso")
                    .setView(scroll)
                    .setPositiveButton("OK", null)
                    .setNeutralButton("Copiar") { _, _ ->
                        val cm = getSystemService(CLIPBOARD_SERVICE) as android.content.ClipboardManager
                        cm.setPrimaryClip(android.content.ClipData.newPlainText("aviso", message ?: ""))
                        Toast.makeText(this@MainActivity, "Mensagem copiada ✓", Toast.LENGTH_SHORT).show()
                    }
                    .show()
                return true
            }

            override fun onJsConfirm(
                view: WebView?, url: String?, message: String?, result: JsResult?
            ): Boolean {
                AlertDialog.Builder(this@MainActivity)
                    .setMessage(message)
                    .setPositiveButton("OK") { _, _ -> result?.confirm() }
                    .setNegativeButton("Cancelar") { _, _ -> result?.cancel() }
                    .setOnCancelListener { result?.cancel() }
                    .show()
                return true
            }
        }

        // Bridge JS↔Kotlin para o scanner de pasta "Meus Jogos"
        webView.addJavascriptInterface(AndroidBridge(), "Android")
        restoreRomFolder()

        // Carrega o emulador via servidor HTTP local (127.0.0.1) com headers
        // COOP/COEP: necessário para SharedArrayBuffer (pthreads do melonDS-WASM),
        // AudioWorklet, OPFS e IndexedDB. Cai para file:// se o servidor falhar.
        val loaded = startAssetServer()
        if (!loaded) {
            webView.loadUrl("file:///android_asset/www/index.html")
        }

        // Verifica atualizações após 2 segundos
        checkForUpdates()
    }

    /**
     * Verifica se há uma nova versão disponível no GitHub (usando Coroutines)
     */
    private fun checkForUpdates() {
        lifecycleScope.launch {
            val result = withContext(Dispatchers.IO) {
                try {
                    val url = URL("https://api.github.com/repos/$GITHUB_OWNER/$GITHUB_REPO/releases/latest")
                    val connection = url.openConnection() as HttpURLConnection
                    connection.requestMethod = "GET"
                    connection.setRequestProperty("Accept", "application/vnd.github+json")
                    connection.setRequestProperty("User-Agent", "NDS-Emulator-Android")
                    connection.connectTimeout = 10000
                    connection.readTimeout = 10000

                    if (connection.responseCode == HttpURLConnection.HTTP_OK) {
                        connection.inputStream.bufferedReader().use { it.readText() }
                    } else {
                        null
                    }
                } catch (e: Exception) {
                    e.printStackTrace()
                    null
                }
            }

            if (result == null) return@launch

            try {
                val json = org.json.JSONObject(result)
                val tagName = if (json.has("tag_name")) json.getString("tag_name") else null
                val htmlUrl = if (json.has("html_url")) json.getString("html_url") else null
                val body = if (json.has("body")) json.optString("body", "") else ""

                // URL do asset .apk da release (para o updater in-app)
                var apkUrl: String? = null
                if (json.has("assets")) {
                    val assets = json.getJSONArray("assets")
                    for (i in 0 until assets.length()) {
                        val asset = assets.getJSONObject(i)
                        val assetUrl = asset.optString("browser_download_url", "")
                        if (asset.optString("name", "").endsWith(".apk") && assetUrl.isNotEmpty()) {
                            apkUrl = assetUrl
                            break
                        }
                    }
                }

                if (tagName != null) {
                    // Compara semver completo (major.minor.patch), não só o major
                    val remote = parseVersion(tagName)
                    val current = parseVersion(CURRENT_VERSION_NAME)
                    if (isNewer(remote, current)) {
                        showUpdateDialog(tagName, body ?: "", htmlUrl ?: "", apkUrl)
                    }
                }
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }

    /** "v3.1.0" / "3.1" / "v3" -> [3, 1, 0] (preenche com zeros). */
    private fun parseVersion(s: String): IntArray {
        val cleaned = s.trim().removePrefix("v").removePrefix("V")
        val nums = cleaned.split(".").map { part ->
            part.takeWhile { it.isDigit() }.toIntOrNull() ?: 0
        }
        return IntArray(3) { i -> nums.getOrElse(i) { 0 } }
    }

    private fun isNewer(remote: IntArray, current: IntArray): Boolean {
        for (i in 0 until 3) {
            if (remote[i] != current[i]) return remote[i] > current[i]
        }
        return false
    }

    private fun showUpdateDialog(version: String, changelog: String, url: String, apkUrl: String?) {
        AlertDialog.Builder(this)
            .setTitle("Atualização disponível")
            .setMessage("Versão $version está disponível.\n\n$changelog\n\nDeseja atualizar agora?")
            .setPositiveButton("Atualizar") { _, _ ->
                if (apkUrl != null) {
                    // Updater in-app: baixa o APK e abre o instalador
                    downloadAndInstall(apkUrl)
                } else {
                    // Fallback: abre a página da release no navegador
                    val intent = Intent(Intent.ACTION_VIEW).apply {
                        data = Uri.parse(url)
                    }
                    startActivity(intent)
                }
            }
            .setNegativeButton("Depois") { _, _ -> }
            .setCancelable(false)
            .show()
    }

    /**
     * Updater in-app: baixa o APK da release com barra de progresso
     * e abre o instalador do Android quando terminar.
     */
    private fun downloadAndInstall(url: String) {
        val progressBar = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
            max = 100
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).also { it.setMargins(48, 32, 48, 8) }
        }
        val label = TextView(this).apply {
            text = "Baixando atualização..."
            gravity = Gravity.CENTER
            setPadding(48, 0, 48, 32)
        }
        val container = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            addView(progressBar)
            addView(label)
        }
        val dialog = AlertDialog.Builder(this)
            .setTitle("Atualizando")
            .setView(container)
            .setCancelable(false)
            .show()

        lifecycleScope.launch {
            try {
                val file = withContext(Dispatchers.IO) {
                    val dest = File(cacheDir, "update.apk")
                    if (dest.exists()) dest.delete()
                    val connection = URL(url).openConnection() as HttpURLConnection
                    connection.instanceFollowRedirects = true
                    connection.setRequestProperty("User-Agent", "NDS-Emulator-Android")
                    connection.connectTimeout = 15000
                    connection.readTimeout = 30000
                    connection.connect()
                    val total = connection.contentLengthLong
                    var lastPct = -1
                    dest.outputStream().use { out ->
                        connection.inputStream.use { input ->
                            val buffer = ByteArray(16384)
                            var downloaded = 0L
                            while (true) {
                                val read = input.read(buffer)
                                if (read == -1) break
                                out.write(buffer, 0, read)
                                downloaded += read
                                if (total > 0) {
                                    val pct = (downloaded * 100 / total).toInt()
                                    if (pct != lastPct && pct % 2 == 0) {
                                        lastPct = pct
                                        withContext(Dispatchers.Main) {
                                            progressBar.progress = pct
                                            label.text = "Baixando atualização... $pct%"
                                        }
                                    }
                                }
                            }
                        }
                    }
                    connection.disconnect()
                    dest
                }
                withContext(Dispatchers.Main) {
                    dialog.dismiss()
                    installApk(file)
                }
            } catch (e: Exception) {
                e.printStackTrace()
                withContext(Dispatchers.Main) {
                    dialog.dismiss()
                    AlertDialog.Builder(this@MainActivity)
                        .setTitle("Erro ao baixar")
                        .setMessage("Não foi possível baixar a atualização: ${e.message}\n\nDeseja abrir a página da release no navegador?")
                        .setPositiveButton("Abrir navegador") { _, _ ->
                            startActivity(Intent(Intent.ACTION_VIEW).apply {
                                data = Uri.parse("https://github.com/$GITHUB_OWNER/$GITHUB_REPO/releases/latest")
                            })
                        }
                        .setNegativeButton("Fechar", null)
                        .show()
                }
            }
        }
    }

    /** Abre o instalador do Android para o APK baixado (via FileProvider). */
    private fun installApk(file: File) {
        if (!packageManager.canRequestPackageInstalls()) {
            AlertDialog.Builder(this)
                .setTitle("Permissão necessária")
                .setMessage("Toque em \"Permitir desta app\" na próxima tela e depois volte para atualizar novamente.")
                .setPositiveButton("Abrir configurações") { _, _ ->
                    try {
                        startActivity(
                            Intent(
                                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                                Uri.parse("package:$packageName")
                            )
                        )
                    } catch (e: Exception) {
                        e.printStackTrace()
                        Toast.makeText(this, "Abra as configurações e permita instalar apps", Toast.LENGTH_LONG).show()
                    }
                }
                .setNegativeButton("Cancelar", null)
                .show()
            return
        }
        try {
            val uri = FileProvider.getUriForFile(this, "$packageName.fileprovider", file)
            val intent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, "application/vnd.android.package-archive")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            startActivity(intent)
        } catch (e: Exception) {
            e.printStackTrace()
            Toast.makeText(this, "Erro ao abrir o instalador: ${e.message}", Toast.LENGTH_LONG).show()
        }
    }

    private fun openFilePicker() {
        // SAF (ACTION_GET_CONTENT) NÃO precisa de permissão de armazenamento.
        // (O gate antigo com READ_EXTERNAL_STORAGE quebrava o seletor no
        // Android 13+, onde essa permissão não existe mais — sempre negada.)
        val intent = Intent(Intent.ACTION_GET_CONTENT).apply {
            type = "*/*"
            addCategory(Intent.CATEGORY_OPENABLE)
        }
        startActivityForResult(Intent.createChooser(intent, "Selecionar ROM"), REQUEST_FILE_PICKER)
    }

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)

        if (requestCode == REQUEST_FILE_PICKER) {
            val resultOk = resultCode == Activity.RESULT_OK
            val uri = data?.data

            if (resultOk && uri != null) {
                filePathCallback?.onReceiveValue(arrayOf(uri))
            } else {
                filePathCallback?.onReceiveValue(null)
            }
            filePathCallback = null
            return
        }

        if (requestCode == REQUEST_CREATE_SAVE) {
            val cb = pendingSaveExportCallback
            val b64 = pendingExportB64
            pendingSaveExportCallback = null
            pendingExportB64 = null
            val uri = data?.data
            if (resultCode == Activity.RESULT_OK && uri != null && b64 != null) {
                try {
                    val bytes = android.util.Base64.decode(b64, android.util.Base64.DEFAULT)
                    contentResolver.openOutputStream(uri)?.use { it.write(bytes) }
                        ?: throw IOException("Não foi possível abrir o arquivo de saída")
                    notifyJs(cb, JSONObject().put("ok", true))
                } catch (e: Exception) {
                    e.printStackTrace()
                    notifyJs(cb, JSONObject().put("ok", false).put("error", e.message ?: "falha ao escrever"))
                }
            } else {
                notifyJs(cb, JSONObject().put("ok", false).put("error", "cancelado"))
            }
            return
        }

        if (requestCode == REQUEST_OPEN_SAVE) {
            val cb = pendingSaveImportCallback
            pendingSaveImportCallback = null
            val uri = data?.data
            if (resultCode == Activity.RESULT_OK && uri != null) {
                try {
                    val bytes = contentResolver.openInputStream(uri)?.use { it.readBytes() }
                        ?: throw IOException("Não foi possível abrir o arquivo")
                    val b64 = android.util.Base64.encodeToString(bytes, android.util.Base64.NO_WRAP)
                    notifyJs(
                        cb,
                        JSONObject().put("ok", true).put("b64", b64).put("name", uri.lastPathSegment ?: "save")
                    )
                } catch (e: Exception) {
                    e.printStackTrace()
                    notifyJs(cb, JSONObject().put("ok", false).put("error", e.message ?: "falha ao ler"))
                }
            } else {
                notifyJs(cb, JSONObject().put("ok", false).put("error", "cancelado"))
            }
            return
        }

        if (requestCode == REQUEST_OPEN_DOCUMENT_TREE) {
            if (resultCode == Activity.RESULT_OK) {
                data?.data?.let { onFolderPicked(it) }
            } else {
                pendingFolderCallback = null
            }
        }
    }

    // ===== "Meus Jogos": pasta de ROMs via SAF =====

    private fun restoreRomFolder() {
        try {
            val uriStr = getSharedPreferences("romfolder", MODE_PRIVATE)
                .getString("tree_uri", null) ?: return
            val uri = Uri.parse(uriStr)
            val granted = contentResolver.persistedUriPermissions.any {
                it.uri == uri && it.isReadPermission
            }
            if (!granted) return
            synchronized(this) {
                romFolderUri = uri
                romList = listRomsInFolder(uri)
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    private fun onFolderPicked(uri: Uri) {
        try {
            contentResolver.takePersistableUriPermission(
                uri, Intent.FLAG_GRANT_READ_URI_PERMISSION
            )
        } catch (e: Exception) {
            e.printStackTrace()
        }
        val list = listRomsInFolder(uri)
        synchronized(this) {
            romFolderUri = uri
            romList = list
        }
        getSharedPreferences("romfolder", MODE_PRIVATE).edit()
            .putString("tree_uri", uri.toString()).apply()

        // Avisa o JS: window.MyGames.onPicked(json)
        val cb = pendingFolderCallback
        pendingFolderCallback = null
        if (cb != null) {
            val json = romsToJson(list)
            webView.post {
                webView.evaluateJavascript("$cb($json)", null)
            }
        }
    }

    private fun listRomsInFolder(treeUri: Uri): List<RomEntry> {
        val roms = ArrayList<Pair<String, Uri>>()
        // Capa = arquivo de imagem com o MESMO nome base da ROM (ex:
        // "Super Mario World.smc" + "Super Mario World.png" na mesma pasta)
        val covers = HashMap<String, Uri>()
        val coverExts = setOf("png", "jpg", "jpeg", "webp", "bmp")
        try {
            val seg = treeUri.lastPathSegment ?: return emptyList()
            val childrenUri = DocumentsContract.buildChildDocumentsUri(treeUri.authority, seg)
            contentResolver.query(
                childrenUri,
                arrayOf(
                    DocumentsContract.Document.COLUMN_DISPLAY_NAME,
                    DocumentsContract.Document.COLUMN_DOCUMENT_ID
                ),
                null, null, null
            )?.use { c ->
                val nameIdx = c.getColumnIndexOrThrow(DocumentsContract.Document.COLUMN_DISPLAY_NAME)
                val idIdx = c.getColumnIndexOrThrow(DocumentsContract.Document.COLUMN_DOCUMENT_ID)
                while (c.moveToNext()) {
                    val name = c.getString(nameIdx) ?: continue
                    val ext = name.substringAfterLast('.', "").lowercase()
                    val docId = c.getString(idIdx) ?: continue
                    val docUri = DocumentsContract.buildDocumentUri(treeUri.authority, docId)
                    if (ext in ROM_EXTENSIONS) {
                        roms.add(Pair(name, docUri))
                    } else if (ext in coverExts) {
                        val base = name.substringBeforeLast('.', name).lowercase()
                        if (!covers.containsKey(base)) covers[base] = docUri
                    }
                }
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
        return roms.sortedBy { it.first.lowercase() }.map { (name, uri) ->
            val base = name.substringBeforeLast('.', name).lowercase()
            RomEntry(name, uri, covers[base])
        }
    }

    private fun romsToJson(list: List<RomEntry>): String {
        val arr = JSONArray()
        list.forEachIndexed { i, e ->
            arr.put(JSONObject().put("i", i).put("name", e.name).put("cover", e.coverUri != null))
        }
        return arr.toString()
    }

    /** Chama window[callback](json) na thread da UI do WebView. */
    private fun notifyJs(callback: String?, json: JSONObject) {
        if (callback.isNullOrEmpty()) return
        webView.post {
            try {
                webView.evaluateJavascript("$callback($json)", null)
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }

    /**
     * Bridge JS↔Kotlin (window.Android) para a pasta "Meus Jogos".
     * Métodos rodam em thread de binding — estado protegido por synchronized.
     */
    inner class AndroidBridge {
        @JavascriptInterface
        fun pickFolder(callback: String) {
            pendingFolderCallback = callback
            runOnUiThread {
                val intent = Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    putExtra(Intent.EXTRA_LOCAL_ONLY, true)
                }
                try {
                    startActivityForResult(
                        Intent.createChooser(intent, "Escolher pasta de ROMs"),
                        REQUEST_OPEN_DOCUMENT_TREE
                    )
                } catch (e: Exception) {
                    e.printStackTrace()
                    pendingFolderCallback = null
                }
            }
        }

        @JavascriptInterface
        fun hasFolder(): Boolean = synchronized(this@MainActivity) { romFolderUri != null }

        @JavascriptInterface
        fun romsJson(): String = synchronized(this@MainActivity) { romsToJson(romList) }

        @JavascriptInterface
        fun selectRom(index: Int) {
            synchronized(this@MainActivity) {
                pendingRomUri = if (index in romList.indices) romList[index].uri else null
            }
        }

        /** Copia texto pro clipboard (ex: diagnóstico, pra mandar em bugs). */
        @JavascriptInterface
        fun copyText(text: String) {
            runOnUiThread {
                val cm = getSystemService(CLIPBOARD_SERVICE) as android.content.ClipboardManager
                cm.setPrimaryClip(android.content.ClipData.newPlainText("ndsemu", text))
                Toast.makeText(this@MainActivity, "Copiado ✓", Toast.LENGTH_SHORT).show()
            }
        }

        /** Exporta o save da bateria (base64) pro documento escolhido (SAF). */
        @JavascriptInterface
        fun exportSaveB64(b64: String, defaultName: String, callback: String) {
            pendingSaveExportCallback = callback
            pendingExportB64 = b64
            runOnUiThread {
                val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = "application/octet-stream"
                    putExtra(Intent.EXTRA_TITLE, defaultName)
                }
                try {
                    startActivityForResult(Intent.createChooser(intent, "Salvar backup do save"), REQUEST_CREATE_SAVE)
                } catch (e: Exception) {
                    e.printStackTrace()
                    notifyJs(pendingSaveExportCallback, JSONObject().put("ok", false).put("error", e.message))
                    pendingSaveExportCallback = null
                    pendingExportB64 = null
                }
            }
        }

        /** Abre o seletor de documento p/ importar um save; os bytes voltam em base64. */
        @JavascriptInterface
        fun importSave(callback: String) {
            pendingSaveImportCallback = callback
            runOnUiThread {
                val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = "*/*"
                }
                try {
                    startActivityForResult(Intent.createChooser(intent, "Importar save"), REQUEST_OPEN_SAVE)
                } catch (e: Exception) {
                    e.printStackTrace()
                    notifyJs(pendingSaveImportCallback, JSONObject().put("ok", false).put("error", e.message))
                    pendingSaveImportCallback = null
                }
            }
        }

        /** Versões reais do Android e do WebView (o UA enviado ao JS é mascarado). */
        @JavascriptInterface
        fun webViewInfo(): String {
            val androidVer = Build.VERSION.RELEASE ?: "?"
            val wvVer = try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    WebView.getCurrentWebViewPackage()?.versionName ?: "?"
                } else "?"
            } catch (e: Exception) {
                "?"
            }
            return "Android $androidVer / WebView $wvVer"
        }
    }

    // Captura eventos de gamepad Bluetooth e teclado físico
    override fun onKeyDown(keyCode: Int, event: KeyEvent): Boolean {
        val jsKey = mapGamepadKey(keyCode)
        if (jsKey != null) {
            // Envia o pressionamento de tecla para o JavaScript do emulador
            webView.post {
                webView.evaluateJavascript(
                    "window.dispatchEvent(new KeyboardEvent('keydown', {key: '${jsKey}', bubbles: true}));",
                    null
                )
            }
            return true
        }
        return super.onKeyDown(keyCode, event)
    }

    override fun onKeyUp(keyCode: Int, event: KeyEvent): Boolean {
        val jsKey = mapGamepadKey(keyCode)
        if (jsKey != null) {
            webView.post {
                webView.evaluateJavascript(
                    "window.dispatchEvent(new KeyboardEvent('keyup', {key: '${jsKey}', bubbles: true}));",
                    null
                )
            }
            return true
        }
        return super.onKeyUp(keyCode, event)
    }

    // Mapeia keycodes de gamepad para identificadores brutos (o JS faz o mapeamento final)
    private fun mapGamepadKey(keyCode: Int): String? {
        return when (keyCode) {
            KeyEvent.KEYCODE_DPAD_UP -> "GAMEPAD_DPAD_UP"
            KeyEvent.KEYCODE_DPAD_DOWN -> "GAMEPAD_DPAD_DOWN"
            KeyEvent.KEYCODE_DPAD_LEFT -> "GAMEPAD_DPAD_LEFT"
            KeyEvent.KEYCODE_DPAD_RIGHT -> "GAMEPAD_DPAD_RIGHT"
            KeyEvent.KEYCODE_DPAD_CENTER -> "GAMEPAD_DPAD_CENTER"
            KeyEvent.KEYCODE_BUTTON_A -> "GAMEPAD_A"
            KeyEvent.KEYCODE_BUTTON_B -> "GAMEPAD_B"
            KeyEvent.KEYCODE_BUTTON_X -> "GAMEPAD_X"
            KeyEvent.KEYCODE_BUTTON_Y -> "GAMEPAD_Y"
            KeyEvent.KEYCODE_BUTTON_L1,
            KeyEvent.KEYCODE_BUTTON_L2 -> "GAMEPAD_L"
            KeyEvent.KEYCODE_BUTTON_R1,
            KeyEvent.KEYCODE_BUTTON_R2 -> "GAMEPAD_R"
            KeyEvent.KEYCODE_BUTTON_START -> "GAMEPAD_START"
            KeyEvent.KEYCODE_BUTTON_SELECT -> "GAMEPAD_SELECT"
            KeyEvent.KEYCODE_ENTER -> "GAMEPAD_START"
            KeyEvent.KEYCODE_SPACE -> "GAMEPAD_A"
            else -> null
        }
    }

    override fun onBackPressed() {
        if (webView.canGoBack()) {
            webView.goBack()
        } else {
            super.onBackPressed()
        }
    }

    /**
     * Sobe o servidor de assets em 127.0.0.1 (porta aleatória) e aponta o
     * WebView para ele. Retorna false se não conseguiu subir (fallback file://).
     */
    private fun startAssetServer(): Boolean {
        // Porta fixa mantém o origin estável (IndexedDB/OPFS dos saves).
        // Se estiver ocupada, tenta as alternatives.
        for (port in AssetServer.FALLBACK_PORTS) {
            try {
                val server = AssetServer(assets, port = port)
                server.start(NanoHTTPD.SOCKET_READ_TIMEOUT, false)
                assetServer = server
                webView.loadUrl("http://127.0.0.1:$port/index.html")
                return true
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
        return false
    }

    override fun onDestroy() {
        try {
            assetServer?.stop()
        } catch (e: Exception) {
            e.printStackTrace()
        }
        assetServer = null
        webView.destroy()
        super.onDestroy()
    }
}
