import api from './api';

export const stratificationService = {
  generateCohort: async (criteria) => {
    const response = await api.post('/stratification/generate', criteria);
    return response.data;
  },

  getHistory: async () => {
    const response = await api.get('/stratification/history');
    return response.data;
  },
};

export default stratificationService;
