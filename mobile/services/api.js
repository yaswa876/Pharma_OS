import axios from 'axios';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';

const FALLBACK_LAN_IP = '172.23.24.246';

export const TOKEN_KEY = 'pharmaos_access_token';
export const REFRESH_TOKEN_KEY = 'pharmaos_refresh_token';
export const SESSION_ID_KEY = 'pharmaos_session_id';
export const USER_KEY = 'pharmaos_user_profile';

export async function secureGet(key) {
  try {
    if (Platform.OS !== 'web' && (await SecureStore.isAvailableAsync())) {
      return await SecureStore.getItemAsync(key);
    }
  } catch (_) {}
  return AsyncStorage.getItem(key);
}

export async function secureSet(key, value) {
  const str = String(value);
  try {
    if (Platform.OS !== 'web' && (await SecureStore.isAvailableAsync())) {
      await SecureStore.setItemAsync(key, str);
      return;
    }
  } catch (_) {}
  await AsyncStorage.setItem(key, str);
}

export async function secureDelete(key) {
  try {
    if (Platform.OS !== 'web' && (await SecureStore.isAvailableAsync())) {
      await SecureStore.deleteItemAsync(key);
    }
  } catch (_) {}
  await AsyncStorage.removeItem(key).catch(() => {});
}

export function getDeviceMetadata() {
  if (Platform.OS === 'web') {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : 'Desktop Browser';
    let browser = 'Desktop Web';
    if (ua.includes('Edg')) browser = 'Edge Desktop Web';
    else if (ua.includes('Chrome')) browser = 'Chrome Desktop Web';
    else if (ua.includes('Firefox')) browser = 'Firefox Desktop Web';
    else if (ua.includes('Safari')) browser = 'Safari Desktop Web';
    return {
      device_name: browser,
      platform: 'web',
      device_info: ua.slice(0, 200),
    };
  }
  const name = Constants.deviceName || (Platform.OS === 'android' ? 'Android Device' : 'iOS Device');
  return {
    device_name: name,
    platform: Platform.OS,
    device_info: `${Platform.OS} ${Platform.Version || ''}`.trim(),
  };
}

const getDefaultBaseUrl = () => {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL.replace(/\/+$/, '');
  }
  if (Platform.OS === 'web') {
    return 'http://127.0.0.1:8000/api';
  }
  // Physical device via Expo Go: extract LAN host IP from Metro hostUri when on LAN
  const debuggerHost = Constants.expoConfig?.hostUri || Constants.manifest2?.extra?.expoClient?.hostUri;
  if (debuggerHost) {
    const ip = debuggerHost.split(':')[0];
    if (ip && ip !== 'localhost' && ip !== '127.0.0.1' && !ip.includes('exp.direct') && !ip.includes('ngrok')) {
      return `http://${ip}:8000/api`;
    }
    return `http://${FALLBACK_LAN_IP}:8000/api`;
  }
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:8000/api';
  }
  return 'http://127.0.0.1:8000/api';
};

export const API_BASE_URL = getDefaultBaseUrl();

export const getWebSocketUrl = (token) => {
  const wsBase = API_BASE_URL.replace(/^http/, 'ws');
  return `${wsBase}/sync/ws?token=${encodeURIComponent(token)}`;
};

let onUnauthorizedCallback = null;
export const setUnauthorizedHandler = (cb) => {
  onUnauthorizedCallback = cb;
};

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

api.interceptors.request.use(
  async (config) => {
    try {
      const token = await secureGet(TOKEN_KEY);
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch (_) {}
    return config;
  },
  (error) => Promise.reject(error)
);

let isRefreshing = false;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/auth/login') &&
      !originalRequest.url?.includes('/auth/register') &&
      !originalRequest.url?.includes('/auth/refresh')
    ) {
      originalRequest._retry = true;
      if (!isRefreshing) {
        isRefreshing = true;
        try {
          const refreshToken = await secureGet(REFRESH_TOKEN_KEY);
          if (refreshToken) {
            const res = await axios.post(`${API_BASE_URL}/auth/refresh`, { refresh_token: refreshToken });
            if (res.data?.access_token) {
              await secureSet(TOKEN_KEY, res.data.access_token);
              if (res.data.refresh_token) {
                await secureSet(REFRESH_TOKEN_KEY, res.data.refresh_token);
              }
              originalRequest.headers.Authorization = `Bearer ${res.data.access_token}`;
              isRefreshing = false;
              return api(originalRequest);
            }
          }
        } catch (_) {
          // Refresh failed — session revoked or expired
        } finally {
          isRefreshing = false;
        }
      }
      if (onUnauthorizedCallback) {
        onUnauthorizedCallback();
      }
    }
    return Promise.reject(error);
  }
);

export default api;
