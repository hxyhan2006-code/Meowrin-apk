package com.han.meowrin;

import android.graphics.Rect;
import android.os.Build;
import android.view.View;
import android.view.Window;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Reports geometry only. Never reads the text, enables permissions, or modifies other screens. */
@CapacitorPlugin(name = "SceneIme")
public final class SceneImePlugin extends Plugin {
    @PluginMethod
    public void measure(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            View web = getBridge().getWebView();
            Window window = getActivity().getWindow();
            WindowInsetsCompat insets = ViewCompat.getRootWindowInsets(web);
            int ime = WindowInsetsCompat.Type.ime();
            int bottomInset = insets == null ? 0 : insets.getInsets(ime).bottom;
            boolean visible = insets != null && insets.isVisible(ime) && bottomInset > 0;
            int height = web.getHeight();
            if (visible) {
                int keyboardTop;
                if (Build.VERSION.SDK_INT >= 30) {
                    keyboardTop = window.getWindowManager().getCurrentWindowMetrics().getBounds().bottom - bottomInset;
                } else {
                    Rect frame = new Rect();
                    web.getWindowVisibleDisplayFrame(frame);
                    keyboardTop = frame.bottom;
                }
                int[] location = new int[2];
                web.getLocationOnScreen(location);
                height = Math.max(0, Math.min(height, keyboardTop - location[1]));
            }
            JSObject result = new JSObject();
            result.put("visible", visible);
            result.put("heightPx", height);
            call.resolve(result);
        });
    }
}
