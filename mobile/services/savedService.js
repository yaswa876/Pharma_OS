import api from './api';

export const savedService = {
  getSavedItems: async (itemType = 'all') => {
    const response = await api.get('/saved', {
      params: { item_type: itemType },
    });
    return response.data;
  },

  saveItem: async (itemData) => {
    const response = await api.post('/saved', itemData);
    return response.data;
  },

  deleteSavedItem: async (itemId, itemType = null) => {
    const response = await api.delete(`/saved/${itemId}`, {
      params: { item_type: itemType },
    });
    return response.data;
  },
};

export default savedService;
