package app.gymcats.workout;

import android.Manifest;
import android.content.pm.PackageManager;
import android.os.Build;

import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

@CapacitorPlugin(
    name = "GalleryAccess",
    permissions = {
        @Permission(
            alias = "mediaImages",
            strings = { Manifest.permission.READ_MEDIA_IMAGES }
        ),
        @Permission(
            alias = "mediaLegacy",
            strings = { Manifest.permission.READ_EXTERNAL_STORAGE }
        )
    }
)
public class GalleryAccessPlugin extends Plugin {

    private String evaluateGrantedLevel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            boolean full = ContextCompat.checkSelfPermission(getContext(), Manifest.permission.READ_MEDIA_IMAGES)
                == PackageManager.PERMISSION_GRANTED;
            if (full) return "full";
            boolean partial = ContextCompat.checkSelfPermission(getContext(), Manifest.permission.READ_MEDIA_VISUAL_USER_SELECTED)
                == PackageManager.PERMISSION_GRANTED;
            return partial ? "limited" : "none";
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            boolean full = ContextCompat.checkSelfPermission(getContext(), Manifest.permission.READ_MEDIA_IMAGES)
                == PackageManager.PERMISSION_GRANTED;
            return full ? "full" : "none";
        }
        boolean legacy = ContextCompat.checkSelfPermission(getContext(), Manifest.permission.READ_EXTERNAL_STORAGE)
            == PackageManager.PERMISSION_GRANTED;
        return legacy ? "full" : "none";
    }

    @PluginMethod
    public void requestAccess(PluginCall call) {
        String level = call.getString("level", "limited");
        JSObject ret = new JSObject();

        if ("none".equals(level)) {
            ret.put("granted", false);
            ret.put("level", "none");
            call.resolve(ret);
            return;
        }

        // Acesso limitado usa o seletor nativo do sistema (sem precisar liberar a galeria inteira)
        if ("limited".equals(level)) {
            ret.put("granted", true);
            ret.put("level", "limited");
            call.resolve(ret);
            return;
        }

        // Acesso total solicita permissão de leitura da galeria do Android
        String current = evaluateGrantedLevel();
        if ("full".equals(current)) {
            ret.put("granted", true);
            ret.put("level", "full");
            call.resolve(ret);
            return;
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            requestPermissionForAlias("mediaImages", call, "onMediaPermissionResult");
        } else {
            requestPermissionForAlias("mediaLegacy", call, "onMediaPermissionResult");
        }
    }

    @PermissionCallback
    private void onMediaPermissionResult(PluginCall call) {
        String actual = evaluateGrantedLevel();
        JSObject ret = new JSObject();
        ret.put("granted", !"none".equals(actual));
        ret.put("level", actual);
        call.resolve(ret);
    }
}
