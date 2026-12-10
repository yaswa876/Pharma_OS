import React from 'react';
import { View, TextInput, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing } from '../theme/spacing';

export const SearchBar = ({
  value,
  onChangeText,
  onSubmit,
  onClear,
  placeholder = 'Search drugs, biomarkers, diseases, trials...',
  autoFocus = false,
  editable = true,
  onPress,
}) => {
  const content = (
    <View style={styles.container}>
      <Ionicons name="search-outline" size={20} color={colors.primary} style={styles.icon} />
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        onSubmitEditing={onSubmit}
        placeholder={placeholder}
        placeholderTextColor={colors.textSecondary}
        returnKeyType="search"
        autoFocus={autoFocus}
        editable={editable}
        pointerEvents={onPress ? 'none' : 'auto'}
      />
      {value ? (
        <TouchableOpacity onPress={onClear} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Ionicons name="close-circle" size={18} color={colors.textSecondary} />
        </TouchableOpacity>
      ) : (
        <View style={styles.badge}>
          <Ionicons name="sparkles" size={14} color={colors.primary} />
        </View>
      )}
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity activeOpacity={0.85} onPress={onPress}>
        {content}
      </TouchableOpacity>
    );
  }

  return content;
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: spacing.radiusMedium,
    paddingHorizontal: spacing.base,
    height: 50,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...spacing.shadowSubtle,
    marginHorizontal: spacing.base,
    marginVertical: spacing.xs,
  },
  icon: {
    marginRight: spacing.sm,
  },
  input: {
    flex: 1,
    ...typography.bodyMedium,
    color: colors.textPrimary,
    height: '100%',
  },
  badge: {
    backgroundColor: colors.primaryLight,
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export default SearchBar;
