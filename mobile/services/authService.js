import api, { getDeviceMetadata } from './api';

export const authService = {
  login: async (email, password, options = {}) => {
    const device = getDeviceMetadata();
    const response = await api.post('/auth/login', {
      email,
      password,
      ...device,
      force_login: Boolean(options.force_login),
      terminate_other_sessions: Boolean(options.terminate_other_sessions),
    });
    return response.data;
  },

  register: async (userData) => {
    const device = getDeviceMetadata();
    const response = await api.post('/auth/register', {
      ...userData,
      ...device,
    });
    return response.data;
  },

  verifyEmail: async (email, code) => {
    const device = getDeviceMetadata();
    const response = await api.post('/auth/verify-email', {
      email,
      code,
      device_name: device.device_name,
      platform: device.platform,
    });
    return response.data;
  },

  resendVerification: async (email) => {
    const response = await api.post('/auth/resend-verification', { email });
    return response.data;
  },

  getMe: async () => {
    const response = await api.get('/auth/me');
    return response.data;
  },

  updateMe: async (payload) => {
    const response = await api.put('/auth/me', payload);
    return response.data;
  },

  changePassword: async (currentPassword, newPassword) => {
    const response = await api.post('/auth/change-password', {
      current_password: currentPassword,
      new_password: newPassword,
    });
    return response.data;
  },

  getSessions: async () => {
    const response = await api.get('/auth/sessions');
    return response.data;
  },

  terminateSession: async (sessionId) => {
    const response = await api.delete(`/auth/sessions/${sessionId}`);
    return response.data;
  },

  terminateOtherSessions: async () => {
    const response = await api.delete('/auth/sessions');
    return response.data;
  },

  forgotPassword: async (email) => {
    const response = await api.post('/auth/forgot-password', { email });
    return response.data;
  },

  resetPassword: async (email, code, newPassword) => {
    const response = await api.post('/auth/reset-password', {
      email,
      code,
      new_password: newPassword,
    });
    return response.data;
  },

  logout: async () => {
    const response = await api.post('/auth/logout');
    return response.data;
  },
};

export default authService;
