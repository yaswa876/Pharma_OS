import api from './api';

export const biomarkerService = {
  getBiomarkers: async (params = {}) => {
    const response = await api.get('/biomarkers', { params });
    return response.data;
  },

  searchBiomarkers: async (query, limit = 20) => {
    const response = await api.get('/biomarkers/search', {
      params: { q: query, limit },
    });
    return response.data;
  },

  getBiomarkerById: async (id) => {
    const response = await api.get(`/biomarkers/${id}`);
    return response.data;
  },

  getBiomarkerDrugs: async (id) => {
    const response = await api.get(`/biomarkers/${id}/drugs`);
    return response.data;
  },

  getBiomarkerTrials: async (id) => {
    const response = await api.get(`/biomarkers/${id}/trials`);
    return response.data;
  },
};

export default biomarkerService;
