-keep class com.blpsoftar.tarahsoal.data.** { *; }
-keep class com.blpsoftar.tarahsoal.config.** { *; }
-keep class com.blpsoftar.tarahsoal.ui.screens.TarahBridge { *; }
-keepclassmembers class com.blpsoftar.tarahsoal.ui.screens.TarahBridge {
    @android.webkit.JavascriptInterface <methods>;
}
-keepattributes JavascriptInterface
-keepattributes Signature
-keepattributes *Annotation*
-keepattributes EnclosingMethod
-keepattributes InnerClasses
-keep class androidx.print.** { *; }
-dontwarn retrofit2.**
-dontwarn okhttp3.**
-dontwarn com.google.gson.**
