package com.championsdex.app;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.View;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.activity.EdgeToEdge;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Vẽ toàn màn hình (edge-to-edge) rồi tự chừa chỗ cho status bar / keyboard
        EdgeToEdge.enable(this);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);
        WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView())
            .setAppearanceLightStatusBars(false);
        WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView())
            .setAppearanceLightNavigationBars(false);

        View content = findViewById(android.R.id.content);
        ViewCompat.setOnApplyWindowInsetsListener(content, (v, windowInsets) -> {
            Insets bars = windowInsets.getInsets(
                WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            Insets ime = windowInsets.getInsets(WindowInsetsCompat.Type.ime());
            v.setPadding(bars.left, bars.top, bars.right, Math.max(bars.bottom, ime.bottom));
            return windowInsets;
        });

        WebView webView = getBridge() != null ? getBridge().getWebView() : null;
        if (webView != null) {
            webView.addJavascriptInterface(new AndroidBridge(this), "Android");
        }

        askNotificationPermission();
    }

    private void askNotificationPermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
            && ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, 101);
        }
    }

    /** Đổi màu thanh trạng thái/điều hướng theo giao diện sáng/tối của web. */
    void applyTheme(boolean light) {
        WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView())
            .setAppearanceLightStatusBars(light);
        WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView())
            .setAppearanceLightNavigationBars(light);
        getWindow().getDecorView().setBackgroundColor(
            light ? Color.parseColor("#EEF2F9") : Color.parseColor("#080A11"));
    }

    /** Nền cửa sổ + thanh hệ thống theo bộ màu Pokémon đang chọn. */
    void applySkin(String json) {
        try {
            org.json.JSONObject o = new org.json.JSONObject(json);
            boolean light = o.optBoolean("light", false);
            String top = o.optString("top", light ? "#EEF2F9" : "#080A11");
            getWindow().getDecorView().setBackgroundColor(Color.parseColor(top));
            WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView())
                .setAppearanceLightStatusBars(light);
            WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView())
                .setAppearanceLightNavigationBars(light);
        } catch (Exception ignored) {
            // JSON hỏng: giữ màu cũ
        }
    }

    /* Cấu hình giao diện dùng chung giữa app chính và overlay. */

    String loadUiPrefs() {
        return getSharedPreferences("champions_ui", MODE_PRIVATE).getString("ui", "");
    }

    void saveUiPrefs(String json) {
        if (json == null) return;
        getSharedPreferences("champions_ui", MODE_PRIVATE).edit().putString("ui", json).apply();
    }

    /** Bật / tắt cửa sổ nổi. Gọi từ web qua window.Android.toggleOverlay(). */
    void toggleOverlay() {
        if (OverlayService.isRunning) {
            stopService(new Intent(this, OverlayService.class));
            Toast.makeText(this, "Đã tắt overlay", Toast.LENGTH_SHORT).show();
            return;
        }

        if (!Settings.canDrawOverlays(this)) {
            Toast.makeText(
                this,
                "Cấp quyền \"Hiển thị trên ứng dụng khác\" cho Champions Dex rồi bấm lại",
                Toast.LENGTH_LONG
            ).show();
            startActivity(new Intent(
                Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                Uri.parse("package:" + getPackageName())
            ));
            return;
        }

        startForegroundService(new Intent(this, OverlayService.class));
        Toast.makeText(this, "Đã bật overlay — bấm − để thu nhỏ thành bong bóng", Toast.LENGTH_SHORT).show();
    }
}
