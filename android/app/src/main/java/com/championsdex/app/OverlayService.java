package com.championsdex.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.Icon;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.view.Gravity;
import android.view.LayoutInflater;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.WindowManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.ImageView;
import android.widget.TextView;
import android.widget.Toast;
import androidx.annotation.Nullable;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewClientCompat;

/**
 * Overlay tra cứu trên game.
 *
 * Gồm 2 cửa sổ:
 *  - "bong bóng" (bubble) nhỏ, luôn nổi trên game, chạm để mở/đóng bảng tra cứu,
 *    kéo để di chuyển, giữ lâu để tắt hẳn overlay.
 *  - "bảng" (panel) chứa WebView; nút − ẩn bảng (bong bóng hiện lại), nút ✕ tắt overlay.
 */
public class OverlayService extends Service {

    public static final String CHANNEL_ID = "champions_overlay";
    public static final String ACTION_HIDE = "com.championsdex.app.HIDE_OVERLAY";
    public static volatile boolean isRunning = false;

    private static final String START_URL = "https://appassets.androidplatform.net/public/index.html?embed=1";

    private WindowManager windowManager;
    private WebViewAssetLoader assetLoader;

    private WindowManager.LayoutParams panelParams;
    private WindowManager.LayoutParams bubbleParams;

    private View overlayView;
    private WebView webView;
    private View bubbleView;

    private boolean panelVisible = false;
    private boolean bubbleVisible = false;
    private int bubbleSize;
    private float overlayOpacity = 1f;
    private boolean lightTheme = false;
    private int accentColor = 0xFFFFCB3D;
    private int headerColor = 0xFF1C1D22;
    private int panelTop = 0xFF1A1B1F;
    private int panelBottom = 0xFF0B0C0F;

    @Override
    public void onCreate() {
        super.onCreate();
        windowManager = (WindowManager) getSystemService(WINDOW_SERVICE);
        assetLoader = new WebViewAssetLoader.Builder()
            .addPathHandler("/", new WebViewAssetLoader.AssetsPathHandler(this))
            .build();
        createChannel();
        buildPanel();
        buildBubble();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_HIDE.equals(intent.getAction())) {
            stopSelf();
            return START_NOT_STICKY;
        }

        startInForeground();
        showPanel();
        return START_STICKY;
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        stopSelf();
        super.onTaskRemoved(rootIntent);
    }

    @Override
    public void onDestroy() {
        isRunning = false;
        if (panelVisible && overlayView != null) {
            try {
                windowManager.removeView(overlayView);
            } catch (Exception ignored) {
                // view đã bị gỡ
            }
            panelVisible = false;
        }
        hideBubble();
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        overlayView = null;
        stopForeground(STOP_FOREGROUND_REMOVE);
        super.onDestroy();
    }

    /* ==================== bảng tra cứu ==================== */

    private void buildPanel() {
        LayoutInflater inflater = LayoutInflater.from(this);
        overlayView = inflater.inflate(R.layout.overlay_view, null);

        webView = overlayView.findViewById(R.id.overlay_web);
        setupWebView();

        TextView min = overlayView.findViewById(R.id.overlay_min);
        if (min != null) min.setOnClickListener(v -> hidePanel());
        TextView close = overlayView.findViewById(R.id.overlay_close);
        if (close != null) close.setOnClickListener(v -> stopOverlay());

        View header = overlayView.findViewById(R.id.overlay_header);
        setupDrag(header);

        panelParams = new WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL
                | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
                | WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED,
            PixelFormat.TRANSLUCENT
        );
        panelParams.gravity = Gravity.TOP | Gravity.START;
        applyPanelMetrics();
        panelParams.softInputMode = WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE;
    }

    /** Kích thước bảng theo hướng màn hình: ngang dùng gần hết màn hình để đủ chỗ cho bàn phím ảo bên phải. */
    private void applyPanelMetrics() {
        if (panelParams == null) return;
        int w = getResources().getDisplayMetrics().widthPixels;
        int h = getResources().getDisplayMetrics().heightPixels;
        boolean landscape = w > h;
        if (landscape) {
            panelParams.width = (int) (w * 0.88f);
            panelParams.height = (int) (h * 0.92f);
            panelParams.x = dp(8);
            panelParams.y = (int) (h * 0.04f);
        } else {
            panelParams.width = (int) (w * 0.94f);
            panelParams.height = (int) (h * 0.64f);
            panelParams.x = dp(8);
            panelParams.y = (int) (h * 0.10f);
        }
    }

    /* ==================== tuỳ chọn hiển thị (JS bridge) ==================== */

    /**
     * Độ mờ CHỈ áp cho nền (khung nền trong suốt dần để thấy game phía sau).
     * Chữ, icon, viền và nội dung web vẫn giữ nguyên độ đậm.
     */
    void applyOverlayOpacity(float value) {
        overlayOpacity = Math.min(1f, Math.max(0.3f, value));
        if (panelParams != null) panelParams.alpha = 1f; // không làm mờ cả cửa sổ
        if (overlayView == null) return;

        int a = Math.round(overlayOpacity * 255f);

        View header = overlayView.findViewById(R.id.overlay_header);
        if (header != null) {
            header.setBackgroundColor(Color.argb(
                a, Color.red(headerColor), Color.green(headerColor), Color.blue(headerColor)));
        }

        Drawable bg = overlayView.getBackground();
        if (bg != null) {
            bg.mutate().setAlpha(a);
        }
    }

    /** Đổi màu thanh tiêu đề + nền khung theo giao diện sáng/tối của web. */
    void applyOverlayTheme(boolean light) {
        lightTheme = light;
        if (overlayView == null) return;

        TextView title = overlayView.findViewById(R.id.overlay_title);
        if (title != null) {
            title.setTextColor(light ? 0xFFB07D00 : 0xFFFFCB3D);
        }
        int actionColor = light ? 0xFF5A6577 : 0xFFA3ADC4;
        TextView min = overlayView.findViewById(R.id.overlay_min);
        TextView close = overlayView.findViewById(R.id.overlay_close);
        if (min != null) min.setTextColor(actionColor);
        if (close != null) close.setTextColor(actionColor);
        try {
            overlayView.setBackgroundResource(
                light ? R.drawable.overlay_bg_light : R.drawable.overlay_bg);
            // setBackgroundResource tạo drawable mới -> phải áp lại độ mờ nền
            applyOverlayOpacity(overlayOpacity);
        } catch (Exception ignored) {
            // giữ nền cũ nếu thiếu drawable
        }
    }

    /**
     * Bộ màu theo Pokémon huyền thoại do web gửi sang (JSON):
     * { light, accent, header, top, bottom }. Vẽ header + gradient nền khung.
     */
    void applyOverlaySkin(String json) {
        try {
            org.json.JSONObject o = new org.json.JSONObject(json);
            lightTheme = o.optBoolean("light", lightTheme);
            accentColor = parseColor(o.optString("accent", ""),
                lightTheme ? 0xFFB07D00 : 0xFFFFCB3D);
            headerColor = parseColor(o.optString("header", ""),
                lightTheme ? 0xFFF2F5FB : 0xFF1C1D22);
            panelTop = parseColor(o.optString("top", ""),
                lightTheme ? 0xFFFFFFFF : 0xFF1A1B1F);
            panelBottom = parseColor(o.optString("bottom", ""),
                lightTheme ? 0xFFEEF2F9 : 0xFF0B0C0F);
        } catch (Exception ignored) {
            return;
        }
        if (overlayView == null) return;

        TextView title = overlayView.findViewById(R.id.overlay_title);
        if (title != null) title.setTextColor(accentColor);

        int actionColor = lightTheme ? 0xFF5A6577 : 0xFFA3ADC4;
        TextView min = overlayView.findViewById(R.id.overlay_min);
        TextView close = overlayView.findViewById(R.id.overlay_close);
        if (min != null) min.setTextColor(actionColor);
        if (close != null) close.setTextColor(actionColor);

        try {
            GradientDrawable bg = new GradientDrawable(
                GradientDrawable.Orientation.TL_BR, new int[]{panelTop, panelBottom});
            bg.setCornerRadius(dp(16));
            bg.setStroke(dp(1), lightTheme ? 0x26000000 : 0x2AFFFFFF);
            overlayView.setBackground(bg);
            overlayView.setClipToOutline(true);
            // drawable mới -> áp lại độ mờ nền
            applyOverlayOpacity(overlayOpacity);
        } catch (Exception ignored) {
            // giữ nền cũ nếu lỗi
        }
    }

    private static int parseColor(String value, int fallback) {
        if (value == null || value.isEmpty()) return fallback;
        try {
            return Color.parseColor(value);
        } catch (Exception e) {
            return fallback;
        }
    }

    /* Cấu hình giao diện dùng chung giữa app chính và overlay. */

    private static final String UI_PREFS = "champions_ui";

    String loadUiPrefs() {
        return getSharedPreferences(UI_PREFS, MODE_PRIVATE).getString("ui", "");
    }

    void saveUiPrefs(String json) {
        if (json == null) return;
        getSharedPreferences(UI_PREFS, MODE_PRIVATE).edit().putString("ui", json).apply();
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        applyPanelMetrics();
        if (panelVisible && overlayView != null) {
            try {
                windowManager.updateViewLayout(overlayView, panelParams);
            } catch (Exception ignored) {
                // view đã bị gỡ
            }
        }
        if (bubbleParams != null) {
            int w = getResources().getDisplayMetrics().widthPixels;
            int h = getResources().getDisplayMetrics().heightPixels;
            bubbleParams.x = clamp(bubbleParams.x, 0, Math.max(0, w - bubbleSize));
            bubbleParams.y = clamp(bubbleParams.y, 0, Math.max(0, h - bubbleSize));
            if (bubbleVisible && bubbleView != null) {
                try {
                    windowManager.updateViewLayout(bubbleView, bubbleParams);
                } catch (Exception ignored) {
                    // view đã bị gỡ
                }
            }
        }
    }

    private void showPanel() {
        if (panelVisible) return;
        try {
            hideBubble();
            windowManager.addView(overlayView, panelParams);
            panelVisible = true;
        } catch (Exception ignored) {
            // thiếu quyền overlay → thử hiện bong bóng để người dùng biết
            showBubble();
        }
    }

    private void hidePanel() {
        if (!panelVisible) return;
        try {
            windowManager.removeView(overlayView);
        } catch (Exception ignored) {
            // view đã bị gỡ
        }
        panelVisible = false;
        showBubble();
    }

    private void setupWebView() {
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMediaPlaybackRequiresUserGesture(true);

        webView.addJavascriptInterface(new OverlayBridge(this), "AndroidOverlay");

        webView.setBackgroundColor(Color.TRANSPARENT);
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);

        // Overlay chạy khi app ở nền → giữ renderer ưu tiên cao, tránh bị bóp xuống ~30fps
        webView.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null);

        webView.setWebViewClient(new WebViewClientCompat() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return assetLoader.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                return !url.startsWith("https://appassets.androidplatform.net/");
            }
        });

        webView.loadUrl(START_URL);
    }

    private void setupDrag(View header) {
        header.setOnTouchListener(new View.OnTouchListener() {
            private float startX;
            private float startY;
            private int startParamX;
            private int startParamY;

            @Override
            public boolean onTouch(View v, MotionEvent event) {
                switch (event.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN:
                        startX = event.getRawX();
                        startY = event.getRawY();
                        startParamX = panelParams.x;
                        startParamY = panelParams.y;
                        return true;
                    case MotionEvent.ACTION_MOVE:
                        int maxX = getResources().getDisplayMetrics().widthPixels - panelParams.width;
                        int maxY = getResources().getDisplayMetrics().heightPixels - panelParams.height;
                        panelParams.x = clamp(startParamX + (int) (event.getRawX() - startX), 0, Math.max(0, maxX));
                        panelParams.y = clamp(startParamY + (int) (event.getRawY() - startY), 0, Math.max(0, maxY));
                        windowManager.updateViewLayout(overlayView, panelParams);
                        return true;
                    default:
                        return false;
                }
            }
        });
    }

    /* ==================== bong bóng nổi ==================== */

    private void buildBubble() {
        bubbleSize = dp(54);

        ImageView bubble = new ImageView(this);
        bubble.setImageResource(R.drawable.bubble_ball);
        bubble.setScaleType(ImageView.ScaleType.FIT_CENTER);
        bubble.setBackgroundResource(R.drawable.bubble_bg);
        int pad = dp(11);
        bubble.setPadding(pad, pad, pad, pad);
        bubble.setContentDescription("Champions Dex — chạm để mở/đóng bảng tra cứu");

        bubbleParams = new WindowManager.LayoutParams(
            bubbleSize,
            bubbleSize,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
                | WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED,
            PixelFormat.TRANSLUCENT
        );
        bubbleParams.gravity = Gravity.TOP | Gravity.START;

        int screenW = getResources().getDisplayMetrics().widthPixels;
        int screenH = getResources().getDisplayMetrics().heightPixels;
        bubbleParams.x = screenW - bubbleSize - dp(8);
        bubbleParams.y = (int) (screenH * 0.70f);

        setupBubbleTouch(bubble);
        bubbleView = bubble;
    }

    private void showBubble() {
        if (bubbleVisible || bubbleView == null) return;
        try {
            windowManager.addView(bubbleView, bubbleParams);
            bubbleVisible = true;
        } catch (Exception ignored) {
            // mất quyền overlay
        }
    }

    private void hideBubble() {
        if (!bubbleVisible || bubbleView == null) return;
        try {
            windowManager.removeView(bubbleView);
        } catch (Exception ignored) {
            // đã bị gỡ
        }
        bubbleVisible = false;
    }

    private void setupBubbleTouch(View bubble) {
        final ViewConfiguration vc = ViewConfiguration.get(this);
        final Handler handler = new Handler(Looper.getMainLooper());

        bubble.setOnTouchListener(new View.OnTouchListener() {
            private float downX;
            private float downY;
            private int startX;
            private int startY;
            private boolean dragging;
            private boolean longPressed;
            private final int slop = vc.getScaledTouchSlop();
            private final Runnable longPress = () -> {
                longPressed = true;
                stopOverlay();
            };

            @Override
            public boolean onTouch(View v, MotionEvent event) {
                switch (event.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN:
                        downX = event.getRawX();
                        downY = event.getRawY();
                        startX = bubbleParams.x;
                        startY = bubbleParams.y;
                        dragging = false;
                        longPressed = false;
                        v.animate().scaleX(0.9f).scaleY(0.9f).setDuration(90).start();
                        handler.postDelayed(longPress, 650);
                        return true;

                    case MotionEvent.ACTION_MOVE:
                        float dx = event.getRawX() - downX;
                        float dy = event.getRawY() - downY;
                        if (!dragging && Math.hypot(dx, dy) > slop) {
                            dragging = true;
                            handler.removeCallbacks(longPress);
                        }
                        if (dragging) {
                            int screenW = getResources().getDisplayMetrics().widthPixels;
                            int screenH = getResources().getDisplayMetrics().heightPixels;
                            bubbleParams.x = clamp(startX + (int) dx, 0, Math.max(0, screenW - bubbleSize));
                            bubbleParams.y = clamp(startY + (int) dy, 0, Math.max(0, screenH - bubbleSize));
                            windowManager.updateViewLayout(v, bubbleParams);
                        }
                        return true;

                    default:
                        handler.removeCallbacks(longPress);
                        v.animate().scaleX(1f).scaleY(1f).setDuration(90).start();
                        if (!dragging && !longPressed) {
                            showPanel();
                        }
                        return true;
                }
            }
        });
    }

    /* ==================== tiện ích ==================== */

    private void stopOverlay() {
        Toast.makeText(this, "Đã tắt overlay", Toast.LENGTH_SHORT).show();
        stopSelf();
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private static int clamp(int value, int min, int max) {
        return Math.max(min, Math.min(max, value));
    }

    private void createChannel() {
        NotificationChannel channel = new NotificationChannel(
            CHANNEL_ID,
            "Champions Dex overlay",
            NotificationManager.IMPORTANCE_LOW
        );
        channel.setDescription("Giữ overlay tra cứu chạy trên game");
        getSystemService(NotificationManager.class).createNotificationChannel(channel);
    }

    private void startInForeground() {
        Intent open = new Intent(this, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pending = PendingIntent.getActivity(
            this, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Intent hide = new Intent(this, OverlayService.class).setAction(ACTION_HIDE);
        PendingIntent hideIntent = PendingIntent.getService(
            this, 1, hide, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Notification notification = new Notification.Builder(this, CHANNEL_ID)
            .setContentTitle("Champions Dex")
            .setContentText("Chạm bong bóng để mở tra cứu · giữ lâu để tắt")
            .setSmallIcon(R.mipmap.ic_launcher)
            .setOngoing(true)
            .setContentIntent(pending)
            .addAction(new Notification.Action.Builder(
                Icon.createWithResource(this, R.mipmap.ic_launcher),
                "Tắt overlay",
                hideIntent
            ).build())
            .build();

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(1, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        } else {
            startForeground(1, notification);
        }
    }
}
