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
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing } from '../theme/spacing';
import { validateEmail, validatePassword, validateName } from '../utils/validation';
import { useAuthStore } from '../store/authStore';

const ROLES = [
  'Researcher',
  'Clinical Researcher',
  'Pharmaceutical Analyst',
  'Biotechnology Professional',
];

export default function SignupScreen() {
  const router = useRouter();
  const { register, verifyEmail, pendingVerificationEmail, isLoading, error, clearError } = useAuthStore();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState(ROLES[0]);
  const [showRoleDropdown, setShowRoleDropdown] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [nameError, setNameError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [confirmError, setConfirmError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [verifyCode, setVerifyCode] = useState('');

  const handleSignup = async () => {
    clearError();
    setInfoMessage('');
    const nmErr = validateName(name);
    const emErr = validateEmail(email);
    const pwErr = validatePassword(password);
    const cfErr = password !== confirmPassword ? 'Passwords do not match' : '';

    setNameError(nmErr || '');
    setEmailError(emErr || '');
    setPasswordError(pwErr || '');
    setConfirmError(cfErr);

    if (nmErr || emErr || pwErr || cfErr) return;

    const result = await register({
      name: name.trim(),
      email: email.trim(),
      password,
      confirm_password: confirmPassword,
      role,
    });

    if (result.success && result.requires_verification) {
      setInfoMessage(result.message || 'Please check your email for the 6-digit verification code.');
    } else if (result.success) {
      router.replace('/(tabs)');
    }
  };

  const handleVerify = async () => {
    if (!pendingVerificationEmail || !verifyCode.trim()) return;
    const res = await verifyEmail(pendingVerificationEmail, verifyCode.trim());
    if (res.success) {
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
              <TouchableOpacity
                style={styles.backBtn}
                onPress={() => (router.canGoBack() ? router.back() : router.replace('/login'))}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="arrow-back" size={20} color={colors.textPrimary} />
              </TouchableOpacity>
              <Text style={styles.title}>Create Account</Text>
              <Text style={styles.subtitle}>
                Register with any valid email domain to synchronize your research across devices
              </Text>
            </View>

            {/* Error Banner */}
            {error ? (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle" size={18} color={colors.error} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            {infoMessage ? (
              <View style={styles.infoBanner}>
                <Ionicons name="mail-open-outline" size={18} color={colors.primaryDark} />
                <Text style={styles.infoText}>{infoMessage}</Text>
              </View>
            ) : null}

            {/* Email Verification Step when enabled */}
            {pendingVerificationEmail ? (
              <View style={styles.form}>
                <Text style={styles.inputLabel}>Verification Code ({pendingVerificationEmail})</Text>
                <View style={styles.inputWrapper}>
                  <Ionicons name="key-outline" size={18} color={colors.textSecondary} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    value={verifyCode}
                    onChangeText={setVerifyCode}
                    placeholder="Enter 6-digit code"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="number-pad"
                  />
                </View>
                <TouchableOpacity
                  style={[styles.signUpButton, { marginTop: spacing.md }]}
                  onPress={handleVerify}
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <ActivityIndicator color={colors.white} />
                  ) : (
                    <Text style={styles.signUpBtnText}>Verify Email & Sign In</Text>
                  )}
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.form}>
                {/* Full Name */}
                <Text style={styles.inputLabel}>Full Name</Text>
                <View style={[styles.inputWrapper, nameError && styles.inputErrorBorder]}>
                  <Ionicons name="person-outline" size={18} color={colors.textSecondary} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    value={name}
                    onChangeText={(text) => {
                      setName(text);
                      if (nameError) setNameError('');
                    }}
                    placeholder="Dr. Jane Smith"
                    placeholderTextColor={colors.textMuted}
                  />
                </View>
                {nameError ? <Text style={styles.fieldError}>{nameError}</Text> : null}

                {/* Email */}
                <Text style={[styles.inputLabel, { marginTop: spacing.md }]}>Email Address</Text>
                <View style={[styles.inputWrapper, emailError && styles.inputErrorBorder]}>
                  <Ionicons name="mail-outline" size={18} color={colors.textSecondary} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    value={email}
                    onChangeText={(text) => {
                      setEmail(text);
                      if (emailError) setEmailError('');
                    }}
                    placeholder="name@university.edu"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>
                {emailError ? <Text style={styles.fieldError}>{emailError}</Text> : null}

                {/* Role Picker */}
                <Text style={[styles.inputLabel, { marginTop: spacing.md }]}>Professional Role</Text>
                <TouchableOpacity
                  style={styles.inputWrapper}
                  onPress={() => setShowRoleDropdown(!showRoleDropdown)}
                  activeOpacity={0.8}
                >
                  <Ionicons name="briefcase-outline" size={18} color={colors.primary} style={styles.inputIcon} />
                  <Text style={styles.roleValue}>{role}</Text>
                  <Ionicons
                    name={showRoleDropdown ? 'chevron-up' : 'chevron-down'}
                    size={18}
                    color={colors.textSecondary}
                  />
                </TouchableOpacity>

                {showRoleDropdown ? (
                  <View style={styles.dropdown}>
                    {ROLES.map((r) => (
                      <TouchableOpacity
                        key={r}
                        style={[styles.dropdownItem, r === role && styles.dropdownItemActive]}
                        onPress={() => {
                          setRole(r);
                          setShowRoleDropdown(false);
                        }}
                      >
                        <Text style={[styles.dropdownItemText, r === role && styles.dropdownItemTextActive]}>
                          {r}
                        </Text>
                        {r === role ? <Ionicons name="checkmark" size={16} color={colors.primaryDark} /> : null}
                      </TouchableOpacity>
                    ))}
                  </View>
                ) : null}

                {/* Password */}
                <Text style={[styles.inputLabel, { marginTop: spacing.md }]}>Password</Text>
                <View style={[styles.inputWrapper, passwordError && styles.inputErrorBorder]}>
                  <Ionicons name="lock-closed-outline" size={18} color={colors.textSecondary} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    value={password}
                    onChangeText={(text) => {
                      setPassword(text);
                      if (passwordError) setPasswordError('');
                    }}
                    placeholder="Minimum 8 characters"
                    placeholderTextColor={colors.textMuted}
                    secureTextEntry={!showPassword}
                  />
                  <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
                    <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={18} color={colors.textSecondary} />
                  </TouchableOpacity>
                </View>
                {passwordError ? <Text style={styles.fieldError}>{passwordError}</Text> : null}

                {/* Confirm Password */}
                <Text style={[styles.inputLabel, { marginTop: spacing.md }]}>Confirm Password</Text>
                <View style={[styles.inputWrapper, confirmError && styles.inputErrorBorder]}>
                  <Ionicons name="shield-checkmark-outline" size={18} color={colors.textSecondary} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    value={confirmPassword}
                    onChangeText={(text) => {
                      setConfirmPassword(text);
                      if (confirmError) setConfirmError('');
                    }}
                    placeholder="Re-enter password"
                    placeholderTextColor={colors.textMuted}
                    secureTextEntry={!showConfirm}
                    onSubmitEditing={handleSignup}
                  />
                  <TouchableOpacity onPress={() => setShowConfirm(!showConfirm)} style={styles.eyeBtn}>
                    <Ionicons name={showConfirm ? 'eye-off-outline' : 'eye-outline'} size={18} color={colors.textSecondary} />
                  </TouchableOpacity>
                </View>
                {confirmError ? <Text style={styles.fieldError}>{confirmError}</Text> : null}

                {/* Register Button */}
                <TouchableOpacity
                  style={[styles.signUpButton, { marginTop: spacing.lg }, isLoading && { opacity: 0.7 }]}
                  onPress={handleSignup}
                  disabled={isLoading}
                  activeOpacity={0.85}
                >
                  {isLoading ? (
                    <ActivityIndicator color={colors.white} />
                  ) : (
                    <Text style={styles.signUpBtnText}>Register Account</Text>
                  )}
                </TouchableOpacity>

                {/* Back to Login */}
                <TouchableOpacity
                  style={styles.loginLink}
                  onPress={() => router.replace('/login')}
                  activeOpacity={0.7}
                >
                  <Text style={styles.loginText}>
                    Already have an account? <Text style={styles.loginHighlight}>Sign In</Text>
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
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
    maxWidth: 460,
    backgroundColor: colors.card,
    borderRadius: spacing.radiusLarge,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
    ...spacing.shadowCard,
  },
  header: {
    marginBottom: spacing.lg,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.secondaryBackground,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  title: {
    ...typography.h2,
    color: colors.textPrimary,
    fontWeight: '800',
  },
  subtitle: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginTop: 4,
    lineHeight: 20,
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
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    borderWidth: 1,
    borderColor: colors.secondary,
    padding: spacing.md,
    borderRadius: spacing.radiusSmall,
    marginBottom: spacing.md,
  },
  infoText: {
    ...typography.bodySmall,
    color: colors.primaryDark,
    marginLeft: 8,
    flex: 1,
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
  roleValue: {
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
  dropdown: {
    backgroundColor: colors.card,
    borderRadius: spacing.radiusSmall,
    marginTop: 6,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  dropdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  dropdownItemActive: {
    backgroundColor: colors.primaryLight,
  },
  dropdownItemText: {
    ...typography.bodyMedium,
    color: colors.textPrimary,
  },
  dropdownItemTextActive: {
    color: colors.primaryDark,
    fontWeight: '700',
  },
  signUpButton: {
    backgroundColor: colors.primary,
    borderRadius: spacing.radiusMedium,
    height: 52,
    justifyContent: 'center',
    alignItems: 'center',
    ...spacing.shadowFloating,
  },
  signUpBtnText: {
    ...typography.button,
    color: colors.white,
    fontSize: 16,
    fontWeight: '700',
  },
  loginLink: {
    marginTop: spacing.lg,
    paddingVertical: 8,
    alignItems: 'center',
  },
  loginText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  loginHighlight: {
    color: colors.primaryDark,
    fontWeight: '700',
  },
});
