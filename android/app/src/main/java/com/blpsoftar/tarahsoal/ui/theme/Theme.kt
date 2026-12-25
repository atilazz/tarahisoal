package com.blpsoftar.tarahsoal.ui.theme

import androidx.compose.material3.ColorScheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import com.blpsoftar.tarahsoal.R
import com.blpsoftar.tarahsoal.data.ColorThemeChoice
import com.blpsoftar.tarahsoal.data.FontChoice

// Crisp neutral surfaces with TarahSoal baseline brand accents (retained for direct references)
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

@Immutable
data class AppPalette(
    val choice: ColorThemeChoice,
    val primary: Color,
    val primaryDark: Color,
    val secondary: Color,
    val accent: Color,
    val highlight: Color,
    val gradientColors: List<Color>,
    val orbPrimary: Color,
    val orbSecondary: Color,
    val cubeTop: Color,
    val cubeLeft: Color,
    val cubeRight: Color
)

fun paletteFor(choice: ColorThemeChoice, darkTheme: Boolean): AppPalette = when (choice) {
    ColorThemeChoice.DEFAULT -> AppPalette(
        choice = choice,
        primary = EduColors.PrimaryBlue,
        primaryDark = EduColors.DeepIndigo,
        secondary = EduColors.DeepIndigo,
        accent = EduColors.BrightMagenta,
        highlight = EduColors.SoftPeriwinkle,
        gradientColors = if (darkTheme) listOf(Color(0xFF263EB5), Color(0xFF162472), Color(0xFF2F3BA6))
        else listOf(EduColors.PrimaryBlue, EduColors.DeepIndigo, Color(0xFF4A5CE6)),
        orbPrimary = EduColors.BrightMagenta.copy(alpha = 0.25f),
        orbSecondary = EduColors.SoftPeriwinkle.copy(alpha = 0.24f),
        cubeTop = Color(0xFF93C5FD),
        cubeLeft = EduColors.PrimaryBlue,
        cubeRight = EduColors.DeepIndigo
    )
    ColorThemeChoice.GOLDEN -> AppPalette(
        choice = choice,
        primary = Color(0xFF0D9488),
        primaryDark = Color(0xFF0F766E),
        secondary = Color(0xFFD97706),
        accent = Color(0xFFF59E0B),
        highlight = Color(0xFFFDE68A),
        gradientColors = if (darkTheme) listOf(Color(0xFF0F5E59), Color(0xFF0B3F3E), Color(0xFF7A4B08))
        else listOf(Color(0xFF0D9488), Color(0xFF0F766E), Color(0xFFD97706)),
        orbPrimary = Color(0xFFFBBF24).copy(alpha = 0.30f),
        orbSecondary = Color(0xFF5EEAD4).copy(alpha = 0.24f),
        cubeTop = Color(0xFFFCD34D),
        cubeLeft = Color(0xFF14B8A6),
        cubeRight = Color(0xFF0F766E)
    )
    ColorThemeChoice.ENERGETIC -> AppPalette(
        choice = choice,
        primary = Color(0xFFE11D48),
        primaryDark = Color(0xFFBE123C),
        secondary = Color(0xFFF97316),
        accent = Color(0xFFFB7185),
        highlight = Color(0xFFFECDD3),
        gradientColors = if (darkTheme) listOf(Color(0xFF9F1239), Color(0xFF6B0B26), Color(0xFFC2410C))
        else listOf(Color(0xFFE11D48), Color(0xFFBE123C), Color(0xFFF97316)),
        orbPrimary = Color(0xFFFB923C).copy(alpha = 0.30f),
        orbSecondary = Color(0xFFFDA4AF).copy(alpha = 0.26f),
        cubeTop = Color(0xFFFDBA74),
        cubeLeft = Color(0xFFE11D48),
        cubeRight = Color(0xFF9F1239)
    )
    // Joy theme strictly grounded on designmd.app/library/edtech-plataforma-de-cursos:
    // Orange #FF6B00, Purple #7C3AED, Blue #2563EB, Yellow #FFC107, White #FFFFFF, Light Grey #F8FAFC
    ColorThemeChoice.JOY -> AppPalette(
        choice = choice,
        primary = Color(0xFFFF6B00),
        primaryDark = Color(0xFFE05A00),
        secondary = Color(0xFF7C3AED),
        accent = Color(0xFF2563EB),
        highlight = Color(0xFFFFC107),
        gradientColors = if (darkTheme) listOf(Color(0xFFC85200), Color(0xFF5B21B6), Color(0xFF1D4ED8))
        else listOf(Color(0xFFFF6B00), Color(0xFF7C3AED), Color(0xFF2563EB)),
        orbPrimary = Color(0xFFFFC107).copy(alpha = 0.32f),
        orbSecondary = Color(0xFF60A5FA).copy(alpha = 0.28f),
        cubeTop = Color(0xFFFFC107),
        cubeLeft = Color(0xFFFF6B00),
        cubeRight = Color(0xFF7C3AED)
    )
}

fun themeSwatchColors(choice: ColorThemeChoice): List<Color> = when (choice) {
    ColorThemeChoice.DEFAULT -> listOf(Color(0xFF3858E9), Color(0xFF2140B8), Color(0xFFD753F8))
    ColorThemeChoice.GOLDEN -> listOf(Color(0xFF0D9488), Color(0xFFD97706), Color(0xFFFBBF24))
    ColorThemeChoice.ENERGETIC -> listOf(Color(0xFFE11D48), Color(0xFFBE123C), Color(0xFFF97316))
    ColorThemeChoice.JOY -> listOf(Color(0xFFFF6B00), Color(0xFF7C3AED), Color(0xFF2563EB), Color(0xFFFFC107))
}

val LocalAppPalette = staticCompositionLocalOf { paletteFor(ColorThemeChoice.DEFAULT, false) }

private fun buildColorScheme(choice: ColorThemeChoice, darkTheme: Boolean): ColorScheme {
    val p = paletteFor(choice, darkTheme)
    return if (!darkTheme) {
        when (choice) {
            ColorThemeChoice.DEFAULT -> lightColorScheme(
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
            ColorThemeChoice.GOLDEN -> lightColorScheme(
                primary = p.primary,
                onPrimary = Color.White,
                primaryContainer = Color(0xFFCCFBF1),
                onPrimaryContainer = Color(0xFF115E59),
                secondary = p.secondary,
                onSecondary = Color.White,
                secondaryContainer = Color(0xFFFEF3C7),
                onSecondaryContainer = Color(0xFF92400E),
                tertiary = p.accent,
                onTertiary = Color(0xFF451A03),
                tertiaryContainer = Color(0xFFFEF3C7),
                onTertiaryContainer = Color(0xFF78350F),
                background = Color(0xFFF4F9F9),
                onBackground = Color(0xFF0F172A),
                surface = Color.White,
                onSurface = Color(0xFF0F172A),
                surfaceVariant = Color(0xFFEBF4F3),
                onSurfaceVariant = Color(0xFF475569),
                surfaceContainerLowest = Color.White,
                surfaceContainerLow = Color(0xFFF0F7F7),
                surfaceContainer = Color(0xFFE4F0EF),
                surfaceContainerHigh = Color(0xFFD7E8E6),
                surfaceContainerHighest = Color(0xFFC2DCDA),
                outline = Color(0xFF94A3B8),
                outlineVariant = Color(0xFFD5E5E3),
                error = EduColors.Terracotta,
                onError = Color.White
            )
            ColorThemeChoice.ENERGETIC -> lightColorScheme(
                primary = p.primary,
                onPrimary = Color.White,
                primaryContainer = Color(0xFFFFE4E6),
                onPrimaryContainer = Color(0xFF9F1239),
                secondary = p.secondary,
                onSecondary = Color.White,
                secondaryContainer = Color(0xFFFFEDD5),
                onSecondaryContainer = Color(0xFF9A3412),
                tertiary = p.accent,
                onTertiary = Color.White,
                tertiaryContainer = Color(0xFFFFE4E6),
                onTertiaryContainer = Color(0xFF881337),
                background = Color(0xFFFFF5F6),
                onBackground = Color(0xFF18181B),
                surface = Color.White,
                onSurface = Color(0xFF18181B),
                surfaceVariant = Color(0xFFFFECEF),
                onSurfaceVariant = Color(0xFF52525B),
                surfaceContainerLowest = Color.White,
                surfaceContainerLow = Color(0xFFFFF1F2),
                surfaceContainer = Color(0xFFFFE4E6),
                surfaceContainerHigh = Color(0xFFFECDD3),
                surfaceContainerHighest = Color(0xFFFDA4AF),
                outline = Color(0xFFA1A1AA),
                outlineVariant = Color(0xFFF3D5DA),
                error = Color(0xFF991B1B),
                onError = Color.White
            )
            ColorThemeChoice.JOY -> lightColorScheme(
                primary = Color(0xFFFF6B00),
                onPrimary = Color.White,
                primaryContainer = Color(0xFFFFE8D6),
                onPrimaryContainer = Color(0xFF9A3412),
                secondary = Color(0xFF7C3AED),
                onSecondary = Color.White,
                secondaryContainer = Color(0xFFEDE9FE),
                onSecondaryContainer = Color(0xFF5B21B6),
                tertiary = Color(0xFF2563EB),
                onTertiary = Color.White,
                tertiaryContainer = Color(0xFFDBEAFE),
                onTertiaryContainer = Color(0xFF1E40AF),
                background = Color(0xFFF8FAFC),
                onBackground = Color(0xFF0F172A),
                surface = Color(0xFFFFFFFF),
                onSurface = Color(0xFF0F172A),
                surfaceVariant = Color(0xFFF1F5F9),
                onSurfaceVariant = Color(0xFF475569),
                surfaceContainerLowest = Color.White,
                surfaceContainerLow = Color(0xFFF8FAFC),
                surfaceContainer = Color(0xFFF1F5F9),
                surfaceContainerHigh = Color(0xFFE2E8F0),
                surfaceContainerHighest = Color(0xFFCBD5E1),
                outline = Color(0xFF94A3B8),
                outlineVariant = Color(0xFFE2E8F0),
                error = EduColors.Terracotta,
                onError = Color.White
            )
        }
    } else {
        when (choice) {
            ColorThemeChoice.DEFAULT -> darkColorScheme(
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
            ColorThemeChoice.GOLDEN -> darkColorScheme(
                primary = Color(0xFF2DD4BF),
                onPrimary = Color(0xFF042F2E),
                primaryContainer = Color(0xFF115E59).copy(alpha = 0.65f),
                onPrimaryContainer = Color(0xFF99F6E4),
                secondary = Color(0xFFFBBF24),
                onSecondary = Color(0xFF451A03),
                secondaryContainer = Color(0xFF78350F).copy(alpha = 0.45f),
                onSecondaryContainer = Color(0xFFFDE68A),
                tertiary = Color(0xFFF59E0B),
                onTertiary = Color(0xFF451A03),
                background = Color(0xFF0A1415),
                onBackground = Color(0xFFF1F5F9),
                surface = Color(0xFF111F21),
                onSurface = Color(0xFFF1F5F9),
                surfaceVariant = Color(0xFF1B2E31),
                onSurfaceVariant = Color(0xFF94A3B8),
                outline = Color(0xFF33555A),
                outlineVariant = Color(0xFF233A3E),
                error = Color(0xFFFF8F73),
                onError = Color(0xFF2D0D06)
            )
            ColorThemeChoice.ENERGETIC -> darkColorScheme(
                primary = Color(0xFFFB7185),
                onPrimary = Color(0xFF4C0519),
                primaryContainer = Color(0xFF9F1239).copy(alpha = 0.55f),
                onPrimaryContainer = Color(0xFFFFCDD2),
                secondary = Color(0xFFFB923C),
                onSecondary = Color(0xFF431407),
                secondaryContainer = Color(0xFF7C2D12).copy(alpha = 0.45f),
                onSecondaryContainer = Color(0xFFFED7AA),
                tertiary = Color(0xFFF43F5E),
                onTertiary = Color.White,
                background = Color(0xFF140B0E),
                onBackground = Color(0xFFF8FAFC),
                surface = Color(0xFF1F1317),
                onSurface = Color(0xFFF8FAFC),
                surfaceVariant = Color(0xFF2D1B22),
                onSurfaceVariant = Color(0xFFB4A5AA),
                outline = Color(0xFF5A3945),
                outlineVariant = Color(0xFF3B242D),
                error = Color(0xFFFF8F73),
                onError = Color(0xFF2D0D06)
            )
            ColorThemeChoice.JOY -> darkColorScheme(
                primary = Color(0xFFFF8533),
                onPrimary = Color(0xFF3B1500),
                primaryContainer = Color(0xFF9A3412).copy(alpha = 0.5f),
                onPrimaryContainer = Color(0xFFFFD6B3),
                secondary = Color(0xFFA78BFA),
                onSecondary = Color(0xFF2E1065),
                secondaryContainer = Color(0xFF4C1D95).copy(alpha = 0.5f),
                onSecondaryContainer = Color(0xFFDDD6FE),
                tertiary = Color(0xFF60A5FA),
                onTertiary = Color(0xFF172554),
                background = Color(0xFF0F1118),
                onBackground = Color(0xFFF8FAFC),
                surface = Color(0xFF181B26),
                onSurface = Color(0xFFF8FAFC),
                surfaceVariant = Color(0xFF232738),
                onSurfaceVariant = Color(0xFF9CA3AF),
                outline = Color(0xFF4B5563),
                outlineVariant = Color(0xFF2D3347),
                error = Color(0xFFFF8F73),
                onError = Color(0xFF2D0D06)
            )
        }
    }
}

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
    colorTheme: ColorThemeChoice = ColorThemeChoice.DEFAULT,
    content: @Composable () -> Unit
) {
    val scheme = buildColorScheme(colorTheme, darkTheme)
    val palette = paletteFor(colorTheme, darkTheme)
    val typography = buildTypography(fontFamilyFor(fontChoice))
    CompositionLocalProvider(LocalAppPalette provides palette) {
        MaterialTheme(
            colorScheme = scheme,
            typography = typography,
            content = content
        )
    }
}

