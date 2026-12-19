package com.example.ndsemu

import android.content.res.AssetManager
import fi.iki.elonen.NanoHTTPD
import java.io.ByteArrayInputStream

/**
 * Servidor HTTP local (127.0.0.1) que serve os assets do app com os headers
 * Cross-Origin-Opener-Policy / Cross-Origin-Embedder-Policy.
 *
 * Isso dá ao WebView um "cross-origin isolated" context, necessário para:
 *  - SharedArrayBuffer (pthreads do melonDS-WASM)
 *  - AudioWorklet, OPFS e IndexedDB com origin real (saves do mGBA)
 *
 * Com file:// nenhum desses funciona, por isso o app carrega via
 * http://127.0.0.1:<porta>/ em vez de file:///android_asset/.
 */
class AssetServer(
    private val assets: AssetManager,
    private val root: String = "www",
    port: Int = DEFAULT_PORT
) : NanoHTTPD("127.0.0.1", port) {

    companion object {
        /**
         * Porta FIXA: o origin do WebView (http://127.0.0.1:porta) é a chave
         * do IndexedDB/OPFS. Porta aleatória = origin diferente a cada launch
         * = saves perdidos entre sessões.
         */
        const val DEFAULT_PORT = 8765
        val FALLBACK_PORTS = intArrayOf(8765, 8766, 8767, 8768, 8769)
    }

    override fun serve(session: IHTTPSession): Response {
        val path = session.uri.substringBefore('?').substringBefore('#')
        return try {
            val clean = if (path == "/" || path.isEmpty()) "index.html" else path.trimStart('/')
            val assetPath = if (root.isEmpty()) clean else "$root/$clean"
            val bytes = assets.open(assetPath).use { it.readBytes() }
            val response = newChunkedResponse(
                Response.Status.OK,
                guessMime(clean),
                ByteArrayInputStream(bytes)
            )
            addIsolationHeaders(response)
            response
        } catch (e: Exception) {
            val response = newFixedLengthResponse(
                Response.Status.NOT_FOUND,
                "text/plain",
                "404: ${session.uri}"
            )
            addIsolationHeaders(response)
            response
        }
    }

    private fun addIsolationHeaders(response: Response) {
        response.addHeader("Cross-Origin-Opener-Policy", "same-origin")
        response.addHeader("Cross-Origin-Embedder-Policy", "require-corp")
        response.addHeader("Cross-Origin-Resource-Policy", "same-origin")
        response.addHeader("Cache-Control", "no-store")
    }

    private fun guessMime(path: String): String = when {
        path.endsWith(".html") -> "text/html; charset=utf-8"
        path.endsWith(".js") || path.endsWith(".mjs") -> "text/javascript"
        path.endsWith(".wasm") -> "application/wasm"
        path.endsWith(".css") -> "text/css"
        path.endsWith(".json") -> "application/json"
        path.endsWith(".svg") -> "image/svg+xml"
        path.endsWith(".png") -> "image/png"
        path.endsWith(".jpg") || path.endsWith(".jpeg") -> "image/jpeg"
        path.endsWith(".ico") -> "image/x-icon"
        else -> "application/octet-stream"
    }
}