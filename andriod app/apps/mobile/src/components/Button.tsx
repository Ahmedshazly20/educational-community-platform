import React from 'react';
import {
  TouchableOpacity,
  Text,
  ActivityIndicator,
  StyleSheet,
  type TouchableOpacityProps,
  type TextStyle,
} from 'react-native';
import { colors, radius, spacing, touchTarget, typography } from '../theme/colors';

export interface ButtonProps extends TouchableOpacityProps {
  title: string;
  variant?: 'primary' | 'secondary' | 'outline' | 'danger';
  isLoading?: boolean;
  titleStyle?: TextStyle;
}

export const Button: React.FC<ButtonProps> = ({
  title,
  variant = 'primary',
  isLoading = false,
  disabled,
  style,
  titleStyle,
  ...props
}) => {
  const isDisabled = disabled || isLoading;

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: isDisabled, busy: isLoading }}
      activeOpacity={0.8}
      disabled={isDisabled}
      style={[
        styles.base,
        styles[variant],
        isDisabled && styles.disabled,
        style,
      ]}
      {...props}
    >
      {isLoading ? (
        <ActivityIndicator
          size="small"
          color={variant === 'outline' ? colors.primary.g700 : colors.neutral.white}
        />
      ) : (
        <Text
          style={[
            styles.baseText,
            styles[`${variant}Text` as keyof typeof styles],
            isDisabled && styles.disabledText,
            titleStyle,
          ]}
        >
          {title}
        </Text>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  base: {
    minHeight: touchTarget.minSize,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
  },
  baseText: {
    fontSize: typography.fontSize.base,
    fontWeight: '600',
    textAlign: 'center',
  },
  primary: {
    backgroundColor: colors.primary.g700,
  },
  primaryText: {
    color: colors.neutral.white,
  },
  secondary: {
    backgroundColor: colors.primary.g100,
  },
  secondaryText: {
    color: colors.primary.g800,
  },
  outline: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: colors.primary.g700,
  },
  outlineText: {
    color: colors.primary.g700,
  },
  danger: {
    backgroundColor: colors.status.dangerText,
  },
  dangerText: {
    color: colors.neutral.white,
  },
  disabled: {
    backgroundColor: colors.neutral.gray200,
    borderColor: colors.neutral.gray300,
  },
  disabledText: {
    color: colors.neutral.gray400,
  },
});
