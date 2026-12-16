package com.example.ndsemu

import android.Manifest
import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.AsyncTask
import android.os.Bundle
import android.view.KeyEvent
import android.view.View
import android.view.WindowManager
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import java.net.HttpURLConnection
import java.net.URL

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private var filePathCallback: ValueCallback<Array<Uri>>? = null

    private val REQUEST_FILE_PICKER = 1001
    private val REQUEST_STORAGE_PERMISSION = 1002

    // Configuração do repositório para update checker
    private val GITHUB_OWNER = "angelsivafenix-ai"
    private val GITHUB_REPO = "nd-emulator"
    private val CURRENT_VERSION_CODE = 1
    private val CURRENT_VERSION_NAME = "1.0.0"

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
        }

        // Carrega o emulador a partir dos assets do app
        webView.loadUrl("file:///android_asset/www/index.html")

        requestStoragePermission()

        // Verifica atualizações após 2 segundos
        checkForUpdates()
    }

    /**
     * Verifica se há uma nova versão disponível no GitHub
     */
    private fun checkForUpdates() {
        UpdateCheckTask().execute(
            "https://api.github.com/repos/$GITHUB_OWNER/$GITHUB_REPO/releases/latest"
        )
    }

    private inner class UpdateCheckTask : AsyncTask<String, Void, String>() {

        override fun doInBackground(vararg urls: String): String? {
            return try {
                val url = URL(urls[0])
                val connection = url.openConnection() as HttpURLConnection
                connection.requestMethod = "GET"
                connection.setRequestProperty("Accept", "application/vnd.github+json")
                connection.setRequestProperty("User-Agent", "NDS-Emulator-Android")
                connection.connectTimeout = 10000
                connection.readTimeout = 10000

                if (connection.responseCode == HttpURLConnection.HTTP_OK) {
                    val inputStream = connection.inputStream
                    val result = inputStream.bufferedReader().use { it.readText() }
                    inputStream.close()
                    result
                } else {
                    null
                }
            } catch (e: Exception) {
                e.printStackTrace()
                null
            }
        }

        override fun onPostExecute(result: String?) {
            super.onPostExecute(result)
            if (result == null) return

            try {
                // Faz parse simples do JSON da release
                val tagName = extractJsonValue(result, "tag_name")
                val htmlUrl = extractJsonValue(result, "html_url")
                val body = extractJsonValue(result, "body")

                if (tagName != null) {
                    // Extrai o número da versão (remove 'v' se houver)
                    val versionStr = tagName.replace("v", "").trim()
                    val remoteVersionCode = try {
                        versionStr.split(".").first().toInt()
                    } catch (e: NumberFormatException) {
                        CURRENT_VERSION_CODE
                    }

                    if (remoteVersionCode > CURRENT_VERSION_CODE) {
                        showUpdateDialog(tagName, body ?: "", htmlUrl ?: "")
                    }
                }
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }

    private fun extractJsonValue(json: String, key: String): String? {
        val pattern = "\"$key\"\\s*:\\s*\"([^\"]+)\"".toRegex()
        val match = pattern.find(json)
        return match?.groupValues?.get(1)
    }

    private fun showUpdateDialog(version: String, changelog: String, url: String) {
        AlertDialog.Builder(this)
            .setTitle("Atualização disponível")
            .setMessage("Versão $version está disponível.\n\n$changelog\n\nDeseja atualizar agora?")
            .setPositiveButton("Atualizar") { _, _ ->
                val intent = Intent(Intent.ACTION_VIEW).apply {
                    data = Uri.parse(url)
                }
                startActivity(intent)
            }
            .setNegativeButton("Depois") { _, _ -> }
            .setCancelable(false)
            .show()
    }

    private fun openFilePicker() {
        if (ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.READ_EXTERNAL_STORAGE
            ) != PackageManager.PERMISSION_GRANTED
        ) {
            requestStoragePermission()
            return
        }

        val intent = Intent(Intent.ACTION_GET_CONTENT).apply {
            type = "*/*"
            addCategory(Intent.CATEGORY_OPENABLE)
        }
        startActivityForResult(Intent.createChooser(intent, "Selecionar ROM"), REQUEST_FILE_PICKER)
    }

    private fun requestStoragePermission() {
        if (ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.READ_EXTERNAL_STORAGE
            ) != PackageManager.PERMISSION_GRANTED
        ) {
            ActivityCompat.requestPermissions(
                this,
                arrayOf(Manifest.permission.READ_EXTERNAL_STORAGE),
                REQUEST_STORAGE_PERMISSION
            )
        }
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<String>,
        grantResults: IntArray
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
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
            KeyEvent.KEYCODE_BUTTON_L1 -> "GAMEPAD_L"
            KeyEvent.KEYCODE_BUTTON_R1 -> "GAMEPAD_R"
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

    override fun onDestroy() {
        webView.destroy()
        super.onDestroy()
    }
}
