import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, radius, spacing, typography } from '../theme/colors';
import type { AccessKind } from '@thanaweya/student-core';

export interface StatusBadgeProps {
  kind: AccessKind;
  text: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ kind, text }) => {
  const getBadgeStyle = () => {
    switch (kind) {
      case 'trial':
        return {
          container: styles.trialContainer,
          text: styles.trialText,
        };
      case 'subscribed':
        return {
          container: styles.subscribedContainer,
          text: styles.subscribedText,
        };
      case 'blocked':
        return {
          container: styles.blockedContainer,
          text: styles.blockedText,
        };
      case 'expired':
      default:
        return {
          container: styles.expiredContainer,
          text: styles.expiredText,
        };
    }
  };

  const current = getBadgeStyle();

  return (
    <View style={[styles.baseContainer, current.container]}>
      <Text style={[styles.baseText, current.text]}>{text}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  baseContainer: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    alignSelf: 'flex-start',
    borderWidth: 1,
  },
  baseText: {
    fontSize: typography.fontSize.xs,
    fontWeight: '600',
  },
  trialContainer: {
    backgroundColor: colors.status.infoBg,
    borderColor: colors.status.infoBorder,
  },
  trialText: {
    color: colors.status.infoText,
  },
  subscribedContainer: {
    backgroundColor: colors.status.successBg,
    borderColor: colors.status.successBorder,
  },
  subscribedText: {
    color: colors.status.successText,
  },
  expiredContainer: {
    backgroundColor: colors.status.warningBg,
    borderColor: colors.status.warningBorder,
  },
  expiredText: {
    color: colors.status.warningText,
  },
  blockedContainer: {
    backgroundColor: colors.status.dangerBg,
    borderColor: colors.status.dangerBorder,
  },
  blockedText: {
    color: colors.status.dangerText,
  },
});
