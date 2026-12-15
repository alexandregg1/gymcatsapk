package app.gymcats.workout;

import android.Manifest;
import android.content.Context;
import android.content.SharedPreferences;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Build;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

@CapacitorPlugin(
    name = "StepCounter",
    permissions = {
        @Permission(
            alias = "activityRecognition",
            strings = { Manifest.permission.ACTIVITY_RECOGNITION }
        )
    }
)
public class StepCounterPlugin extends Plugin implements SensorEventListener {

    private static final String PREFS = "gymcats_step_sensor";
    private static final String KEY_DAY = "day";
    private static final String KEY_LAST_RAW = "last_raw";
    private static final String KEY_TODAY_STEPS = "today_steps";

    private SensorManager sensorManager;
    private Sensor stepSensor;
    private boolean isCounterSensor = false;
    private boolean listening = false;

    @Override
    public void load() {
        sensorManager = (SensorManager) getContext().getSystemService(Context.SENSOR_SERVICE);
        if (sensorManager != null) {
            stepSensor = sensorManager.getDefaultSensor(Sensor.TYPE_STEP_COUNTER);
            if (stepSensor != null) {
                isCounterSensor = true;
            } else {
                stepSensor = sensorManager.getDefaultSensor(Sensor.TYPE_STEP_DETECTOR);
                isCounterSensor = false;
            }
        }
    }

    private String todayKey() {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
    }

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private boolean hasRecognitionPermission() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            return true;
        }
        return getPermissionState("activityRecognition") == PermissionState.GRANTED;
    }

    private int readTodaySteps() {
        SharedPreferences p = prefs();
        String savedDay = p.getString(KEY_DAY, "");
        String today = todayKey();
        if (!today.equals(savedDay)) {
            return 0;
        }
        return Math.max(0, p.getInt(KEY_TODAY_STEPS, 0));
    }

    private void startListeningInternal() {
        if (listening || sensorManager == null || stepSensor == null || !hasRecognitionPermission()) {
            return;
        }
        boolean ok = sensorManager.registerListener(this, stepSensor, SensorManager.SENSOR_DELAY_UI);
        listening = ok;
    }

    private void stopListeningInternal() {
        if (!listening || sensorManager == null) {
            return;
        }
        sensorManager.unregisterListener(this);
        listening = false;
    }

    @PluginMethod
    public void isAvailable(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("available", stepSensor != null);
        ret.put("sensor", stepSensor == null ? "none" : (isCounterSensor ? "counter" : "detector"));
        call.resolve(ret);
    }

    @PluginMethod
    public void checkSensorPermission(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("granted", hasRecognitionPermission());
        call.resolve(ret);
    }

    @PluginMethod
    public void requestSensorPermission(PluginCall call) {
        if (hasRecognitionPermission()) {
            JSObject ret = new JSObject();
            ret.put("granted", true);
            call.resolve(ret);
            return;
        }
        requestPermissionForAlias("activityRecognition", call, "onPermissionResult");
    }

    @PermissionCallback
    private void onPermissionResult(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("granted", hasRecognitionPermission());
        call.resolve(ret);
    }

    @PluginMethod
    public void start(PluginCall call) {
        if (stepSensor == null) {
            call.reject("Este dispositivo não possui sensor de passos");
            return;
        }
        if (!hasRecognitionPermission()) {
            call.reject("Permissão de atividade física não concedida");
            return;
        }
        startListeningInternal();
        JSObject ret = new JSObject();
        ret.put("running", listening);
        ret.put("steps", readTodaySteps());
        ret.put("date", todayKey());
        call.resolve(ret);
    }

    @PluginMethod
    public void stop(PluginCall call) {
        stopListeningInternal();
        JSObject ret = new JSObject();
        ret.put("running", false);
        call.resolve(ret);
    }

    @PluginMethod
    public void getTodaySteps(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("steps", readTodaySteps());
        ret.put("date", todayKey());
        ret.put("running", listening);
        call.resolve(ret);
    }

    @Override
    public void onSensorChanged(SensorEvent event) {
        if (event == null || event.values == null || event.values.length == 0) return;

        SharedPreferences p = prefs();
        String today = todayKey();
        String savedDay = p.getString(KEY_DAY, "");
        int todaySteps = today.equals(savedDay) ? Math.max(0, p.getInt(KEY_TODAY_STEPS, 0)) : 0;

        if (isCounterSensor) {
            int raw = Math.round(event.values[0]);
            int lastRaw = p.getInt(KEY_LAST_RAW, -1);

            if (!today.equals(savedDay)) {
                // Novo dia: reinicia contagem diária a partir da leitura atual do sensor
                todaySteps = 0;
                p.edit()
                    .putString(KEY_DAY, today)
                    .putInt(KEY_LAST_RAW, raw)
                    .putInt(KEY_TODAY_STEPS, 0)
                    .apply();
            } else if (lastRaw < 0) {
                p.edit()
                    .putString(KEY_DAY, today)
                    .putInt(KEY_LAST_RAW, raw)
                    .putInt(KEY_TODAY_STEPS, todaySteps)
                    .apply();
            } else {
                // Se o celular reiniciou (raw < lastRaw), soma o novo valor acumulado após o boot
                int delta = raw >= lastRaw ? (raw - lastRaw) : raw;
                if (delta > 0) {
                    todaySteps += delta;
                    p.edit()
                        .putString(KEY_DAY, today)
                        .putInt(KEY_LAST_RAW, raw)
                        .putInt(KEY_TODAY_STEPS, todaySteps)
                        .apply();
                } else if (raw != lastRaw) {
                    p.edit().putInt(KEY_LAST_RAW, raw).apply();
                }
            }
        } else {
            // Fallback TYPE_STEP_DETECTOR: cada evento representa 1 passo
            int inc = Math.max(1, Math.round(event.values[0]));
            todaySteps += inc;
            p.edit()
                .putString(KEY_DAY, today)
                .putInt(KEY_TODAY_STEPS, todaySteps)
                .apply();
        }

        JSObject payload = new JSObject();
        payload.put("steps", todaySteps);
        payload.put("date", today);
        notifyListeners("stepCount", payload);
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) {
        // Sem ação necessária
    }

    @Override
    protected void handleOnDestroy() {
        stopListeningInternal();
        super.handleOnDestroy();
    }
}
