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

private object BitmapMemoryCache {
    private val cache = object : LruCache<String, Bitmap>(32 * 1024 * 1024) {
        override fun sizeOf(key: String, value: Bitmap): Int = value.byteCount
    }

    fun get(key: String): Bitmap? = cache.get(key)
    fun put(key: String, bmp: Bitmap) {
        if (bmp.byteCount < 8 * 1024 * 1024) cache.put(key, bmp)
    }
}

suspend fun decodeImageFromDataUrlOrHttp(src: String): Bitmap? = withContext(Dispatchers.IO) {
    val clean = src.trim().replace("\\/", "/")
    if (clean.isBlank()) return@withContext null
    val key = clean.hashCode().toString() + "_" + clean.length
    BitmapMemoryCache.get(key)?.let { return@withContext it }

    val bmp = runCatching {
        if (clean.startsWith("data:", ignoreCase = true) && clean.contains("base64,", ignoreCase = true)) {
            val idx = clean.indexOf("base64,", ignoreCase = true)
            val b64 = clean.substring(idx + 7)
                .replace("\n", "")
                .replace("\r", "")
                .replace(" ", "")
                .trim()
            val bytes = Base64.decode(b64, Base64.DEFAULT)
            BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
        } else if (clean.startsWith("http://", ignoreCase = true) || clean.startsWith("https://", ignoreCase = true)) {
            val conn = (URL(clean).openConnection() as HttpURLConnection).apply {
                connectTimeout = 10000
                readTimeout = 15000
                instanceFollowRedirects = true
                setRequestProperty("User-Agent", "Mozilla/5.0 TarahSoal-Android")
                doInput = true
            }
            conn.connect()
            val code = conn.responseCode
            if (code in 200..299) {
                conn.inputStream.use { stream ->
                    val bytes = stream.readBytes()
                    BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
                }
            } else null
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
