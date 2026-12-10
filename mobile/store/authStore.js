import { create } from 'zustand';
import { authService } from '../services/authService';
import {
  TOKEN_KEY,
  REFRESH_TOKEN_KEY,
  SESSION_ID_KEY,
  USER_KEY,
  secureGet,
  secureSet,
  secureDelete,
  setUnauthorizedHandler,
} from '../services/api';
import { syncService } from '../services/syncService';

function extractApiError(err, fallback) {
  const detail = err?.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail) && detail[0]?.msg) return detail[0].msg;
  if (err?.message?.includes('Network') || err?.code === 'ERR_NETWORK') {
    return 'Unable to reach the PharmaOS backend server. Check that the backend is running and EXPO_PUBLIC_API_URL is configured.';
  }
  return fallback;
}

export const useAuthStore = create((set, get) => ({
  user: null,
  token: null,
  sessionId: null,
  isAuthenticated: false,
  isLoading: false,
  isInitializing: true,
  error: null,
  pendingVerificationEmail: null,
  activeSessionConflict: null, // { email, password, message, sessions: [] }

  _persistSession: async (data) => {
    const user = {
      id: data.user_id,
      name: data.name,
      email: data.email,
      role: data.role,
      is_verified: data.is_verified !== false,
    };
    await secureSet(TOKEN_KEY, data.access_token);
    if (data.refresh_token) {
      await secureSet(REFRESH_TOKEN_KEY, data.refresh_token);
    }
    if (data.session_id != null) {
      await secureSet(SESSION_ID_KEY, String(data.session_id));
    }
    await secureSet(USER_KEY, JSON.stringify(user));
    syncService.connect(data.access_token);
    set({
      token: data.access_token,
      sessionId: data.session_id || null,
      user,
      isAuthenticated: true,
      isLoading: false,
      error: null,
      activeSessionConflict: null,
      pendingVerificationEmail: null,
    });
  },

  _clearLocalSession: async () => {
    syncService.disconnect();
    await secureDelete(TOKEN_KEY);
    await secureDelete(REFRESH_TOKEN_KEY);
    await secureDelete(SESSION_ID_KEY);
    await secureDelete(USER_KEY);
    set({
      user: null,
      token: null,
      sessionId: null,
      isAuthenticated: false,
      isLoading: false,
      activeSessionConflict: null,
    });
  },

  initSession: async () => {
    setUnauthorizedHandler(() => {
      get()._clearLocalSession();
    });

    try {
      const storedToken = await secureGet(TOKEN_KEY);
      const storedSessionId = await secureGet(SESSION_ID_KEY);
      if (!storedToken) {
        set({ isInitializing: false, isAuthenticated: false });
        return;
      }

      // Verify token & active server-side session against backend (never trust local storage alone)
      const profile = await authService.getMe();
      await secureSet(USER_KEY, JSON.stringify(profile));
      syncService.connect(storedToken);
      set({
        token: storedToken,
        sessionId: storedSessionId ? Number(storedSessionId) : null,
        user: profile,
        isAuthenticated: true,
        isInitializing: false,
      });
    } catch (err) {
      // Only clear session if backend explicitly rejected (401/403); if offline, show unauthenticated safely
      await get()._clearLocalSession();
      set({ isInitializing: false });
    }
  },

  refreshProfile: async () => {
    try {
      const profile = await authService.getMe();
      await secureSet(USER_KEY, JSON.stringify(profile));
      set({ user: profile });
    } catch (_) {}
  },

  updateProfile: async (payload) => {
    set({ isLoading: true, error: null });
    try {
      const updated = await authService.updateMe(payload);
      await secureSet(USER_KEY, JSON.stringify(updated));
      set({ user: updated, isLoading: false });
      return { success: true, user: updated };
    } catch (err) {
      const message = extractApiError(err, 'Failed to update profile.');
      set({ error: message, isLoading: false });
      return { success: false, error: message };
    }
  },

  login: async (email, password, options = {}) => {
    set({ isLoading: true, error: null });
    try {
      const data = await authService.login(email.trim(), password, options);

      if (data.requires_verification) {
        set({
          isLoading: false,
          pendingVerificationEmail: data.email || email.trim(),
          error: null,
        });
        return { success: false, requires_verification: true, message: data.message };
      }

      if (data.active_session_conflict) {
        set({
          isLoading: false,
          activeSessionConflict: {
            email: email.trim(),
            password,
            message: data.message || 'Your account is currently active on another device.',
            sessions: data.active_sessions || [],
          },
        });
        return { success: false, active_session_conflict: true, message: data.message };
      }

      if (!data.access_token) {
        const msg = data.message || 'Authentication failed.';
        set({ error: msg, isLoading: false });
        return { success: false, error: msg };
      }

      await get()._persistSession(data);
      return { success: true };
    } catch (err) {
      const message = extractApiError(err, 'Invalid email or password.');
      set({ error: message, isLoading: false });
      return { success: false, error: message };
    }
  },

  confirmContinueOnThisDevice: async (terminateOthers = false) => {
    const conflict = get().activeSessionConflict;
    if (!conflict) return { success: false, error: 'No pending login conflict.' };
    return get().login(conflict.email, conflict.password, {
      force_login: true,
      terminate_other_sessions: terminateOthers,
    });
  },

  cancelSessionConflict: () => set({ activeSessionConflict: null, error: null }),

  register: async (userData) => {
    set({ isLoading: true, error: null });
    try {
      const data = await authService.register(userData);
      if (data.requires_verification) {
        set({
          isLoading: false,
          pendingVerificationEmail: data.email || userData.email.trim(),
        });
        return { success: true, requires_verification: true, message: data.message };
      }
      if (!data.access_token) {
        const msg = data.message || 'Registration did not return a valid session.';
        set({ error: msg, isLoading: false });
        return { success: false, error: msg };
      }
      await get()._persistSession(data);
      return { success: true };
    } catch (err) {
      const message = extractApiError(err, 'Registration failed. Please check your details.');
      set({ error: message, isLoading: false });
      return { success: false, error: message };
    }
  },

  verifyEmail: async (email, code) => {
    set({ isLoading: true, error: null });
    try {
      const data = await authService.verifyEmail(email, code);
      if (data.access_token) {
        await get()._persistSession(data);
        return { success: true };
      }
      set({ isLoading: false });
      return { success: false, error: data.message || 'Verification failed.' };
    } catch (err) {
      const message = extractApiError(err, 'Invalid or expired verification code.');
      set({ error: message, isLoading: false });
      return { success: false, error: message };
    }
  },

  logout: async () => {
    try {
      await authService.logout().catch(() => {});
    } finally {
      await get()._clearLocalSession();
    }
  },

  clearError: () => set({ error: null }),
}));

export default useAuthStore;
