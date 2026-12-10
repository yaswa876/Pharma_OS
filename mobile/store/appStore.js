import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SEARCH_HISTORY_KEY = '@pharmaos_search_history';

export const useAppStore = create((set, get) => ({
  recentSearches: ['Pembrolizumab', 'KRAS G12C', 'Metformin', 'Lung Cancer', 'BRCA1'],
  isQuickActionOpen: false,

  loadSearchHistory: async () => {
    try {
      const data = await AsyncStorage.getItem(SEARCH_HISTORY_KEY);
      if (data) {
        set({ recentSearches: JSON.parse(data) });
      }
    } catch (e) {}
  },

  addRecentSearch: async (term) => {
    if (!term || !term.trim()) return;
    const clean = term.trim();
    const current = get().recentSearches.filter((item) => item.toLowerCase() !== clean.toLowerCase());
    const updated = [clean, ...current].slice(0, 8);
    set({ recentSearches: updated });
    try {
      await AsyncStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(updated));
    } catch (e) {}
  },

  clearRecentSearches: async () => {
    set({ recentSearches: [] });
    try {
      await AsyncStorage.removeItem(SEARCH_HISTORY_KEY);
    } catch (e) {}
  },

  openQuickAction: () => set({ isQuickActionOpen: true }),
  closeQuickAction: () => set({ isQuickActionOpen: false }),
}));

export default useAppStore;
