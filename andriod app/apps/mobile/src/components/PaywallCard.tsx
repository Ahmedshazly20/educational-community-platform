import React from 'react';
import { View, Text, StyleSheet, Linking } from 'react-native';
import { useRouter } from 'expo-router';
import { Card } from './Card';
import { Button } from './Button';
import { AR } from '../i18n/ar';
import { colors, spacing, typography } from '../theme/colors';
import { APP_ENV } from '../api/api-context';

export interface PaywallCardProps {
  termName?: string;
  priceEgp?: number;
}

export const PaywallCard: React.FC<PaywallCardProps> = ({ termName, priceEgp }) => {
  const router = useRouter();
  const isPlayDistribution = APP_ENV.distribution === 'play';

  const handleOpenWeb = () => {
    Linking.openURL(APP_ENV.webUrl);
  };

  const handleNavigateSubscribe = () => {
    router.push('/(app)/subscribe');
  };

  return (
    <Card style={styles.container}>
      <Text style={styles.title}>{AR.access.paywallTitle}</Text>
      <Text style={styles.message}>{AR.access.paywallMessage}</Text>

      {termName && priceEgp !== undefined && (
        <View style={styles.priceContainer}>
          <Text style={styles.termLabel}>اشتراك {termName}:</Text>
          <Text style={styles.priceValue}>
            {priceEgp} {AR.common.egp}
          </Text>
        </View>
      )}

      {isPlayDistribution ? (
        <View style={styles.playNoticeContainer}>
          <Text style={styles.playNoticeText}>{AR.access.playStoreNotice}</Text>
          <Button
            title={AR.access.visitWebsiteButton}
            variant="primary"
            onPress={handleOpenWeb}
          />
        </View>
      ) : (
        <Button
          title={AR.access.subscribeCta}
          variant="primary"
          onPress={handleNavigateSubscribe}
        />
      )}
    </Card>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.primary.g50,
    borderColor: colors.primary.g300,
    padding: spacing.xl,
    marginVertical: spacing.md,
  },
  title: {
    fontSize: typography.fontSize.lg,
    fontWeight: '700',
    color: colors.primary.g900,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  message: {
    fontSize: typography.fontSize.sm,
    color: colors.primary.g800,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: spacing.base,
  },
  priceContainer: {
    flexDirection: 'row-reverse',
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.base,
  },
  termLabel: {
    fontSize: typography.fontSize.base,
    fontWeight: '600',
    color: colors.primary.g800,
  },
  priceValue: {
    fontSize: typography.fontSize.xl,
    fontWeight: '700',
    color: colors.primary.g700,
  },
  playNoticeContainer: {
    gap: spacing.md,
  },
  playNoticeText: {
    fontSize: typography.fontSize.xs,
    color: colors.neutral.gray600,
    textAlign: 'center',
  },
});
