import { create } from 'zustand';
import { searchHistoryService } from '../services/searchHistoryService';

export const useAppStore = create((set, get) => ({
  recentSearches: [],
  isQuickActionOpen: false,
  syncVersion: 0,
  lastSyncEvent: null,

  bumpSync: (eventName) =>
    set((state) => ({
      syncVersion: state.syncVersion + 1,
      lastSyncEvent: eventName || 'sync',
    })),

  loadSearchHistory: async () => {
    try {
      const rows = await searchHistoryService.getHistory();
      set({ recentSearches: (rows || []).map((r) => r.query) });
    } catch (_) {
      // Keep current state when unauthenticated or offline
    }
  },

  addRecentSearch: async (term, category = 'All') => {
    if (!term || !term.trim()) return;
    const clean = term.trim();
    const current = get().recentSearches.filter((item) => item.toLowerCase() !== clean.toLowerCase());
    set({ recentSearches: [clean, ...current].slice(0, 15) });
    try {
      await searchHistoryService.addQuery(clean, category);
    } catch (_) {}
  },

  clearRecentSearches: async () => {
    set({ recentSearches: [] });
    try {
      await searchHistoryService.clearHistory();
    } catch (_) {}
  },

  openQuickAction: () => set({ isQuickActionOpen: true }),
  closeQuickAction: () => set({ isQuickActionOpen: false }),
}));

export default useAppStore;
