import api from './api';

export const searchHistoryService = {
  getHistory: async () => {
    const response = await api.get('/search-history');
    return response.data;
  },

  addQuery: async (query, category = 'All') => {
    const response = await api.post('/search-history', { query, category });
    return response.data;
  },

  clearHistory: async () => {
    const response = await api.delete('/search-history');
    return response.data;
  },
};

export default searchHistoryService;

