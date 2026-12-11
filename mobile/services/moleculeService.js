import api from './api';

export const moleculeService = {
  analyzeMolecule: async (data) => {
    const response = await api.post('/molecule/analyze', data);
    return response.data;
  },

  getStructure: async (data) => {
    const response = await api.post('/molecule/structure', data);
    return response.data;
  },

  getHistory: async (limit = 30) => {
    const response = await api.get('/molecule/history', { params: { limit } });
    return response.data;
  },

  getDrugMolecule: async (drugId) => {
    const response = await api.get(`/molecule/${drugId}`);
    return response.data;
  },
};

export default moleculeService;
