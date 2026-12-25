package com.blpsoftar.tarahsoal.ui.components

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.util.Base64
import android.util.LruCache
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.BrokenImage
import androidx.compose.material.icons.rounded.Image
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.net.HttpURLConnection
import java.net.URL

object ImageAuthHolder {
    @Volatile
    var token: String = ""
}

private object BitmapMemoryCache {
    private val cache = object : LruCache<String, Bitmap>(32 * 1024 * 1024) {
        override fun sizeOf(key: String, value: Bitmap): Int = value.byteCount
    }

    fun get(key: String): Bitmap? = cache.get(key)
    fun put(key: String, bmp: Bitmap) {
        if (bmp.byteCount < 8 * 1024 * 1024) cache.put(key, bmp)
    }
}

suspend fun decodeImageFromDataUrlOrHttp(src: String, authToken: String = ImageAuthHolder.token): Bitmap? = withContext(Dispatchers.IO) {
    val clean = src.trim().replace("\\/", "/")
    if (clean.isBlank()) return@withContext null
    val key = clean.hashCode().toString() + "_" + clean.length
    BitmapMemoryCache.get(key)?.let { return@withContext it }

    val bmp = runCatching {
        if (clean.startsWith("data:", ignoreCase = true) && clean.contains("base64,", ignoreCase = true)) {
            if (clean.startsWith("data:image/svg", ignoreCase = true)) return@withContext null
            val idx = clean.indexOf("base64,", ignoreCase = true)
            val b64 = clean.substring(idx + 7)
                .replace("\n", "")
                .replace("\r", "")
                .replace(" ", "")
                .trim()
            val bytes = Base64.decode(b64, Base64.DEFAULT)
            BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
        } else if (clean.startsWith("http://", ignoreCase = true) || clean.startsWith("https://", ignoreCase = true)) {
            val candidates = mutableListOf(clean)
            // If thumbnail endpoint fails (e.g., GD disabled on PHP host), fall back to full file & API route
            if (clean.contains("thumb=1")) {
                candidates.add(clean.replace("&thumb=1", "").replace("?thumb=1&", "?").replace("?thumb=1", ""))
            }
            val idMatch = Regex("[?&]id=(\\d+)").find(clean) ?: Regex("/media/(\\d+)/file").find(clean)
            if (idMatch != null) {
                val mid = idMatch.groupValues[1]
                val origin = clean.substringBefore("/media.php").substringBefore("/api.php").substringBefore("/api/").trimEnd('/')
                if (origin.startsWith("http")) {
                    candidates.add("$origin/api.php?route=/v1/media/$mid/file")
                    candidates.add("$origin/media.php?id=$mid")
                }
            }
            var decoded: Bitmap? = null
            for (cand in candidates.distinct()) {
                val urlWithTok = if (
                    authToken.isNotBlank() &&
                    (cand.contains("media.php") || cand.contains("/media/") || cand.contains("route=/v1/media/")) &&
                    !cand.contains("token=")
                ) {
                    val sep = if (cand.contains("?")) "&" else "?"
                    "$cand${sep}token=${java.net.URLEncoder.encode(authToken, "UTF-8")}"
                } else cand

                val attempt = runCatching {
                    val conn = (URL(urlWithTok).openConnection() as HttpURLConnection).apply {
                        connectTimeout = 10000
                        readTimeout = 15000
                        instanceFollowRedirects = true
                        setRequestProperty("User-Agent", "Mozilla/5.0 TarahSoal-Android")
                        if (authToken.isNotBlank()) {
                            setRequestProperty("Authorization", "Bearer $authToken")
                        }
                        doInput = true
                    }
                    conn.connect()
                    val code = conn.responseCode
                    val cType = conn.contentType.orEmpty().lowercase()
                    if (code in 200..299 && !cType.contains("text/html") && !cType.contains("application/json")) {
                        conn.inputStream.use { stream ->
                            val bytes = stream.readBytes()
                            val opts = BitmapFactory.Options().apply { inPreferredConfig = Bitmap.Config.ARGB_8888 }
                            BitmapFactory.decodeByteArray(bytes, 0, bytes.size, opts)
                        }
                    } else null
                }.getOrNull()
                if (attempt != null) {
                    decoded = attempt
                    break
                }
            }
            decoded
        } else null
    }.getOrNull()

    if (bmp != null) BitmapMemoryCache.put(key, bmp)
    bmp
}

@Composable
fun NetworkImageBox(
    src: String,
    contentDescription: String? = null,
    modifier: Modifier = Modifier,
    contentScale: ContentScale = ContentScale.Fit,
    placeholderColor: Color = MaterialTheme.colorScheme.surfaceVariant
) {
    var bmp by remember(src) { mutableStateOf<Bitmap?>(null) }
    var failed by remember(src) { mutableStateOf(false) }

    LaunchedEffect(src) {
        failed = false
        val loaded = decodeImageFromDataUrlOrHttp(src)
        bmp = loaded
        if (loaded == null && src.isNotBlank()) failed = true
    }

    val current = bmp
    if (current != null) {
        Image(
            bitmap = current.asImageBitmap(),
            contentDescription = contentDescription,
            contentScale = contentScale,
            modifier = modifier
        )
    } else {
        Box(
            modifier = modifier.background(placeholderColor),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = if (failed) Icons.Rounded.BrokenImage else Icons.Rounded.Image,
                contentDescription = null,
                tint = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.5f),
                modifier = Modifier.size(22.dp)
            )
        }
    }
}
