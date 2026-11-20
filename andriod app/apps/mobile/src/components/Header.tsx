import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { colors, spacing, touchTarget, typography } from '../theme/colors';

export interface HeaderProps {
  title: string;
  showBack?: boolean;
  rightAction?: React.ReactNode;
  onBackPress?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  showBack = false,
  rightAction,
  onBackPress,
}) => {
  const router = useRouter();

  const handleBack = () => {
    if (onBackPress) {
      onBackPress();
    } else {
      router.back();
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.actionSlot}>
        {showBack && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="رجوع"
            onPress={handleBack}
            style={styles.backButton}
          >
            <Text style={styles.backIcon}>←</Text>
          </TouchableOpacity>
        )}
      </View>

      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>

      <View style={styles.actionSlot}>{rightAction}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    height: 56,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.base,
    backgroundColor: colors.surface.card,
    borderBottomWidth: 1,
    borderBottomColor: colors.surface.border,
  },
  actionSlot: {
    width: touchTarget.minSize,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backButton: {
    width: touchTarget.minSize,
    height: touchTarget.minSize,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backIcon: {
    fontSize: 24,
    color: colors.neutral.gray800,
    fontWeight: '700',
  },
  title: {
    flex: 1,
    fontSize: typography.fontSize.lg,
    fontWeight: '700',
    color: colors.neutral.gray900,
    textAlign: 'center',
  },
});
