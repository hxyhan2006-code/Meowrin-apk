package com.han.meowrin;

import android.Manifest;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.Settings;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.security.MessageDigest;
import android.system.Os;
import android.system.OsConstants;
import java.io.FileDescriptor;

@CapacitorPlugin(name = "MediaScan", permissions = {
    @Permission(alias = "storage", strings = { Manifest.permission.READ_EXTERNAL_STORAGE, Manifest.permission.WRITE_EXTERNAL_STORAGE })
})
public class MediaScanPlugin extends Plugin {
    private String plain(String p) { return p != null && p.startsWith("file://") ? Uri.decode(p.substring(7)) : p; }
    private boolean access() {
        return Build.VERSION.SDK_INT >= 30 ? Environment.isExternalStorageManager() :
            ContextCompat.checkSelfPermission(getContext(), Manifest.permission.WRITE_EXTERNAL_STORAGE) == PackageManager.PERMISSION_GRANTED;
    }
    @PluginMethod public void hasAccess(PluginCall call) { JSObject r = new JSObject(); r.put("granted", access()); call.resolve(r); }
    @PluginMethod public void requestAccess(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 30) {
            try {
                Intent i = new Intent(Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION, Uri.parse("package:" + getContext().getPackageName()));
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); getContext().startActivity(i); call.resolve();
            } catch (Exception e) { call.reject("เปิดสิทธิ์ไม่ได้: " + e.getMessage()); }
        } else requestPermissionForAlias("storage", call, "storageResult");
    }
    @PermissionCallback private void storageResult(PluginCall call) { hasAccess(call); }
    @PluginMethod public void scan(final PluginCall call) {
        String path = plain(call.getString("path"));
        if (path == null) { call.reject("path is required"); return; }
        MediaScannerConnection.scanFile(getContext(), new String[]{path}, new String[]{call.getString("mime", "video/mp4")}, (p, uri) -> {
            JSObject r = new JSObject(); r.put("path", p); r.put("uri", uri == null ? "" : uri.toString()); r.put("indexed", uri != null); call.resolve(r);
        });
    }
    private SharedPreferences receipts() { return getContext().getSharedPreferences("mw_file_moves_v2", 0); }
    private void receipt(String id, JSObject value) throws Exception {
        if (!receipts().edit().putString(id, value.toString()).commit()) throw new Exception("cannot commit move receipt");
    }
    private String digest(File file) throws Exception {
        MessageDigest d = MessageDigest.getInstance("SHA-256");
        try (FileInputStream in = new FileInputStream(file)) { byte[] b = new byte[1 << 20]; int n; while ((n = in.read(b)) != -1) d.update(b, 0, n); }
        StringBuilder s = new StringBuilder(); for (byte b : d.digest()) s.append(String.format("%02x", b & 255)); return s.toString();
    }
    private void notifyGallery(String from, String to) { MediaScannerConnection.scanFile(getContext(), new String[]{from, to}, null, null); }
    @PluginMethod public void moveStatus(PluginCall call) {
        getBridge().execute(() -> status(call));
    }
    private synchronized void status(PluginCall call) {
        try {
            String raw = receipts().getString(call.getString("operationId", ""), null);
            JSObject r = raw == null ? new JSObject() : new JSObject(raw);
            String state = r.optString("state", "unknown");
            if (state.equals("copied")) {
                File from = new File(r.getString("from")), to = new File(r.getString("to"));
                if (!from.exists() && to.isFile() && digest(to).equals(r.getString("sha256"))) {
                    state = "done"; r.put("state", state); receipt(call.getString("operationId"), r); notifyGallery(from.getPath(), to.getPath());
                } else if (from.isFile() && to.isFile() && digest(to).equals(r.getString("sha256"))) {
                    if (digest(from).equals(r.getString("sha256")) && from.delete()) {
                        state = "done"; r.put("state", state); receipt(call.getString("operationId"), r); notifyGallery(from.getPath(), to.getPath());
                    }
                }
            }
            if (state.equals("copying")) {
                File from = new File(r.getString("from")), to = new File(r.getString("to"));
                if (!to.exists()) state = "failed";
                else if (from.isFile() && r.has("inode") && Os.stat(to.getPath()).st_ino == r.getLong("inode") && digest(from).equals(r.optString("sourceHash"))) {
                    // Preserve an interrupted partial copy outside the scanner's video list.
                    File partial = new File(to.getParentFile(), ".mw-interrupted-" + java.util.UUID.randomUUID() + ".part");
                    if (to.renameTo(partial)) { state = "failed"; r.put("partial", partial.getPath()); }
                }
                r.put("state", state); receipt(call.getString("operationId"), r);
            }
            JSObject out = new JSObject(); out.put("state", state); if(r.has("sha256")) out.put("sha256", r.getString("sha256")); call.resolve(out);
        } catch (Exception e) { call.reject("cannot recover move: " + e.getMessage()); }
    }
    @PluginMethod public void move(PluginCall call) { getBridge().execute(() -> performMove(call)); }
    private synchronized void performMove(PluginCall call) {
        String id = call.getString("operationId");
        // Other existing features can use the same mover without supplying an operation ID.
        if (id == null) id = "native-" + java.util.UUID.randomUUID();
        JSObject record = new JSObject(); boolean created = false, removed = false;
        File dst = null;
        try {
            if (!access()) throw new Exception("ต้องเปิดสิทธิ์เข้าถึงไฟล์ทั้งหมด");
            String from = plain(call.getString("from")), to = plain(call.getString("to"));
            if (from == null || to == null) throw new Exception("from/to is required");
            File src = new File(from).getCanonicalFile(); dst = new File(to).getCanonicalFile();
            if (!src.isFile()) throw new Exception("source missing: " + from);
            Long expected = call.getLong("expectedSize");
            if (expected != null && src.length() != expected) throw new Exception("source changed since plan");
            String expectedHash = call.getString("expectedHash");
            if (expectedHash != null && !expectedHash.equals(digest(src))) throw new Exception("source content changed since move");
            if (dst.exists()) throw new Exception("target exists: " + to);
            File dir = dst.getParentFile();
            if (dir == null || (!dir.isDirectory() && !dir.mkdirs())) throw new Exception("cannot create folder: " + dir);
            record.put("from", src.getPath()); record.put("to", dst.getPath()); record.put("state", "copying"); record.put("sourceHash", digest(src)); receipt(id, record);
            // O_EXCL reserves the filename atomically. It never overwrites an existing target, including a racing writer.
            FileDescriptor fd = Os.open(dst.getPath(), OsConstants.O_WRONLY | OsConstants.O_CREAT | OsConstants.O_EXCL, 0600); created = true;
            record.put("inode", Os.fstat(fd).st_ino);
            try { receipt(id, record); } catch(Exception e) { Os.close(fd); throw e; }
            String hash;
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            try (FileInputStream in = new FileInputStream(src); FileOutputStream out = new FileOutputStream(fd)) {
                byte[] b = new byte[1 << 20]; int n;
                while ((n = in.read(b)) != -1) { out.write(b, 0, n); md.update(b, 0, n); }
                out.getFD().sync();
            }
            StringBuilder hex = new StringBuilder(); for(byte b : md.digest()) hex.append(String.format("%02x", b & 255)); hash = hex.toString();
            if (src.length() != dst.length() || !hash.equals(record.getString("sourceHash")) || !hash.equals(digest(dst)) || !hash.equals(digest(src))) throw new Exception("copy verification failed");
            record.put("sha256", hash); record.put("state", "copied"); receipt(id, record);
            if (!src.delete()) throw new Exception("cannot delete source"); removed = true;
            record.put("state", "done"); receipt(id, record);
            notifyGallery(from, to); JSObject out = new JSObject(); out.put("to", to); out.put("sha256", hash); call.resolve(out);
        } catch (Exception e) {
            // Once the source is gone the copied receipt must survive for recovery.
            if (!removed) {
                boolean leftover = created && dst != null && dst.exists() && !dst.delete();
                try { record.put("state", leftover ? "copying" : "failed"); receipt(id, record); } catch (Exception ignored) { }
            }
            call.reject("move failed: " + e.getMessage());
        }
    }
}
