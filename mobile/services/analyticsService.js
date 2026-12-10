import api from './api';

export const analyticsService = {
  getOverview: async () => {
    const response = await api.get('/analytics/overview');
    return response.data;
  },

  getResearchActivity: async (timeframe = '30D') => {
    const response = await api.get('/analytics/research-activity', {
      params: { timeframe },
    });
    return response.data;
  },

  getTherapeuticAreas: async () => {
    const response = await api.get('/analytics/therapeutic-areas');
    return response.data;
  },

  getTrialPhases: async () => {
    const response = await api.get('/analytics/trial-phases');
    return response.data;
  },

  getRegulatoryActivity: async () => {
    const response = await api.get('/analytics/regulatory-activity');
    return response.data;
  },
};

export default analyticsService;
