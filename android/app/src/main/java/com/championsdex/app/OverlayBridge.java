package com.championsdex.app;

import android.os.Handler;
import android.os.Looper;
import android.webkit.JavascriptInterface;

/** Cầu JS -> Android cho WebView trong bảng overlay (độ mờ, giao diện sáng/tối). */
public class OverlayBridge {

    private final OverlayService service;
    private final Handler main = new Handler(Looper.getMainLooper());

    OverlayBridge(OverlayService service) {
        this.service = service;
    }

    @JavascriptInterface
    public void setOpacity(float value) {
        main.post(() -> service.applyOverlayOpacity(value));
    }

    @JavascriptInterface
    public void setTheme(boolean light) {
        main.post(() -> service.applyOverlayTheme(light));
    }
}
