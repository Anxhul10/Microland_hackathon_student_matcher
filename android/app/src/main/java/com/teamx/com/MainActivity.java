package com.teamx.com;

import android.os.Bundle;
import android.webkit.JavascriptInterface;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        final boolean pushReady =
            getResources().getIdentifier("google_app_id", "string", getPackageName()) != 0;
        if (bridge != null && bridge.getWebView() != null) {
            bridge.getWebView().addJavascriptInterface(new Object() {
                @JavascriptInterface
                public boolean isPushReady() {
                    return pushReady;
                }
            }, "SquadUpNative");
        }
    }
}
