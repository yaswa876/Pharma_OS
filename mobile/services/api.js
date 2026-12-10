import axios from 'axios';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

// Determine default host based on platform
const FALLBACK_LAN_IP = '172.23.24.246';

const getDefaultBaseUrl = () => {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }
  // If running on Web / Desktop localhost
  if (Platform.OS === 'web') {
    return 'http://127.0.0.1:8000/api';
  }
  // If running via Expo Go on physical device, auto-extract host IP from Metro connection
  const debuggerHost = Constants.expoConfig?.hostUri || Constants.manifest2?.extra?.expoClient?.hostUri;
  if (debuggerHost) {
    const ip = debuggerHost.split(':')[0];
    if (ip && ip !== 'localhost' && ip !== '127.0.0.1' && !ip.includes('exp.direct') && !ip.includes('ngrok')) {
      return `http://${ip}:8000/api`;
    }
    // If tunnel mode, fall back to computer's LAN IP
    return `http://${FALLBACK_LAN_IP}:8000/api`;
  }
  // Android Emulator maps host machine to 10.0.2.2
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:8000/api';
  }
  return 'http://127.0.0.1:8000/api';
};

export const API_BASE_URL = getDefaultBaseUrl();

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

// Interceptor to inject JWT Authorization token
api.interceptors.request.use(
  async (config) => {
    try {
      const token = await AsyncStorage.getItem('@pharmaos_token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch (e) {
      // Fallback
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Interceptor for uniform error parsing
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Unauthorized or expired token
    }
    return Promise.reject(error);
  }
);

export default api;
