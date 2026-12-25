package com.blpsoftar.tarahsoal.ui.components

import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.blpsoftar.tarahsoal.ui.theme.EduColors
import com.blpsoftar.tarahsoal.ui.theme.LocalAppPalette
import kotlinx.coroutines.delay
import kotlin.math.PI
import kotlin.math.roundToInt
import kotlin.math.sin

/**
 * Shared lively spring motion curves used across the Android shell.
 */
object MotionTokens {
    val BouncySpring = spring<Float>(
        dampingRatio = Spring.DampingRatioMediumBouncy,
        stiffness = Spring.StiffnessMediumLow
    )
    val CrispSpring = spring<Float>(
        dampingRatio = 0.72f,
        stiffness = Spring.StiffnessMedium
    )
    val SoftSettle = spring<Float>(
        dampingRatio = 0.85f,
        stiffness = Spring.StiffnessLow
    )
}

/**
 * Staggered entrance animation: fades, gently lifts, and softly scales into place.
 */
@Composable
fun AnimatedEntrance(
    delayMillis: Int = 0,
    offsetY: Dp = 18.dp,
    modifier: Modifier = Modifier,
    content: @Composable () -> Unit
) {
    var visible by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) {
        if (delayMillis > 0) delay(delayMillis.toLong())
        visible = true
    }

    val progress by animateFloatAsState(
        targetValue = if (visible) 1f else 0f,
        animationSpec = spring(
            dampingRatio = 0.76f,
            stiffness = Spring.StiffnessMediumLow
        ),
        label = "entrance_progress"
    )
    val alpha by animateFloatAsState(
        targetValue = if (visible) 1f else 0f,
        animationSpec = tween(durationMillis = 320, easing = FastOutSlowInEasing),
        label = "entrance_alpha"
    )

    Box(
        modifier = modifier.graphicsLayer {
            this.alpha = alpha
            val pxOffset = offsetY.toPx() * (1f - progress)
            translationY = pxOffset
            val s = 0.94f + (0.06f * progress)
            scaleX = s
            scaleY = s
        }
    ) {
        content()
    }
}

/**
 * Tactile spring scale press modifier for interactive cards & buttons.
 */
fun Modifier.bounceClick(
    pressedScale: Float = 0.95f,
    onClick: () -> Unit
): Modifier = composed {
    val interactionSource = remember { MutableInteractionSource() }
    val pressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed) pressedScale else 1f,
        animationSpec = MotionTokens.BouncySpring,
        label = "bounce_scale"
    )
    this
        .graphicsLayer {
            scaleX = scale
            scaleY = scale
        }
        .clickable(
            interactionSource = interactionSource,
            indication = null,
            onClick = onClick
        )
}

/**
 * Living pulsing status dot (used for active server / live editor indicator).
 */
@Composable
fun PulsingStatusDot(
    color: Color = EduColors.MintAccent,
    size: Dp = 9.dp,
    modifier: Modifier = Modifier
) {
    val transition = rememberInfiniteTransition(label = "pulse_dot")
    val ringScale by transition.animateFloat(
        initialValue = 0.9f,
        targetValue = 2.0f,
        animationSpec = infiniteRepeatable(
            animation = tween(1400, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "pulse_ring_scale"
    )
    val ringAlpha by transition.animateFloat(
        initialValue = 0.55f,
        targetValue = 0f,
        animationSpec = infiniteRepeatable(
            animation = tween(1400, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "pulse_ring_alpha"
    )

    Box(modifier = modifier.size(size * 2), contentAlignment = Alignment.Center) {
        Box(
            modifier = Modifier
                .size(size)
                .scale(ringScale)
                .alpha(ringAlpha)
                .clip(CircleShape)
                .background(color)
        )
        Box(
            modifier = Modifier
                .size(size)
                .clip(CircleShape)
                .background(color)
        )
    }
}

/**
 * Theme-aware gently drifting gradient surface with floating glow orbs.
 */
@Composable
fun AnimatedGradientSurface(
    modifier: Modifier = Modifier,
    shape: RoundedCornerShape = RoundedCornerShape(26.dp),
    content: @Composable BoxScope.() -> Unit
) {
    val palette = LocalAppPalette.current
    val transition = rememberInfiniteTransition(label = "grad_drift")
    val drift by transition.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(5500, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "drift"
    )
    val orbY by transition.animateFloat(
        initialValue = -6f,
        targetValue = 8f,
        animationSpec = infiniteRepeatable(
            animation = tween(3600, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "orbY"
    )

    Box(
        modifier = modifier
            .clip(shape)
            .background(
                Brush.linearGradient(
                    colors = palette.gradientColors,
                    start = Offset(0f, drift * 220f),
                    end = Offset(780f, 380f - drift * 180f)
                )
            )
    ) {
        Box(
            modifier = Modifier
                .size(120.dp)
                .align(Alignment.TopEnd)
                .offset { IntOffset(24, (-18 + orbY).roundToInt()) }
                .clip(CircleShape)
                .background(palette.orbPrimary)
        )
        Box(
            modifier = Modifier
                .size(84.dp)
                .align(Alignment.BottomStart)
                .offset { IntOffset(-16, (18 - orbY).roundToInt()) }
                .clip(CircleShape)
                .background(palette.orbSecondary)
        )
        content()
    }
}

/**
 * Glowing progress bar gliding smoothly at the top of the screen while loading.
 */
@Composable
fun AnimatedWebProgressBar(
    progress: Int,
    modifier: Modifier = Modifier
) {
    val palette = LocalAppPalette.current
    val animatedWidth by animateFloatAsState(
        targetValue = (progress.coerceIn(5, 100) / 100f),
        animationSpec = tween(durationMillis = 220, easing = FastOutSlowInEasing),
        label = "web_progress"
    )
    val shimmerTransition = rememberInfiniteTransition(label = "prog_shimmer")
    val shimmerOffset by shimmerTransition.animateFloat(
        initialValue = 0f,
        targetValue = 1000f,
        animationSpec = infiniteRepeatable(
            animation = tween(1200, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "prog_offset"
    )

    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(3.5.dp)
            .background(MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.35f))
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth(animatedWidth)
                .height(3.5.dp)
                .background(
                    Brush.linearGradient(
                        colors = listOf(
                            palette.primary,
                            palette.accent,
                            palette.highlight,
                            palette.primary
                        ),
                        start = Offset(shimmerOffset - 300f, 0f),
                        end = Offset(shimmerOffset + 300f, 0f)
                    )
                )
        )
    }
}

/**
 * Isometric 3D Building Cube loader inspired by orbui.dev/components/building-cube.
 * Cubes assemble and breathe in a smooth diagonal wave using the active theme palette.
 */
@Composable
fun BuildingCubeLoader(
    label: String? = null,
    modifier: Modifier = Modifier,
    cubeSize: Dp = 76.dp,
    textColor: Color = MaterialTheme.colorScheme.onSurfaceVariant,
    onDarkBackdrop: Boolean = false
) {
    val palette = LocalAppPalette.current
    val transition = rememberInfiniteTransition(label = "building_cube_loader")
    val phase by transition.animateFloat(
        initialValue = 0f,
        targetValue = (2f * PI).toFloat(),
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1900, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "cube_phase"
    )

    val topColor = if (onDarkBackdrop) palette.highlight else palette.cubeTop
    val leftColor = if (onDarkBackdrop) palette.primary else palette.cubeLeft
    val rightColor = if (onDarkBackdrop) palette.secondary else palette.cubeRight
    val edgeColor = if (onDarkBackdrop) Color.White.copy(alpha = 0.35f) else Color.White.copy(alpha = 0.45f)

    Column(
        modifier = modifier,
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Canvas(modifier = Modifier.size(cubeSize)) {
            val w = size.width
            val h = size.height
            val cx = w * 0.5f
            val baseCy = h * 0.60f

            // Isometric tile half-widths for a 3x3 base grid of mini cubes
            val tileW = w * 0.132f
            val tileH = tileW * 0.58f
            val maxCubeH = w * 0.24f

            // Back-to-front painter's order (gx + gy ascending)
            for (gx in 0..2) {
                for (gy in 0..2) {
                    val diag = (gx + gy) / 4f
                    val wave = sin(phase - diag * 2.15f * PI.toFloat() * 0.65f)
                    val normalized = ((wave + 1f) * 0.5f)
                    // Dramatic stepped rise & settle like Building Cube blocks snapping into place
                    val lift = (normalized * normalized) * (w * 0.11f)
                    val blockH = (0.34f + 0.66f * normalized) * maxCubeH

                    val isoX = cx + (gx - gy) * tileW
                    val isoY = baseCy + (gx + gy - 2) * tileH - lift

                    val topCenter = Offset(isoX, isoY - blockH)
                    val topRight = Offset(isoX + tileW, isoY - blockH + tileH)
                    val topBottom = Offset(isoX, isoY - blockH + tileH * 2f)
                    val topLeft = Offset(isoX - tileW, isoY - blockH + tileH)

                    val botRight = Offset(isoX + tileW, isoY + tileH)
                    val botBottom = Offset(isoX, isoY + tileH * 2f)
                    val botLeft = Offset(isoX - tileW, isoY + tileH)

                    val shadeAlpha = 0.78f + 0.22f * normalized

                    // Left face
                    val leftPath = Path().apply {
                        moveTo(topLeft.x, topLeft.y)
                        lineTo(topBottom.x, topBottom.y)
                        lineTo(botBottom.x, botBottom.y)
                        lineTo(botLeft.x, botLeft.y)
                        close()
                    }
                    drawPath(leftPath, color = leftColor.copy(alpha = shadeAlpha))

                    // Right face
                    val rightPath = Path().apply {
                        moveTo(topBottom.x, topBottom.y)
                        lineTo(topRight.x, topRight.y)
                        lineTo(botRight.x, botRight.y)
                        lineTo(botBottom.x, botBottom.y)
                        close()
                    }
                    drawPath(rightPath, color = rightColor.copy(alpha = shadeAlpha))

                    // Top face (brightest)
                    val topPath = Path().apply {
                        moveTo(topCenter.x, topCenter.y)
                        lineTo(topRight.x, topRight.y)
                        lineTo(topBottom.x, topBottom.y)
                        lineTo(topLeft.x, topLeft.y)
                        close()
                    }
                    drawPath(topPath, color = topColor.copy(alpha = (0.85f + 0.15f * normalized)))

                    // Subtle crisp seam highlight along top edges
                    drawLine(edgeColor, topCenter, topRight, strokeWidth = 1.1f)
                    drawLine(edgeColor, topCenter, topLeft, strokeWidth = 1.1f)
                }
            }
        }

        if (!label.isNullOrBlank()) {
            Spacer(Modifier.height(if (cubeSize < 48.dp) 4.dp else 10.dp))
            Text(
                text = label,
                style = if (cubeSize < 48.dp) MaterialTheme.typography.labelSmall else MaterialTheme.typography.bodyMedium,
                fontWeight = FontWeight.Medium,
                color = textColor,
                textAlign = TextAlign.Center,
                lineHeight = if (cubeSize < 48.dp) 15.sp else 20.sp
            )
        }
    }
}

/**
 * Compact footer shown while lazy-loading the next batch in infinite lists/grids.
 */
@Composable
fun LazyLoadCubeFooter(
    label: String = "در حال بارگذاری موارد بیشتر...",
    modifier: Modifier = Modifier
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .padding(vertical = 14.dp),
        horizontalArrangement = Arrangement.Center,
        verticalAlignment = Alignment.CenterVertically
    ) {
        BuildingCubeLoader(cubeSize = 36.dp)
        Spacer(Modifier.size(8.dp))
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            fontWeight = FontWeight.Medium
        )
    }
}

/**
 * Full-overlay Building Cube loader shown when fetching heavy views.
 */
@Composable
fun LivelyLoadingOverlay(
    label: String,
    modifier: Modifier = Modifier
) {
    Box(
        modifier = modifier
            .background(MaterialTheme.colorScheme.background.copy(alpha = 0.90f))
            .padding(24.dp),
        contentAlignment = Alignment.Center
    ) {
        BuildingCubeLoader(
            label = label,
            cubeSize = 84.dp,
            textColor = MaterialTheme.colorScheme.onSurface
        )
    }
}
