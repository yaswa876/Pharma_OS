import api from './api';

export const assistantService = {
  sendMessage: async (message, conversationId = null) => {
    const response = await api.post('/assistant/chat', {
      message,
      conversation_id: conversationId,
    });
    return response.data;
  },

  getHistory: async () => {
    const response = await api.get('/assistant/history');
    return response.data;
  },

  clearHistory: async () => {
    const response = await api.delete('/assistant/history');
    return response.data;
  },
};

export default assistantService;
