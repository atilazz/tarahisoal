package com.blpsoftar.tarahsoal.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import com.blpsoftar.tarahsoal.R
import com.blpsoftar.tarahsoal.data.FontChoice

// Crisp WordPress-Android-grade neutral surfaces with TarahSoal brand accents
object EduColors {
    val PrimaryBlue = Color(0xFF3858E9)
    val SoftPeriwinkle = Color(0xFF9FB4FF)
    val DeepIndigo = Color(0xFF2140B8)
    val BrightMagenta = Color(0xFFD753F8)
    val Terracotta = Color(0xFFCC4A3B)
    val MintAccent = Color(0xFF1A9E5C)
    val BrandNavy = Color(0xFF0F142F)
    val BrandTeal = Color(0xFF0E6C7A)

    val LightBackground = Color(0xFFF3F5F8)
    val LightSurface = Color(0xFFFFFFFF)
    val LightSurfaceVariant = Color(0xFFEEF2FB)
    val LightOutline = Color(0xFFE3E8F0)
    val LightText = Color(0xFF101517)
    val LightMutedText = Color(0xFF5F6878)

    val DarkBackground = Color(0xFF0B0E17)
    val DarkSurface = Color(0xFF141824)
    val DarkSurfaceVariant = Color(0xFF1F2536)
    val DarkOutline = Color(0xFF293044)
    val DarkText = Color(0xFFF1F5F9)
    val DarkMutedText = Color(0xFF98A2B8)
}

private val LightColors = lightColorScheme(
    primary = EduColors.PrimaryBlue,
    onPrimary = Color.White,
    primaryContainer = EduColors.SoftPeriwinkle.copy(alpha = 0.35f),
    onPrimaryContainer = EduColors.DeepIndigo,
    secondary = EduColors.DeepIndigo,
    onSecondary = Color.White,
    secondaryContainer = Color(0xFFE4E9FF),
    onSecondaryContainer = EduColors.DeepIndigo,
    tertiary = EduColors.BrightMagenta,
    onTertiary = Color.White,
    tertiaryContainer = EduColors.BrightMagenta.copy(alpha = 0.14f),
    onTertiaryContainer = Color(0xFF6B1580),
    background = EduColors.LightBackground,
    onBackground = EduColors.LightText,
    surface = EduColors.LightSurface,
    onSurface = EduColors.LightText,
    surfaceVariant = EduColors.LightSurfaceVariant,
    onSurfaceVariant = EduColors.LightMutedText,
    surfaceContainerLowest = Color.White,
    surfaceContainerLow = Color(0xFFF6F8FC),
    surfaceContainer = Color(0xFFEEF2FA),
    surfaceContainerHigh = Color(0xFFE4E9F5),
    surfaceContainerHighest = Color(0xFFCBD5E1),
    outline = Color(0xFF94A3B8),
    outlineVariant = EduColors.LightOutline,
    error = EduColors.Terracotta,
    onError = Color.White
)

private val DarkColors = darkColorScheme(
    primary = EduColors.PrimaryBlue,
    onPrimary = Color.White,
    primaryContainer = EduColors.DeepIndigo.copy(alpha = 0.55f),
    onPrimaryContainer = EduColors.SoftPeriwinkle,
    secondary = EduColors.SoftPeriwinkle,
    onSecondary = Color(0xFF0B1437),
    secondaryContainer = EduColors.DarkSurfaceVariant,
    onSecondaryContainer = EduColors.SoftPeriwinkle,
    tertiary = EduColors.BrightMagenta,
    onTertiary = Color.White,
    tertiaryContainer = EduColors.BrightMagenta.copy(alpha = 0.22f),
    onTertiaryContainer = Color(0xFFF5B8FF),
    background = EduColors.DarkBackground,
    onBackground = EduColors.DarkText,
    surface = EduColors.DarkSurface,
    onSurface = EduColors.DarkText,
    surfaceVariant = EduColors.DarkSurfaceVariant,
    onSurfaceVariant = EduColors.DarkMutedText,
    surfaceContainerLowest = Color(0xFF0B0D14),
    surfaceContainerLow = Color(0xFF131623),
    surfaceContainer = Color(0xFF1B1F30),
    surfaceContainerHigh = Color(0xFF232840),
    surfaceContainerHighest = Color(0xFF333A59),
    outline = Color(0xFF47507A),
    outlineVariant = EduColors.DarkOutline,
    error = Color(0xFFFF8F73),
    onError = Color(0xFF2D0D06)
)

fun fontFamilyFor(choice: FontChoice): FontFamily = when (choice) {
    FontChoice.VAZIR -> FontFamily(
        Font(R.font.vazir_regular, FontWeight.Normal),
        Font(R.font.vazir_regular, FontWeight.Medium),
        Font(R.font.vazir_bold, FontWeight.SemiBold),
        Font(R.font.vazir_bold, FontWeight.Bold)
    )
    FontChoice.LALEZAR -> FontFamily(
        Font(R.font.lalezar_regular, FontWeight.Normal),
        Font(R.font.lalezar_regular, FontWeight.Medium),
        Font(R.font.lalezar_regular, FontWeight.SemiBold),
        Font(R.font.lalezar_regular, FontWeight.Bold)
    )
    FontChoice.KARA -> FontFamily(
        Font(R.font.kara_regular, FontWeight.Normal),
        Font(R.font.kara_regular, FontWeight.Medium),
        Font(R.font.kara_bold, FontWeight.SemiBold),
        Font(R.font.kara_bold, FontWeight.Bold)
    )
}

private fun buildTypography(fontFamily: FontFamily): Typography = Typography(
    headlineLarge = TextStyle(fontFamily = fontFamily, fontWeight = FontWeight.Bold, fontSize = 26.sp, lineHeight = 34.sp),
    headlineMedium = TextStyle(fontFamily = fontFamily, fontWeight = FontWeight.Bold, fontSize = 22.sp, lineHeight = 30.sp),
    headlineSmall = TextStyle(fontFamily = fontFamily, fontWeight = FontWeight.SemiBold, fontSize = 19.sp, lineHeight = 26.sp),
    titleLarge = TextStyle(fontFamily = fontFamily, fontWeight = FontWeight.Bold, fontSize = 18.sp, lineHeight = 25.sp),
    titleMedium = TextStyle(fontFamily = fontFamily, fontWeight = FontWeight.SemiBold, fontSize = 15.sp, lineHeight = 22.sp),
    titleSmall = TextStyle(fontFamily = fontFamily, fontWeight = FontWeight.Medium, fontSize = 13.sp, lineHeight = 20.sp),
    bodyLarge = TextStyle(fontFamily = fontFamily, fontWeight = FontWeight.Normal, fontSize = 15.sp, lineHeight = 23.sp),
    bodyMedium = TextStyle(fontFamily = fontFamily, fontWeight = FontWeight.Normal, fontSize = 13.sp, lineHeight = 20.sp),
    bodySmall = TextStyle(fontFamily = fontFamily, fontWeight = FontWeight.Normal, fontSize = 12.sp, lineHeight = 18.sp),
    labelLarge = TextStyle(fontFamily = fontFamily, fontWeight = FontWeight.SemiBold, fontSize = 14.sp, lineHeight = 18.sp),
    labelMedium = TextStyle(fontFamily = fontFamily, fontWeight = FontWeight.Medium, fontSize = 12.sp, lineHeight = 16.sp),
    labelSmall = TextStyle(fontFamily = fontFamily, fontWeight = FontWeight.Medium, fontSize = 11.sp, lineHeight = 14.sp)
)

@Composable
fun TarahSoalTheme(
    darkTheme: Boolean,
    fontChoice: FontChoice,
    content: @Composable () -> Unit
) {
    val scheme = if (darkTheme) DarkColors else LightColors
    val typography = buildTypography(fontFamilyFor(fontChoice))
    MaterialTheme(
        colorScheme = scheme,
        typography = typography,
        content = content
    )
}
