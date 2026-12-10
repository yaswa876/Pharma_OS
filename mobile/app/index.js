import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Polygon, Line } from 'react-native-svg';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing } from '../theme/spacing';
import { useAuthStore } from '../store/authStore';

const isWeb = Platform.OS === 'web';

export default function SplashScreen() {
  const router = useRouter();
  const { isAuthenticated } = useAuthStore();
  const fadeAnim = useRef(new Animated.Value(isWeb ? 1 : 0)).current;
  const slideAnim = useRef(new Animated.Value(isWeb ? 0 : 24)).current;

  useEffect(() => {
    if (!isWeb) {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 750,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, []);

  const handleGetStarted = () => {
    if (isAuthenticated) {
      router.replace('/(tabs)');
    } else {
      router.replace('/login');
    }
  };

  const ContentWrapper = isWeb ? View : Animated.View;
  const contentStyle = isWeb
    ? styles.content
    : [styles.content, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }];

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.outerCenter}>
        <ContentWrapper style={contentStyle}>
          {/* Pastel-Green Molecular Illustration */}
          <View style={styles.illustrationWrapper}>
            <Svg width={240} height={200} viewBox="0 0 240 200">
              <Polygon
                points="120,40 180,75 180,145 120,180 60,145 60,75"
                stroke="#527A60"
                strokeWidth="2.5"
                fill="#DDEDE0"
                fillOpacity="0.65"
              />
              <Circle cx="120" cy="110" r="38" stroke="#294B3A" strokeWidth="1.8" strokeDasharray="6,4" fill="none" />
              <Line x1="180" y1="75" x2="215" y2="55" stroke="#527A60" strokeWidth="2.5" />
              <Circle cx="215" cy="55" r="9" fill="#4F8A62" />
              <Line x1="180" y1="145" x2="215" y2="165" stroke="#527A60" strokeWidth="2.5" />
              <Circle cx="215" cy="165" r="11" fill="#294B3A" />
              <Line x1="120" y1="180" x2="120" y2="195" stroke="#527A60" strokeWidth="2" />
              <Line x1="60" y1="145" x2="25" y2="165" stroke="#527A60" strokeWidth="2.5" />
              <Circle cx="25" cy="165" r="10" fill="#7CA389" />
              <Line x1="60" y1="75" x2="25" y2="55" stroke="#527A60" strokeWidth="2.5" />
              <Circle cx="25" cy="55" r="8" fill="#527A60" />
              <Circle cx="120" cy="110" r="14" fill="#294B3A" />
              <Circle cx="120" cy="110" r="6" fill="#FFFFFF" />
            </Svg>
          </View>

          {/* Branding */}
          <View style={styles.textSection}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>PHARMACEUTICAL RESEARCH OS</Text>
            </View>
            <Text style={styles.brandTitle}>PharmaOS</Text>
            <Text style={styles.tagline}>AI-Powered Drug Intelligence</Text>
            <Text style={styles.description}>
              Minimal, Evidence-Grounded Clinical &amp; Molecular Research Workspace
            </Text>
          </View>

          {/* Actions */}
          <View style={styles.bottomSection}>
            <TouchableOpacity
              style={styles.getStartedButton}
              onPress={handleGetStarted}
              activeOpacity={0.85}
            >
              <Text style={styles.getStartedText}>
                {isAuthenticated ? 'Open Workspace' : 'Get Started'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.signInLink}
              onPress={() => router.replace('/signup')}
              activeOpacity={0.7}
            >
              <Text style={styles.signInText}>
                New to PharmaOS?{' '}
                <Text style={styles.signInHighlight}>Create Account</Text>
              </Text>
            </TouchableOpacity>
          </View>
        </ContentWrapper>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  outerCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    width: '100%',
    maxWidth: 480,
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xl,
  },
  illustrationWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.xl,
  },
  textSection: {
    alignItems: 'center',
    marginVertical: spacing.md,
  },
  badge: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.secondary,
    marginBottom: spacing.md,
  },
  badgeText: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '700',
    letterSpacing: 1,
  },
  brandTitle: {
    ...typography.h1,
    fontSize: 40,
    lineHeight: 46,
    color: colors.textPrimary,
    fontWeight: '800',
    letterSpacing: -1,
  },
  tagline: {
    ...typography.h3,
    color: colors.primary,
    marginTop: 6,
    fontWeight: '600',
  },
  description: {
    ...typography.bodyMedium,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.sm,
    lineHeight: 22,
    maxWidth: 320,
  },
  bottomSection: {
    width: '100%',
    marginBottom: spacing.base,
  },
  getStartedButton: {
    backgroundColor: colors.primary,
    borderRadius: spacing.radiusMedium,
    height: 54,
    justifyContent: 'center',
    alignItems: 'center',
    ...spacing.shadowFloating,
  },
  getStartedText: {
    ...typography.button,
    color: colors.white,
    fontSize: 16,
    fontWeight: '700',
  },
  signInLink: {
    marginTop: spacing.base,
    paddingVertical: 8,
    alignItems: 'center',
  },
  signInText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  signInHighlight: {
    color: colors.primaryDark,
    fontWeight: '700',
  },
});
