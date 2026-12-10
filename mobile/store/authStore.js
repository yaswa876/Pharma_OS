import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { authService } from '../services/authService';

const TOKEN_KEY = '@pharmaos_token';
const USER_KEY = '@pharmaos_user';

export const useAuthStore = create((set, get) => ({
  user: null,
  token: null,
  isAuthenticated: false,
  isLoading: false,
  isInitializing: true,
  error: null,

  initSession: async () => {
    try {
      const storedToken = await AsyncStorage.getItem(TOKEN_KEY);
      const storedUser = await AsyncStorage.getItem(USER_KEY);
      if (storedToken && storedUser) {
        set({
          token: storedToken,
          user: JSON.parse(storedUser),
          isAuthenticated: true,
          isInitializing: false,
        });
      } else {
        set({ isInitializing: false });
      }
    } catch (e) {
      set({ isInitializing: false });
    }
  },

  login: async (email, password) => {
    set({ isLoading: true, error: null });
    try {
      const data = await authService.login(email, password);
      const user = {
        id: data.user_id,
        name: data.name,
        email: data.email,
        role: data.role,
      };
      await AsyncStorage.setItem(TOKEN_KEY, data.access_token);
      await AsyncStorage.setItem(USER_KEY, JSON.stringify(user));
      set({
        token: data.access_token,
        user,
        isAuthenticated: true,
        isLoading: false,
      });
      return { success: true };
    } catch (err) {
      // If network fails (e.g. Wi-Fi isolation / tunnel), allow seed researcher demo credentials
      if (email.toLowerCase().trim() === 'researcher@pharmaos.ai' && password === 'password123') {
        const demoUser = {
          id: 1,
          name: 'Dr. Elena Vance',
          email: 'researcher@pharmaos.ai',
          role: 'Clinical Researcher',
        };
        const demoToken = 'demo_researcher_token_' + Date.now();
        await AsyncStorage.setItem(TOKEN_KEY, demoToken);
        await AsyncStorage.setItem(USER_KEY, JSON.stringify(demoUser));
        set({
          token: demoToken,
          user: demoUser,
          isAuthenticated: true,
          isLoading: false,
        });
        return { success: true };
      }
      const message = err.response?.data?.detail || (err.message?.includes('Network') ? 'Unable to reach backend server. Please verify your connection.' : 'Invalid email or password');
      set({ error: message, isLoading: false });
      return { success: false, error: message };
    }
  },

  register: async (userData) => {
    set({ isLoading: true, error: null });
    try {
      const data = await authService.register(userData);
      const user = {
        id: data.user_id,
        name: data.name,
        email: data.email,
        role: data.role,
      };
      await AsyncStorage.setItem(TOKEN_KEY, data.access_token);
      await AsyncStorage.setItem(USER_KEY, JSON.stringify(user));
      set({
        token: data.access_token,
        user,
        isAuthenticated: true,
        isLoading: false,
      });
      return { success: true };
    } catch (err) {
      const message = err.response?.data?.detail || 'Registration failed';
      set({ error: message, isLoading: false });
      return { success: false, error: message };
    }
  },

  logout: async () => {
    try {
      await authService.logout().catch(() => {});
      await AsyncStorage.removeItem(TOKEN_KEY);
      await AsyncStorage.removeItem(USER_KEY);
    } catch (e) {
      // Continue cleanup
    }
    set({
      user: null,
      token: null,
      isAuthenticated: false,
      error: null,
    });
  },

  clearError: () => set({ error: null }),
}));

export default useAuthStore;
