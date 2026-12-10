package com.championsdex.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.os.Build;
import android.os.IBinder;
import android.view.Gravity;
import android.view.LayoutInflater;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.TextView;
import androidx.annotation.Nullable;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewClientCompat;

/** Cửa sổ nổi (overlay) trên game, dùng TYPE_APPLICATION_OVERLAY. */
public class OverlayService extends Service {

    public static final String CHANNEL_ID = "champions_overlay";
    public static final String ACTION_HIDE = "com.championsdex.app.HIDE_OVERLAY";
    public static volatile boolean isRunning = false;

    private static final String START_URL = "https://appassets.androidplatform.net/public/index.html?embed=1";

    private WindowManager windowManager;
    private WindowManager.LayoutParams params;
    private View overlayView;
    private WebView webView;
    private WebViewAssetLoader assetLoader;

    @Override
    public void onCreate() {
        super.onCreate();
        windowManager = (WindowManager) getSystemService(WINDOW_SERVICE);
        assetLoader = new WebViewAssetLoader.Builder()
            .addPathHandler("/", new WebViewAssetLoader.AssetsPathHandler(this))
            .build();
        createChannel();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_HIDE.equals(intent.getAction())) {
            stopSelf();
            return START_NOT_STICKY;
        }

        startInForeground();

        if (overlayView == null) {
            showOverlay();
        }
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
        if (overlayView != null) {
            try {
                windowManager.removeView(overlayView);
            } catch (Exception ignored) {
                // view đã bị gỡ
            }
        }
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        overlayView = null;
        stopForeground(STOP_FOREGROUND_REMOVE);
        super.onDestroy();
    }

    /* ------------------------------------------------------ */

    private void showOverlay() {
        LayoutInflater inflater = LayoutInflater.from(this);
        overlayView = inflater.inflate(R.layout.overlay_view, null);

        webView = overlayView.findViewById(R.id.overlay_web);
        setupWebView();

        TextView close = overlayView.findViewById(R.id.overlay_close);
        close.setOnClickListener(v -> stopSelf());

        View header = overlayView.findViewById(R.id.overlay_header);
        setupDrag(header);

        int width = (int) (getResources().getDisplayMetrics().widthPixels * 0.94f);
        int height = (int) (getResources().getDisplayMetrics().heightPixels * 0.64f);

        params = new WindowManager.LayoutParams(
            width,
            height,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL
                | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        );
        params.gravity = Gravity.TOP | Gravity.START;
        params.x = (int) (getResources().getDisplayMetrics().density * 8);
        params.y = (int) (getResources().getDisplayMetrics().heightPixels * 0.10f);
        params.softInputMode = WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE;

        try {
            windowManager.addView(overlayView, params);
            isRunning = true;
        } catch (Exception ignored) {
            stopSelf();
        }
    }

    private void setupWebView() {
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMediaPlaybackRequiresUserGesture(true);

        webView.setBackgroundColor(Color.TRANSPARENT);
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);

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
                        startParamX = params.x;
                        startParamY = params.y;
                        return true;
                    case MotionEvent.ACTION_MOVE:
                        int maxX = getResources().getDisplayMetrics().widthPixels - params.width;
                        int maxY = getResources().getDisplayMetrics().heightPixels - params.height;
                        params.x = clamp(startParamX + (int) (event.getRawX() - startX), 0, Math.max(0, maxX));
                        params.y = clamp(startParamY + (int) (event.getRawY() - startY), 0, Math.max(0, maxY));
                        windowManager.updateViewLayout(overlayView, params);
                        return true;
                    default:
                        return false;
                }
            }
        });
    }

    private static int clamp(int value, int min, int max) {
        return Math.max(min, Math.min(max, value));
    }

    /* ------------------------------------------------------ */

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

        Notification notification = new Notification.Builder(this, CHANNEL_ID)
            .setContentTitle("Champions Dex")
            .setContentText("Overlay đang chạy — bấm để mở app")
            .setSmallIcon(R.mipmap.ic_launcher)
            .setOngoing(true)
            .setContentIntent(pending)
            .build();

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(1, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        } else {
            startForeground(1, notification);
        }
    }
}
