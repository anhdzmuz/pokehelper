package com.championsdex.app;

import android.webkit.JavascriptInterface;

/** Cầu JS -> Android cho web app (nút "Overlay" trên thanh tiêu đề). */
public class AndroidBridge {

    private final MainActivity activity;

    AndroidBridge(MainActivity activity) {
        this.activity = activity;
    }

    @JavascriptInterface
    public void toggleOverlay() {
        activity.runOnUiThread(() -> activity.toggleOverlay());
    }

    @JavascriptInterface
    public boolean overlayRunning() {
        return OverlayService.isRunning;
    }

    @JavascriptInterface
    public void closeOverlay() {
        activity.runOnUiThread(() -> activity.stopService(
            new android.content.Intent(activity, OverlayService.class)));
    }

    @JavascriptInterface
    public void setTheme(boolean light) {
        activity.runOnUiThread(() -> activity.applyTheme(light));
    }
}
