package com.vamshigangadhar.expensetracker;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.view.WindowInsets;
import android.webkit.WebChromeClient;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;

import androidx.core.content.FileProvider;
import androidx.webkit.WebViewAssetLoader;

import java.io.File;
import java.io.IOException;

public final class MainActivity extends Activity {
    private static final String APP_HOST = WebViewAssetLoader.DEFAULT_DOMAIN;
    private static final String APP_ORIGIN = "https://" + APP_HOST;
    private static final String APP_URL = APP_ORIGIN + "/";
    private static final int CHOOSE_MEAL_PHOTO = 1;

    private WebView webView;
    private ValueCallback<Uri[]> photoCallback;
    private File cameraPhoto;
    private File pendingCameraPhoto;
    private Uri cameraUri;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        WebViewAssetLoader.AssetsPathHandler assets = new WebViewAssetLoader.AssetsPathHandler(this);
        WebViewAssetLoader assetLoader = new WebViewAssetLoader.Builder()
                .addPathHandler("/", path -> {
                    if (path.isEmpty()) {
                        return assets.handle("website/index.html");
                    }
                    if (!path.contains(".")) {
                        return assets.handle("website/" + path + ".html");
                    }
                    return assets.handle("website/" + path);
                })
                .build();

        webView = new WebView(this);
        new HealthReminderBridge(this).register(webView, APP_ORIGIN);
        HealthReminderReceiver.restoreMissingAlarms(this);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                             FileChooserParams params) {
                if (photoCallback != null) {
                    callback.onReceiveValue(null);
                    return true;
                }
                photoCallback = callback;
                try {
                    if (params.isCaptureEnabled()) {
                        File directory = new File(getCacheDir(), "diet-photos");
                        if (!directory.isDirectory() && !directory.mkdirs()) {
                            throw new IOException("Could not create the photo cache.");
                        }
                        pendingCameraPhoto = File.createTempFile("meal-", ".jpg", directory);
                        cameraUri = FileProvider.getUriForFile(MainActivity.this,
                                getPackageName() + ".diet-photos", pendingCameraPhoto);
                        Intent camera = new Intent(MediaStore.ACTION_IMAGE_CAPTURE)
                                .putExtra(MediaStore.EXTRA_OUTPUT, cameraUri)
                                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                        camera.setClipData(ClipData.newRawUri("Meal photo", cameraUri));
                        startActivityForResult(camera, CHOOSE_MEAL_PHOTO);
                    } else {
                        Intent picker = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                                ? new Intent(MediaStore.ACTION_PICK_IMAGES)
                                : new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE);
                        startActivityForResult(picker.setType("image/*"), CHOOSE_MEAL_PHOTO);
                    }
                } catch (ActivityNotFoundException | IOException | SecurityException error) {
                    discardPendingPhoto();
                    finishPhotoChoice(null);
                    Toast.makeText(MainActivity.this, params.isCaptureEnabled()
                            ? "Camera unavailable. Try Choose photo." : "Photo picker unavailable.",
                            Toast.LENGTH_SHORT).show();
                }
                return true;
            }
        });
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return assetLoader.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if ("https".equals(url.getScheme()) && APP_HOST.equals(url.getAuthority())) {
                    return false;
                }
                if (request.isForMainFrame() && "https".equals(url.getScheme())) {
                    openInBrowser(url);
                }
                return true;
            }
        });

        FrameLayout content = new FrameLayout(this);
        content.addView(webView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            getWindow().setDecorFitsSystemWindows(false);
            content.setOnApplyWindowInsetsListener((view, windowInsets) -> {
                Insets insets = windowInsets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(insets.left, insets.top, insets.right, insets.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(content);

        if (savedInstanceState == null || webView.restoreState(savedInstanceState) == null) {
            webView.loadUrl(APP_URL);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::goBack);
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != CHOOSE_MEAL_PHOTO || photoCallback == null) return;
        Uri photo = null;
        if (resultCode == RESULT_OK) {
            if (cameraUri != null) {
                if (pendingCameraPhoto.length() > 0) {
                    if (cameraPhoto != null) cameraPhoto.delete();
                    cameraPhoto = pendingCameraPhoto;
                    pendingCameraPhoto = null;
                    photo = cameraUri;
                }
            } else if (data != null) {
                Uri selected = data.getData();
                if (selected != null && "content".equals(selected.getScheme())
                        && !(getPackageName() + ".diet-photos").equals(selected.getAuthority())) {
                    photo = selected;
                }
            }
        }
        discardPendingPhoto();
        finishPhotoChoice(photo);
    }

    private void finishPhotoChoice(Uri photo) {
        ValueCallback<Uri[]> callback = photoCallback;
        photoCallback = null;
        if (callback != null) callback.onReceiveValue(photo == null ? null : new Uri[]{photo});
    }

    private void discardPendingPhoto() {
        if (pendingCameraPhoto != null) pendingCameraPhoto.delete();
        pendingCameraPhoto = null;
        cameraUri = null;
    }

    @Override
    protected void onDestroy() {
        finishPhotoChoice(null);
        discardPendingPhoto();
        if (cameraPhoto != null) cameraPhoto.delete();
        super.onDestroy();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus && webView != null) {
            webView.evaluateJavascript("window.dispatchEvent(new Event('tracker-reminders-resume'))", null);
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == HealthReminderBridge.NOTIFICATION_PERMISSION_REQUEST && webView != null) {
            webView.evaluateJavascript("window.dispatchEvent(new Event('tracker-reminders-resume'))", null);
        }
    }

    private void openInBrowser(Uri url) {
        Intent intent = new Intent(Intent.ACTION_VIEW, url).addCategory(Intent.CATEGORY_BROWSABLE);
        try {
            startActivity(intent);
        } catch (ActivityNotFoundException error) {
            Toast.makeText(this, "Install a browser to open this link.", Toast.LENGTH_LONG).show();
        }
    }

    private void goBack() {
        if (webView.canGoBack()) {
            webView.goBack();
        } else {
            finish();
        }
    }

    @Override
    public void onBackPressed() {
        goBack();
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        webView.saveState(outState);
    }
}
