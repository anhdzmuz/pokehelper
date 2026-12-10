# Giữ cầu JS và service overlay khi R8 rút gọn bản release
-keepclassmembers class com.championsdex.app.AndroidBridge {
    public *;
}
-keep class com.championsdex.app.OverlayService { *; }
-keep class com.championsdex.app.MainActivity { *; }

# WebView JS interface
-keepattributes JavascriptInterface
