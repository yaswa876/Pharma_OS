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
  const { register, isLoading, error, clearError } = useAuthStore();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState(ROLES[0]);
  const [showRoleDropdown, setShowRoleDropdown] = useState(false);

  const [nameError, setNameError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [confirmError, setConfirmError] = useState('');

  const handleSignup = async () => {
    clearError();
    const nmErr = validateName(name);
    const emErr = validateEmail(email);
    const pwErr = validatePassword(password);
    let cfErr = '';
    if (password !== confirmPassword) {
      cfErr = 'Passwords do not match';
    }

    setNameError(nmErr || '');
    setEmailError(emErr || '');
    setPasswordError(pwErr || '');
    setConfirmError(cfErr || '');

    if (nmErr || emErr || pwErr || cfErr) return;

    const result = await register({
      name: name.trim(),
      email: email.trim(),
      password,
      confirm_password: confirmPassword,
      role,
    });

    if (result.success) {
      router.replace('/(tabs)');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
              <Ionicons name="arrow-back" size={20} color={colors.textPrimary} />
            </TouchableOpacity>
            <Text style={styles.title}>Create Account</Text>
            <Text style={styles.subtitle}>Join PharmaOS to access AI-powered drug intelligence</Text>
          </View>

          {/* Error Banner */}
          {error && (
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle" size={18} color={colors.error} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {/* Form */}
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
                placeholderTextColor={colors.textSecondary}
              />
            </View>
            {nameError ? <Text style={styles.fieldError}>{nameError}</Text> : null}

            {/* Email */}
            <Text style={[styles.inputLabel, { marginTop: spacing.md }]}>Institutional Email</Text>
            <View style={[styles.inputWrapper, emailError && styles.inputErrorBorder]}>
              <Ionicons name="mail-outline" size={18} color={colors.textSecondary} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={(text) => {
                  setEmail(text);
                  if (emailError) setEmailError('');
                }}
                placeholder="jane.smith@pharma.org"
                placeholderTextColor={colors.textSecondary}
                keyboardType="email-address"
                autoCapitalize="none"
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
              <Text style={[styles.input, { lineHeight: 48 }]}>{role}</Text>
              <Ionicons
                name={showRoleDropdown ? 'chevron-up' : 'chevron-down'}
                size={18}
                color={colors.textSecondary}
              />
            </TouchableOpacity>

            {showRoleDropdown && (
              <View style={styles.dropdown}>
                {ROLES.map((r, i) => (
                  <TouchableOpacity
                    key={i}
                    style={[styles.dropdownItem, r === role && styles.dropdownItemActive]}
                    onPress={() => {
                      setRole(r);
                      setShowRoleDropdown(false);
                    }}
                  >
                    <Text style={[styles.dropdownItemText, r === role && styles.dropdownItemTextActive]}>
                      {r}
                    </Text>
                    {r === role && <Ionicons name="checkmark" size={16} color={colors.primary} />}
                  </TouchableOpacity>
                ))}
              </View>
            )}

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
                placeholder="At least 6 characters"
                placeholderTextColor={colors.textSecondary}
                secureTextEntry
              />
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
                placeholderTextColor={colors.textSecondary}
                secureTextEntry
              />
            </View>
            {confirmError ? <Text style={styles.fieldError}>{confirmError}</Text> : null}

            {/* Sign Up Button */}
            <TouchableOpacity
              style={[styles.signUpButton, { marginTop: spacing.lg }]}
              onPress={handleSignup}
              disabled={isLoading}
              activeOpacity={0.88}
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
                Already registered? <Text style={styles.loginHighlight}>Sign In</Text>
              </Text>
            </TouchableOpacity>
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
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
  },
  header: {
    marginBottom: spacing.lg,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.card,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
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
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.errorLight,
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
    backgroundColor: colors.card,
    borderRadius: spacing.radiusSmall,
    borderWidth: 1,
    borderColor: colors.borderLight,
    paddingHorizontal: spacing.md,
    height: 50,
    ...spacing.shadowSubtle,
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
  fieldError: {
    ...typography.caption,
    color: colors.error,
    marginTop: 4,
  },
  dropdown: {
    backgroundColor: colors.card,
    borderRadius: spacing.radiusSmall,
    marginTop: 4,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...spacing.shadowCard,
    overflow: 'hidden',
  },
  dropdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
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
    color: colors.primary,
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
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  loginText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  loginHighlight: {
    color: colors.primary,
    fontWeight: '700',
  },
});
