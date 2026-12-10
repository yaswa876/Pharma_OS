import api from './api';

export const trialService = {
  getTrials: async (params = {}) => {
    const response = await api.get('/trials', { params });
    return response.data;
  },

  searchTrials: async (params = {}) => {
    const response = await api.get('/trials/search', { params });
    return response.data;
  },

  getTrialById: async (id) => {
    const response = await api.get(`/trials/${id}`);
    return response.data;
  },

  getTrialRelatedDrugs: async (id) => {
    const response = await api.get(`/trials/${id}/related-drugs`);
    return response.data;
  },

  saveTrial: async (id) => {
    const response = await api.post(`/trials/${id}/save`);
    return response.data;
  },
};

export default trialService;
