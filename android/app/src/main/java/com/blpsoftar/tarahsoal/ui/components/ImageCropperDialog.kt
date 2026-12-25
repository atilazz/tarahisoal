package com.blpsoftar.tarahsoal.ui.components

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas as AndroidCanvas
import android.graphics.Paint as AndroidPaint
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import android.graphics.Rect
import android.graphics.RectF
import android.net.Uri
import android.util.Base64
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Slider
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathFillType
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.DialogProperties
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import kotlin.math.min
import kotlin.math.roundToInt

enum class CropMode(val labelFa: String, val aspect: Float?, val isCircle: Boolean = false) {
    FREE("آزاد", null),
    SQUARE("مربع ۱:۱", 1f),
    CIRCLE("دایره شفاف", 1f, true),
    RATIO_4_3("۴:۳", 4f / 3f),
    RATIO_16_9("۱۶:۹", 16f / 9f)
}

@Composable
fun ImageCropperDialog(
    imageUri: Uri,
    onDismiss: () -> Unit,
    onCropped: (dataUrl: String, fileName: String) -> Unit
) {
    val context = LocalContext.current
    var bitmap by remember(imageUri) { mutableStateOf<Bitmap?>(null) }
    var mode by remember { mutableStateOf(CropMode.SQUARE) }
    var scale by remember { mutableFloatStateOf(1f) }
    var offsetX by remember { mutableFloatStateOf(0f) }
    var offsetY by remember { mutableFloatStateOf(0f) }
    var canvasSize by remember { mutableStateOf(IntSize.Zero) }
    var exporting by remember { mutableStateOf(false) }

    LaunchedEffect(imageUri) {
        bitmap = withContext(Dispatchers.IO) {
            runCatching {
                context.contentResolver.openInputStream(imageUri)?.use { stream ->
                    val opts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
                    BitmapFactory.decodeStream(stream, null, opts)
                    val maxDim = maxOf(opts.outWidth, opts.outHeight)
                    var sample = 1
                    while (maxDim / sample > 1600) sample *= 2
                    context.contentResolver.openInputStream(imageUri)?.use { stream2 ->
                        BitmapFactory.decodeStream(stream2, null, BitmapFactory.Options().apply { inSampleSize = sample })
                    }
                }
            }.getOrNull()
        }
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false),
        modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp),
        title = { Text("برش حرفه‌ای تصویر") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    CropMode.entries.forEach { m ->
                        FilterChip(
                            selected = mode == m,
                            onClick = { mode = m },
                            label = { Text(m.labelFa, style = MaterialTheme.typography.labelSmall) }
                        )
                    }
                }

                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(270.dp)
                        .clip(RoundedCornerShape(16.dp))
                        .background(Color(0xFF111827))
                        .onSizeChanged { canvasSize = it }
                        .pointerInput(bitmap) {
                            detectTransformGestures { _, pan, zoom, _ ->
                                scale = (scale * zoom).coerceIn(1f, 4f)
                                offsetX += pan.x
                                offsetY += pan.y
                            }
                        },
                    contentAlignment = Alignment.Center
                ) {
                    val bmp = bitmap
                    if (bmp == null) {
                        Text("در حال بارگذاری تصویر...", color = Color.White)
                    } else {
                        val imgBmp = remember(bmp) { bmp.asImageBitmap() }
                        Canvas(modifier = Modifier.fillMaxWidth().height(270.dp)) {
                            val vw = size.width
                            val vh = size.height
                            val cropW: Float
                            val cropH: Float
                            val ratio = mode.aspect
                            if (ratio == null) {
                                cropW = vw * 0.86f
                                cropH = vh * 0.80f
                            } else if (vw / vh > ratio) {
                                cropH = vh * 0.82f
                                cropW = cropH * ratio
                            } else {
                                cropW = vw * 0.82f
                                cropH = cropW / ratio
                            }
                            val left = (vw - cropW) / 2f
                            val top = (vh - cropH) / 2f

                            val baseScale = maxOf(cropW / bmp.width.toFloat(), cropH / bmp.height.toFloat())
                            val drawW = bmp.width * baseScale * scale
                            val drawH = bmp.height * baseScale * scale
                            val drawX = (vw - drawW) / 2f + offsetX
                            val drawY = (vh - drawH) / 2f + offsetY

                            drawImage(
                                image = imgBmp,
                                dstOffset = IntOffset(drawX.roundToInt(), drawY.roundToInt()),
                                dstSize = IntSize(drawW.roundToInt(), drawH.roundToInt())
                            )

                            val overlayPath = Path().apply {
                                fillType = PathFillType.EvenOdd
                                addRect(androidx.compose.ui.geometry.Rect(0f, 0f, vw, vh))
                                if (mode.isCircle) {
                                    addOval(androidx.compose.ui.geometry.Rect(left, top, left + cropW, top + cropH))
                                } else {
                                    addRect(androidx.compose.ui.geometry.Rect(left, top, left + cropW, top + cropH))
                                }
                            }
                            drawPath(overlayPath, color = Color.Black.copy(alpha = 0.56f))

                            if (mode.isCircle) {
                                drawOval(
                                    color = Color.White,
                                    topLeft = Offset(left, top),
                                    size = Size(cropW, cropH),
                                    style = Stroke(width = 2.dp.toPx())
                                )
                            } else {
                                drawRect(
                                    color = Color.White,
                                    topLeft = Offset(left, top),
                                    size = Size(cropW, cropH),
                                    style = Stroke(width = 2.dp.toPx())
                                )
                            }
                        }
                    }
                }

                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("بزرگ‌نمایی", style = MaterialTheme.typography.labelSmall)
                    Spacer(Modifier.width(8.dp))
                    Slider(
                        value = scale,
                        onValueChange = { scale = it },
                        valueRange = 1f..4f,
                        modifier = Modifier.weight(1f)
                    )
                }
            }
        },
        confirmButton = {
            Button(
                enabled = bitmap != null && !exporting && canvasSize.width > 0,
                onClick = {
                    val bmp = bitmap ?: return@Button
                    exporting = true
                    val dataUrl = cropAndEncodeToBase64(
                        bmp = bmp,
                        viewW = canvasSize.width.toFloat(),
                        viewH = canvasSize.height.toFloat(),
                        mode = mode,
                        scale = scale,
                        offsetX = offsetX,
                        offsetY = offsetY
                    )
                    exporting = false
                    val ext = if (mode.isCircle) "png" else "jpg"
                    onCropped(dataUrl, "crop_${System.currentTimeMillis() / 1000}.$ext")
                }
            ) {
                Text(if (exporting) "در حال ذخیره..." else "تایید و برش")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("انصراف") }
        }
    )
}

private fun cropAndEncodeToBase64(
    bmp: Bitmap,
    viewW: Float,
    viewH: Float,
    mode: CropMode,
    scale: Float,
    offsetX: Float,
    offsetY: Float
): String {
    val cropW: Float
    val cropH: Float
    val ratio = mode.aspect
    if (ratio == null) {
        cropW = viewW * 0.86f
        cropH = viewH * 0.80f
    } else if (viewW / viewH > ratio) {
        cropH = viewH * 0.82f
        cropW = cropH * ratio
    } else {
        cropW = viewW * 0.82f
        cropH = cropW / ratio
    }
    val left = (viewW - cropW) / 2f
    val top = (viewH - cropH) / 2f

    val baseScale = maxOf(cropW / bmp.width.toFloat(), cropH / bmp.height.toFloat())
    val totalScale = baseScale * scale
    val drawW = bmp.width * totalScale
    val drawH = bmp.height * totalScale
    val drawX = (viewW - drawW) / 2f + offsetX
    val drawY = (viewH - drawH) / 2f + offsetY

    val outMax = 900f
    val outFactor = min(outMax / cropW, outMax / cropH).coerceAtMost(2f)
    val outW = (cropW * outFactor).roundToInt().coerceAtLeast(100)
    val outH = (cropH * outFactor).roundToInt().coerceAtLeast(100)

    val outBmp = Bitmap.createBitmap(outW, outH, Bitmap.Config.ARGB_8888)
    val canvas = AndroidCanvas(outBmp)
    val paint = AndroidPaint(AndroidPaint.ANTI_ALIAS_FLAG or AndroidPaint.FILTER_BITMAP_FLAG)

    if (mode.isCircle) {
        canvas.drawOval(RectF(0f, 0f, outW.toFloat(), outH.toFloat()), paint)
        paint.xfermode = PorterDuffXfermode(PorterDuff.Mode.SRC_IN)
    } else {
        canvas.drawColor(android.graphics.Color.WHITE)
    }

    val dstLeft = (drawX - left) * outFactor
    val dstTop = (drawY - top) * outFactor
    val dstRight = dstLeft + drawW * outFactor
    val dstBottom = dstTop + drawH * outFactor
    canvas.drawBitmap(bmp, Rect(0, 0, bmp.width, bmp.height), RectF(dstLeft, dstTop, dstRight, dstBottom), paint)

    val baos = ByteArrayOutputStream()
    return if (mode.isCircle) {
        outBmp.compress(Bitmap.CompressFormat.PNG, 92, baos)
        "data:image/png;base64," + Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP)
    } else {
        outBmp.compress(Bitmap.CompressFormat.JPEG, 86, baos)
        "data:image/jpeg;base64," + Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP)
    }
}
