import React, { useEffect } from 'react';
import { Platform, LogBox, View, ActivityIndicator } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { PaperProvider, MD3LightTheme as DefaultTheme } from 'react-native-paper';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { colors } from '../theme/colors';
import { useAuthStore } from '../store/authStore';
import { useAppStore } from '../store/appStore';
import { syncService } from '../services/syncService';
import { QuickActionModal } from '../components/QuickActionModal';

LogBox.ignoreLogs([
  'Unknown event handler property',
  'onStartShouldSetResponder',
]);

if (Platform.OS === 'web' && typeof window !== 'undefined') {
  const origError = console.error;
  console.error = (...args) => {
    if (typeof args[0] === 'string' && args[0].includes('onStartShouldSetResponder')) {
      return;
    }
    origError(...args);
  };
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 2,
      retry: 1,
    },
  },
});

const theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.primary,
    secondary: colors.primaryDark,
    background: colors.background,
    surface: colors.card,
    error: colors.error,
  },
};

const PUBLIC_ROUTES = new Set(['', 'index', 'login', 'signup']);

export default function RootLayout() {
  const router = useRouter();
  const segments = useSegments();
  const { initSession, isAuthenticated, isInitializing, refreshProfile, _clearLocalSession } = useAuthStore();
  const { bumpSync, loadSearchHistory } = useAppStore();

  useEffect(() => {
    initSession();
  }, []);

  // Subscribe to real-time WebSocket cross-device sync events
  useEffect(() => {
    const unsub = syncService.subscribe((event) => {
      if (event === 'session_revoked') {
        _clearLocalSession().then(() => router.replace('/login'));
        return;
      }
      if (event === 'profile_updated') {
        refreshProfile();
      }
      if (event === 'search_history_updated') {
        loadSearchHistory();
      }
      if (['saved_updated', 'reports_updated', 'cohorts_updated', 'assistant_updated', 'sessions_updated'].includes(event)) {
        bumpSync(event);
        queryClient.invalidateQueries();
      }
    });
    return unsub;
  }, []);

  // Protect authenticated screens from unauthenticated access
  useEffect(() => {
    if (isInitializing) return;
    const topSegment = segments[0] || '';
    const isPublic = PUBLIC_ROUTES.has(topSegment);
    if (!isAuthenticated && !isPublic) {
      router.replace('/login');
    }
  }, [isAuthenticated, isInitializing, segments]);

  if (isInitializing) {
    return (
      <SafeAreaProvider>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <PaperProvider theme={theme}>
          <StatusBar style="dark" />
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: colors.background },
              headerTintColor: colors.textPrimary,
              headerTitleStyle: { fontWeight: '700' },
              contentStyle: { backgroundColor: colors.background },
              headerShadowVisible: false,
            }}
          >
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen name="login" options={{ headerShown: false }} />
            <Stack.Screen name="signup" options={{ headerShown: false }} />
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="sessions/index" options={{ title: 'Active Sessions' }} />
            <Stack.Screen name="drugs/index" options={{ title: 'Drug Intelligence' }} />
            <Stack.Screen name="drugs/[id]" options={{ title: 'Drug Dossier' }} />
            <Stack.Screen name="trials/index" options={{ title: 'Clinical Trials' }} />
            <Stack.Screen name="trials/[id]" options={{ title: 'Trial Details' }} />
            <Stack.Screen name="biomarkers/index" options={{ title: 'Biomarker Registry' }} />
            <Stack.Screen name="biomarkers/[id]" options={{ title: 'Biomarker Intelligence' }} />
            <Stack.Screen name="regulatory/index" options={{ title: 'Regulatory Intelligence' }} />
            <Stack.Screen name="molecule/index" options={{ title: 'Molecule Analyzer' }} />
            <Stack.Screen name="stratification/index" options={{ title: 'Patient Stratification' }} />
            <Stack.Screen name="assistant/index" options={{ title: 'PharmaOS Assistant' }} />
            <Stack.Screen name="reports/index" options={{ title: 'Dossier Reports' }} />
            <Stack.Screen name="saved/index" options={{ title: 'Saved Intelligence' }} />
          </Stack>
          <QuickActionModal />
        </PaperProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
