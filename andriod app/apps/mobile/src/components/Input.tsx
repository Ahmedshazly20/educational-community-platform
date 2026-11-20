import React from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  type TextInputProps,
} from 'react-native';
import { colors, radius, spacing, touchTarget, typography } from '../theme/colors';

export interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  helperText,
  style,
  ...props
}) => {
  return (
    <View style={styles.container}>
      {label && <Text style={styles.label}>{label}</Text>}
      <TextInput
        style={[
          styles.input,
          error ? styles.inputError : undefined,
          style,
        ]}
        placeholderTextColor={colors.neutral.gray400}
        textAlign="right"
        {...props}
      />
      {error ? (
        <Text style={styles.errorText}>{error}</Text>
      ) : helperText ? (
        <Text style={styles.helperText}>{helperText}</Text>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.base,
    width: '100%',
  },
  label: {
    fontSize: typography.fontSize.sm,
    fontWeight: '600',
    color: colors.neutral.gray800,
    marginBottom: spacing.xs,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  input: {
    minHeight: touchTarget.minSize,
    backgroundColor: colors.surface.inputBg,
    borderWidth: 1,
    borderColor: colors.surface.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm,
    fontSize: typography.fontSize.base,
    color: colors.neutral.gray900,
    writingDirection: 'rtl',
  },
  inputError: {
    borderColor: colors.status.dangerText,
    backgroundColor: colors.status.dangerBg,
  },
  errorText: {
    fontSize: typography.fontSize.xs,
    color: colors.status.dangerText,
    marginTop: spacing.xs,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  helperText: {
    fontSize: typography.fontSize.xs,
    color: colors.neutral.gray500,
    marginTop: spacing.xs,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
});
