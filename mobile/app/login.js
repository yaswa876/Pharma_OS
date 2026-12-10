import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing } from '../theme/spacing';
import { validateEmail } from '../utils/validation';
import { useAuthStore } from '../store/authStore';
import { authService } from '../services/authService';

export default function LoginScreen() {
  const router = useRouter();
  const {
    login,
    isLoading,
    error,
    clearError,
    activeSessionConflict,
    confirmContinueOnThisDevice,
    cancelSessionConflict,
    pendingVerificationEmail,
    verifyEmail,
  } = useAuthStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  // Forgot / Reset Password Modal State
  const [forgotModalVisible, setForgotModalVisible] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetStep, setResetStep] = useState('request'); // 'request' | 'confirm'
  const [resetBusy, setResetBusy] = useState(false);
  const [resetFeedback, setResetFeedback] = useState('');

  // Verification code state
  const [verifyCode, setVerifyCode] = useState('');

  const handleSignIn = async () => {
    clearError();
    setStatusMessage('');
    const emErr = validateEmail(email);
    const pwErr = !password ? 'Password is required' : null;
    setEmailError(emErr || '');
    setPasswordError(pwErr || '');
    if (emErr || pwErr) return;

    const result = await login(email.trim(), password);
    if (result.success) {
      router.replace('/(tabs)');
    } else if (result.requires_verification) {
      setStatusMessage(result.message || 'Please verify your email address.');
    }
  };

  const handleContinueHere = async (terminateOthers) => {
    const result = await confirmContinueOnThisDevice(terminateOthers);
    if (result.success) {
      router.replace('/(tabs)');
    }
  };

  const handleRequestReset = async () => {
    const emErr = validateEmail(resetEmail);
    if (emErr) {
      setResetFeedback(emErr);
      return;
    }
    setResetBusy(true);
    setResetFeedback('');
    try {
      const res = await authService.forgotPassword(resetEmail.trim());
      setResetFeedback(res.message || 'Reset code dispatched.');
      setResetStep('confirm');
    } catch (err) {
      setResetFeedback(err?.response?.data?.detail || 'Unable to process password reset request.');
    } finally {
      setResetBusy(false);
    }
  };

  const handleConfirmReset = async () => {
    if (!resetCode.trim() || newPassword.length < 8) {
      setResetFeedback('Enter the 6-digit code and a new password (at least 8 characters).');
      return;
    }
    setResetBusy(true);
    setResetFeedback('');
    try {
      const res = await authService.resetPassword(resetEmail.trim(), resetCode.trim(), newPassword);
      setForgotModalVisible(false);
      setResetStep('request');
      setResetCode('');
      setNewPassword('');
      setStatusMessage(res.message || 'Password reset successfully. You can now sign in.');
    } catch (err) {
      setResetFeedback(err?.response?.data?.detail || 'Invalid or expired reset code.');
    } finally {
      setResetBusy(false);
    }
  };

  const handleVerifyEmail = async () => {
    if (!pendingVerificationEmail || !verifyCode.trim()) return;
    const res = await verifyEmail(pendingVerificationEmail, verifyCode.trim());
    if (res.success) {
      setVerifyCode('');
      router.replace('/(tabs)');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.card}>
            {/* Header */}
            <View style={styles.header}>
              <View style={styles.logoBadge}>
                <Ionicons name="leaf-outline" size={26} color={colors.primaryDark} />
              </View>
              <Text style={styles.title}>Sign in to PharmaOS</Text>
              <Text style={styles.subtitle}>Access your synchronized research workspace across devices</Text>
            </View>

            {/* Error Banner */}
            {error ? (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle" size={18} color={colors.error} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            {statusMessage ? (
              <View style={styles.statusBanner}>
                <Ionicons name="checkmark-circle" size={18} color={colors.success} />
                <Text style={styles.statusText}>{statusMessage}</Text>
              </View>
            ) : null}

            {/* Email Verification Prompt if required */}
            {pendingVerificationEmail ? (
              <View style={styles.verifyBox}>
                <Text style={styles.verifyTitle}>Verify {pendingVerificationEmail}</Text>
                <TextInput
                  style={styles.verifyInput}
                  value={verifyCode}
                  onChangeText={setVerifyCode}
                  placeholder="Enter 6-digit verification code"
                  placeholderTextColor={colors.textSecondary}
                  keyboardType="number-pad"
                />
                <TouchableOpacity style={styles.signInButton} onPress={handleVerifyEmail} disabled={isLoading}>
                  <Text style={styles.signInBtnText}>Verify Email & Continue</Text>
                </TouchableOpacity>
              </View>
            ) : null}

            {/* Form */}
            <View style={styles.form}>
              <Text style={styles.inputLabel}>Email Address</Text>
              <View style={[styles.inputWrapper, emailError && styles.inputErrorBorder]}>
                <Ionicons name="mail-outline" size={18} color={colors.textSecondary} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  value={email}
                  onChangeText={(text) => {
                    setEmail(text);
                    if (emailError) setEmailError('');
                    if (error) clearError();
                  }}
                  placeholder="researcher@organization.org"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>
              {emailError ? <Text style={styles.fieldError}>{emailError}</Text> : null}

              <Text style={[styles.inputLabel, { marginTop: spacing.md }]}>Password</Text>
              <View style={[styles.inputWrapper, passwordError && styles.inputErrorBorder]}>
                <Ionicons name="lock-closed-outline" size={18} color={colors.textSecondary} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  value={password}
                  onChangeText={(text) => {
                    setPassword(text);
                    if (passwordError) setPasswordError('');
                    if (error) clearError();
                  }}
                  placeholder="Enter your password"
                  placeholderTextColor={colors.textMuted}
                  secureTextEntry={!showPassword}
                  onSubmitEditing={handleSignIn}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  style={styles.eyeBtn}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={colors.textSecondary}
                  />
                </TouchableOpacity>
              </View>
              {passwordError ? <Text style={styles.fieldError}>{passwordError}</Text> : null}

              <TouchableOpacity
                onPress={() => {
                  setResetEmail(email);
                  setResetFeedback('');
                  setResetStep('request');
                  setForgotModalVisible(true);
                }}
                style={styles.forgotBtn}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              >
                <Text style={styles.forgotText}>Forgot Password?</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.signInButton, isLoading && { opacity: 0.7 }]}
                onPress={handleSignIn}
                disabled={isLoading}
                activeOpacity={0.85}
              >
                {isLoading ? (
                  <ActivityIndicator color={colors.white} />
                ) : (
                  <Text style={styles.signInBtnText}>Sign In</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.signupLink}
                onPress={() => router.push('/signup')}
                activeOpacity={0.7}
              >
                <Text style={styles.signupText}>
                  Don’t have an account? <Text style={styles.signupHighlight}>Register Account</Text>
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Multi-Device Active Session Conflict Modal */}
      <Modal
        visible={Boolean(activeSessionConflict)}
        transparent
        animationType="fade"
        onRequestClose={cancelSessionConflict}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalIconCircle}>
              <Ionicons name="phone-portrait-outline" size={26} color={colors.primaryDark} />
            </View>
            <Text style={styles.modalTitle}>Active Session Detected</Text>
            <Text style={styles.modalBody}>
              {activeSessionConflict?.message || 'Your account is currently active on another device.'}
            </Text>

            <View style={styles.sessionListBox}>
              {(activeSessionConflict?.sessions || []).map((s) => (
                <View key={s.id} style={styles.sessionItem}>
                  <Ionicons
                    name={s.platform === 'android' || s.platform === 'ios' ? 'phone-portrait' : 'desktop-outline'}
                    size={16}
                    color={colors.primary}
                  />
                  <View style={{ marginLeft: 10, flex: 1 }}>
                    <Text style={styles.sessionDevice}>{s.device_name}</Text>
                    <Text style={styles.sessionMeta}>
                      {String(s.platform || '').toUpperCase()} • Active recently
                    </Text>
                  </View>
                </View>
              ))}
            </View>

            <TouchableOpacity
              style={styles.modalPrimaryBtn}
              onPress={() => handleContinueHere(false)}
              disabled={isLoading}
            >
              {isLoading ? (
                <ActivityIndicator color={colors.white} />
              ) : (
                <Text style={styles.modalPrimaryText}>Continue on This Device</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalSecondaryBtn}
              onPress={() => handleContinueHere(true)}
              disabled={isLoading}
            >
              <Text style={styles.modalSecondaryText}>Sign Out Other Devices & Continue</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.modalCancelBtn} onPress={cancelSessionConflict} disabled={isLoading}>
              <Text style={styles.modalCancelText}>Return to Previous Device</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Forgot / Reset Password Modal */}
      <Modal
        visible={forgotModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setForgotModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Reset Password</Text>
            <Text style={styles.modalBody}>
              {resetStep === 'request'
                ? 'Enter your account email to receive a 6-digit password reset code.'
                : 'Enter the 6-digit code sent to your email and choose a new password.'}
            </Text>

            {resetFeedback ? <Text style={styles.resetFeedback}>{resetFeedback}</Text> : null}

            <View style={[styles.inputWrapper, { marginBottom: spacing.sm }]}>
              <TextInput
                style={styles.input}
                value={resetEmail}
                onChangeText={setResetEmail}
                placeholder="Account email address"
                placeholderTextColor={colors.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>

            {resetStep === 'confirm' ? (
              <>
                <View style={[styles.inputWrapper, { marginBottom: spacing.sm }]}>
                  <TextInput
                    style={styles.input}
                    value={resetCode}
                    onChangeText={setResetCode}
                    placeholder="6-digit reset code"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="number-pad"
                  />
                </View>
                <View style={[styles.inputWrapper, { marginBottom: spacing.md }]}>
                  <TextInput
                    style={styles.input}
                    value={newPassword}
                    onChangeText={setNewPassword}
                    placeholder="New password (min 8 characters)"
                    placeholderTextColor={colors.textMuted}
                    secureTextEntry
                  />
                </View>
              </>
            ) : null}

            <TouchableOpacity
              style={styles.modalPrimaryBtn}
              onPress={resetStep === 'request' ? handleRequestReset : handleConfirmReset}
              disabled={resetBusy}
            >
              {resetBusy ? (
                <ActivityIndicator color={colors.white} />
              ) : (
                <Text style={styles.modalPrimaryText}>
                  {resetStep === 'request' ? 'Send Reset Code' : 'Update Password'}
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setForgotModalVisible(false)}>
              <Text style={styles.modalCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: colors.card,
    borderRadius: spacing.radiusLarge,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
    ...spacing.shadowCard,
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  logoBadge: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: colors.primaryLight,
    borderWidth: 1,
    borderColor: colors.secondary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  title: {
    ...typography.h2,
    color: colors.textPrimary,
    fontWeight: '800',
  },
  subtitle: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 6,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.errorLight,
    borderWidth: 1,
    borderColor: '#EBCACA',
    padding: spacing.md,
    borderRadius: spacing.radiusSmall,
    marginBottom: spacing.md,
  },
  errorText: {
    ...typography.bodySmall,
    color: colors.error,
    marginLeft: 8,
    flex: 1,
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.successLight,
    borderWidth: 1,
    borderColor: colors.secondary,
    padding: spacing.md,
    borderRadius: spacing.radiusSmall,
    marginBottom: spacing.md,
  },
  statusText: {
    ...typography.bodySmall,
    color: colors.primaryDark,
    marginLeft: 8,
    flex: 1,
  },
  verifyBox: {
    backgroundColor: colors.secondaryBackground,
    padding: spacing.md,
    borderRadius: spacing.radiusMedium,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  verifyTitle: {
    ...typography.bodySmall,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 8,
  },
  verifyInput: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: spacing.radiusSmall,
    paddingHorizontal: 12,
    height: 46,
    color: colors.textPrimary,
    marginBottom: 10,
  },
  form: {
    width: '100%',
  },
  inputLabel: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.textPrimary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    borderRadius: spacing.radiusSmall,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    height: 50,
  },
  inputErrorBorder: {
    borderColor: colors.error,
  },
  inputIcon: {
    marginRight: spacing.sm,
  },
  input: {
    flex: 1,
    ...typography.bodyMedium,
    color: colors.textPrimary,
  },
  eyeBtn: {
    padding: 6,
  },
  fieldError: {
    ...typography.caption,
    color: colors.error,
    marginTop: 4,
  },
  forgotBtn: {
    alignSelf: 'flex-end',
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
    paddingVertical: 4,
  },
  forgotText: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '700',
  },
  signInButton: {
    backgroundColor: colors.primary,
    borderRadius: spacing.radiusMedium,
    height: 52,
    justifyContent: 'center',
    alignItems: 'center',
    ...spacing.shadowFloating,
  },
  signInBtnText: {
    ...typography.button,
    color: colors.white,
    fontSize: 16,
    fontWeight: '700',
  },
  signupLink: {
    alignItems: 'center',
    marginTop: spacing.lg,
    paddingVertical: 8,
  },
  signupText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  signupHighlight: {
    color: colors.primaryDark,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(37,56,44,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: colors.card,
    borderRadius: spacing.radiusLarge,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modalIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    marginBottom: spacing.md,
  },
  modalTitle: {
    ...typography.h3,
    color: colors.textPrimary,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 8,
  },
  modalBody: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.md,
    lineHeight: 20,
  },
  sessionListBox: {
    backgroundColor: colors.secondaryBackground,
    borderRadius: spacing.radiusSmall,
    padding: spacing.sm,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sessionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 6,
  },
  sessionDevice: {
    ...typography.bodySmall,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  sessionMeta: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  modalPrimaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: spacing.radiusMedium,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  modalPrimaryText: {
    ...typography.button,
    color: colors.white,
    fontWeight: '700',
  },
  modalSecondaryBtn: {
    backgroundColor: colors.primaryLight,
    borderRadius: spacing.radiusMedium,
    height: 46,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.secondary,
  },
  modalSecondaryText: {
    ...typography.bodySmall,
    color: colors.primaryDark,
    fontWeight: '700',
  },
  modalCancelBtn: {
    height: 42,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCancelText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  resetFeedback: {
    ...typography.caption,
    color: colors.primaryDark,
    backgroundColor: colors.primaryLight,
    padding: 10,
    borderRadius: 8,
    marginBottom: spacing.sm,
  },
});
