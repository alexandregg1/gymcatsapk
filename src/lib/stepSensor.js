/**
 * Captura automática de passos usando o sensor nativo do celular (Android TYPE_STEP_COUNTER / TYPE_STEP_DETECTOR).
 * Mantém a contagem diária persistida no dispositivo com consumo mínimo de bateria.
 */
import { Capacitor, registerPlugin } from '@capacitor/core';

const StepCounter = registerPlugin('StepCounter');

export const isNativeStepSensor = () => Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';

export async function getStepSensorAvailability() {
  if (!isNativeStepSensor()) return { available: false, sensor: 'none' };
  try {
    return await StepCounter.isAvailable();
  } catch {
    return { available: false, sensor: 'none' };
  }
}

export async function hasStepSensorPermission() {
  if (!isNativeStepSensor()) return false;
  try {
    const res = await StepCounter.checkSensorPermission();
    return !!res?.granted;
  } catch {
    return false;
  }
}

export async function requestStepSensorPermission() {
  if (!isNativeStepSensor()) return false;
  const res = await StepCounter.requestSensorPermission();
  return !!res?.granted;
}

export async function startStepSensor() {
  if (!isNativeStepSensor()) return null;
  return StepCounter.start();
}

export async function stopStepSensor() {
  if (!isNativeStepSensor()) return;
  try {
    await StepCounter.stop();
  } catch {
    /* ignore */
  }
}

export async function getTodaySensorSteps() {
  if (!isNativeStepSensor()) return null;
  try {
    const res = await StepCounter.getTodaySteps();
    return typeof res?.steps === 'number' ? res : null;
  } catch {
    return null;
  }
}

export async function addStepSensorListener(callback) {
  if (!isNativeStepSensor()) return { remove: () => {} };
  return StepCounter.addListener('stepCount', callback);
}
