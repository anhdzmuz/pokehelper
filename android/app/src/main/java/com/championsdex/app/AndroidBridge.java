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

    /** Bộ màu giao diện (JSON: light, accent, header, top, bottom). */
    @JavascriptInterface
    public void setSkin(String json) {
        activity.runOnUiThread(() -> activity.applySkin(json));
    }

    @JavascriptInterface
    public String loadUi() {
        return activity.loadUiPrefs();
    }

    @JavascriptInterface
    public void saveUi(String json) {
        activity.saveUiPrefs(json);
    }
}
