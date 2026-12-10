import api from './api';

export const regulatoryService = {
  getRecords: async (params = {}) => {
    const response = await api.get('/regulatory', { params });
    return response.data;
  },

  searchRecords: async (query, limit = 20) => {
    const response = await api.get('/regulatory/search', {
      params: { q: query, limit },
    });
    return response.data;
  },

  getTimeline: async (drugIdentifier) => {
    const response = await api.get(`/regulatory/timeline/${drugIdentifier}`);
    return response.data;
  },

  getRecordById: async (id) => {
    const response = await api.get(`/regulatory/${id}`);
    return response.data;
  },
};

export default regulatoryService;
