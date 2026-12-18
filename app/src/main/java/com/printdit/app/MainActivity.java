package com.printdit.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.net.nsd.NsdManager;
import android.net.nsd.NsdServiceInfo;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.Settings;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.annotation.NonNull;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

public class MainActivity extends AppCompatActivity {

    private static final int REQ_ALL_PERMS = 1001;
    private static final String[] NSD_SERVICES = {
        "_ipp._tcp.",
        "_ipps._tcp.",
        "_pdl-datastream._tcp.",
        "_printer._tcp."
    };

    private WebView webView;
    private ValueCallback<Uri[]> filePathCallback;
    private ActivityResultLauncher<Intent> filePickerLauncher;

    private NsdManager nsdManager;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final Map<String, JSONObject> discoveredPrinters = new LinkedHashMap<>();
    private final List<NsdManager.DiscoveryListener> nsdListeners = new ArrayList<>();

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        nsdManager = (NsdManager) getSystemService(Context.NSD_SERVICE);

        // Native Android Gallery / File Picker launcher (supports single & multiple photos/PDFs)
        filePickerLauncher = registerForActivityResult(
            new ActivityResultContracts.StartActivityForResult(),
            result -> {
                if (filePathCallback == null) return;
                Uri[] uris = null;
                if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null) {
                    Intent data = result.getData();
                    ClipData clip = data.getClipData();
                    if (clip != null && clip.getItemCount() > 0) {
                        uris = new Uri[clip.getItemCount()];
                        for (int i = 0; i < clip.getItemCount(); i++) {
                            uris[i] = clip.getItemAt(i).getUri();
                        }
                    } else if (data.getData() != null) {
                        uris = new Uri[]{ data.getData() };
                    }
                }
                filePathCallback.onReceiveValue(uris);
                filePathCallback = null;
            }
        );

        webView = new WebView(this);
        setContentView(webView);

        WebSettings ws = webView.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setAllowFileAccess(true);
        ws.setAllowContentAccess(true);
        ws.setAllowFileAccessFromFileURLs(true);
        ws.setAllowUniversalAccessFromFileURLs(true);
        ws.setDatabaseEnabled(true);
        ws.setMediaPlaybackRequiresUserGesture(false);

        webView.addJavascriptInterface(new PrintDitNativeBridge(), "PrintDitAndroid");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                pushPrintersToJs();
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(
                WebView view,
                ValueCallback<Uri[]> callback,
                FileChooserParams params
            ) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                }
                filePathCallback = callback;

                Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                String[] acceptTypes = params != null ? params.getAcceptTypes() : null;
                if (acceptTypes != null && acceptTypes.length > 0 && acceptTypes[0] != null && !acceptTypes[0].isEmpty()) {
                    intent.setType(acceptTypes[0].startsWith("image") ? "image/*" : "*/*");
                } else {
                    intent.setType("*/*");
                }
                intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                try {
                    filePickerLauncher.launch(Intent.createChooser(intent, "Pilih Foto atau File"));
                } catch (Exception e) {
                    filePathCallback = null;
                    Toast.makeText(MainActivity.this, "Gagal membuka Galeri/File", Toast.LENGTH_SHORT).show();
                    return false;
                }
                return true;
            }

            @Override
            public void onPermissionRequest(PermissionRequest request) {
                mainHandler.post(() -> request.grant(request.getResources()));
            }
        });

        // Handle data: URL downloads (PDF / JPG) cleanly to Android Downloads folder
        webView.setDownloadListener((url, userAgent, contentDisposition, mimeType, contentLength) -> {
            if (url != null && url.startsWith("data:")) {
                saveDataUrlToDownloads(url, mimeType != null && mimeType.contains("pdf") ? "PrintDit_Doc.pdf" : "PrintDit_Image.jpg");
            }
        });

        webView.loadUrl("file:///android_asset/index.html");

        // Automatically request all required Android OS runtime permissions on app launch!
        requestAllRuntimePermissions();
        startWifiPrinterDiscovery();
    }

    private void requestAllRuntimePermissions() {
        List<String> needed = new ArrayList<>();
        needed.add(Manifest.permission.CAMERA);
        needed.add(Manifest.permission.ACCESS_FINE_LOCATION);
        needed.add(Manifest.permission.ACCESS_COARSE_LOCATION);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            // Android 13+
            needed.add(Manifest.permission.POST_NOTIFICATIONS);
            needed.add(Manifest.permission.READ_MEDIA_IMAGES);
            needed.add(Manifest.permission.NEARBY_WIFI_DEVICES);
        } else {
            needed.add(Manifest.permission.READ_EXTERNAL_STORAGE);
            if (Build.VERSION.SDK_INT <= Build.VERSION_CODES.Q) {
                needed.add(Manifest.permission.WRITE_EXTERNAL_STORAGE);
            }
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            // Android 12+
            needed.add(Manifest.permission.BLUETOOTH_SCAN);
            needed.add(Manifest.permission.BLUETOOTH_CONNECT);
        }

        List<String> toAsk = new ArrayList<>();
        for (String perm : needed) {
            if (ContextCompat.checkSelfPermission(this, perm) != PackageManager.PERMISSION_GRANTED) {
                toAsk.add(perm);
            }
        }
        if (!toAsk.isEmpty()) {
            ActivityCompat.requestPermissions(this, toAsk.toArray(new String[0]), REQ_ALL_PERMS);
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, @NonNull String[] permissions, @NonNull int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_ALL_PERMS) {
            startWifiPrinterDiscovery();
        }
    }

    private void startWifiPrinterDiscovery() {
        stopWifiPrinterDiscovery();
        if (nsdManager == null) return;

        for (final String svcType : NSD_SERVICES) {
            NsdManager.DiscoveryListener listener = new NsdManager.DiscoveryListener() {
                @Override public void onDiscoveryStarted(String regType) {}
                @Override public void onDiscoveryStopped(String serviceType) {}
                @Override public void onServiceLost(NsdServiceInfo serviceInfo) {}
                @Override public void onStopDiscoveryFailed(String serviceType, int errorCode) {}
                @Override public void onStartDiscoveryFailed(String serviceType, int errorCode) {
                    try { nsdManager.stopServiceDiscovery(this); } catch (Exception ignored) {}
                }

                @Override
                public void onServiceFound(NsdServiceInfo serviceInfo) {
                    try {
                        nsdManager.resolveService(serviceInfo, new NsdManager.ResolveListener() {
                            @Override public void onResolveFailed(NsdServiceInfo si, int errorCode) {}

                            @Override
                            public void onServiceResolved(NsdServiceInfo si) {
                                try {
                                    String ip = si.getHost() != null ? si.getHost().getHostAddress() : "";
                                    int port = si.getPort() > 0 ? si.getPort() : 631;
                                    String name = si.getServiceName();

                                    Map<String, byte[]> attrs = si.getAttributes();
                                    if (attrs != null) {
                                        if (attrs.containsKey("ty") && attrs.get("ty") != null) {
                                            name = new String(attrs.get("ty"), StandardCharsets.UTF_8);
                                        } else if (attrs.containsKey("product") && attrs.get("product") != null) {
                                            name = new String(attrs.get("product"), StandardCharsets.UTF_8)
                                                .replace("(", "").replace(")", "");
                                        }
                                    }

                                    JSONObject obj = new JSONObject();
                                    obj.put("name", name.trim());
                                    obj.put("ip", ip);
                                    obj.put("port", port);
                                    obj.put("status", "online");

                                    synchronized (discoveredPrinters) {
                                        String key = (ip != null && !ip.isEmpty()) ? ip : name.toLowerCase(Locale.ROOT);
                                        discoveredPrinters.put(key, obj);
                                    }
                                    pushPrintersToJs();
                                } catch (Exception ignored) {}
                            }
                        });
                    } catch (Exception ignored) {}
                }
            };
            try {
                nsdManager.discoverServices(svcType, NsdManager.PROTOCOL_DNS_SD, listener);
                nsdListeners.add(listener);
            } catch (Exception ignored) {}
        }
    }

    private void stopWifiPrinterDiscovery() {
        if (nsdManager == null) return;
        for (NsdManager.DiscoveryListener l : nsdListeners) {
            try { nsdManager.stopServiceDiscovery(l); } catch (Exception ignored) {}
        }
        nsdListeners.clear();
    }

    private String getDiscoveredPrintersJson() {
        JSONArray arr = new JSONArray();
        synchronized (discoveredPrinters) {
            for (JSONObject o : discoveredPrinters.values()) arr.put(o);
        }
        return arr.toString();
    }

    private void pushPrintersToJs() {
        final String json = getDiscoveredPrintersJson();
        if ("[]".equals(json)) return;
        mainHandler.post(() -> {
            if (webView != null) {
                String js = "if(window.PrintDitBridge){window.PrintDitBridge.onPrintersDiscovered(" + JSONObject.quote(json) + ");}";
                webView.evaluateJavascript(js, null);
            }
        });
    }

    private void saveDataUrlToDownloads(String dataUrl, String filename) {
        try {
            int comma = dataUrl.indexOf(',');
            if (comma < 0) return;
            byte[] bytes = Base64.decode(dataUrl.substring(comma + 1), Base64.DEFAULT);
            File dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
            if (!dir.exists()) dir.mkdirs();
            File out = new File(dir, System.currentTimeMillis() + "_" + filename);
            try (FileOutputStream fos = new FileOutputStream(out)) {
                fos.write(bytes);
            }
            Toast.makeText(this, "Tersimpan di Downloads: " + out.getName(), Toast.LENGTH_LONG).show();
        } catch (Exception e) {
            Toast.makeText(this, "Gagal menyimpan file: " + e.getMessage(), Toast.LENGTH_SHORT).show();
        }
    }

    @Override
    protected void onDestroy() {
        stopWifiPrinterDiscovery();
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    public class PrintDitNativeBridge {

        @JavascriptInterface
        public void requestPermissions() {
            mainHandler.post(MainActivity.this::requestAllRuntimePermissions);
        }

        @JavascriptInterface
        public void requestPermission(String key) {
            mainHandler.post(MainActivity.this::requestAllRuntimePermissions);
        }

        @JavascriptInterface
        public void openAppSettings() {
            mainHandler.post(() -> {
                Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                i.setData(Uri.fromParts("package", getPackageName(), null));
                startActivity(i);
            });
        }

        @JavascriptInterface
        public void startWifiDiscovery() {
            mainHandler.post(MainActivity.this::startWifiPrinterDiscovery);
        }

        @JavascriptInterface
        public String getDiscoveredPrinters() {
            return getDiscoveredPrintersJson();
        }

        @JavascriptInterface
        public void printHtml(final String docName, final String htmlBody) {
            mainHandler.post(() -> {
                WebView printWebView = new WebView(MainActivity.this);
                printWebView.getSettings().setJavaScriptEnabled(false);
                printWebView.setWebViewClient(new WebViewClient() {
                    @Override
                    public void onPageFinished(WebView view, String url) {
                        PrintManager pm = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                        if (pm != null) {
                            String job = (docName != null && !docName.isEmpty()) ? docName : "Dokumen PrintDit";
                            PrintDocumentAdapter adapter = view.createPrintDocumentAdapter(job);
                            pm.print(job, adapter, new PrintAttributes.Builder().build());
                        }
                    }
                });
                String fullHtml = "<!DOCTYPE html><html><head><meta charset='utf-8'></head><body style='margin:0;padding:0;background:#fff;'>"
                    + (htmlBody != null ? htmlBody : "") + "</body></html>";
                printWebView.loadDataWithBaseURL("file:///android_asset/", fullHtml, "text/html", "UTF-8", null);
            });
        }
    }
}
