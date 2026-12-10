import api from './api';

export const drugService = {
  getDrugs: async (params = {}) => {
    const response = await api.get('/drugs', { params });
    return response.data;
  },

  searchDrugs: async (query, limit = 20) => {
    const response = await api.get('/drugs/search', {
      params: { q: query, limit },
    });
    return response.data;
  },

  getDrugById: async (id) => {
    const response = await api.get(`/drugs/${id}`);
    return response.data;
  },

  getDrugTrials: async (id) => {
    const response = await api.get(`/drugs/${id}/trials`);
    return response.data;
  },

  getDrugRegulatory: async (id) => {
    const response = await api.get(`/drugs/${id}/regulatory`);
    return response.data;
  },

  createDrug: async (drugData) => {
    const response = await api.post('/drugs', drugData);
    return response.data;
  },

  updateDrug: async (id, drugData) => {
    const response = await api.put(`/drugs/${id}`, drugData);
    return response.data;
  },

  deleteDrug: async (id) => {
    const response = await api.delete(`/drugs/${id}`);
    return response.data;
  },
};

export default drugService;
