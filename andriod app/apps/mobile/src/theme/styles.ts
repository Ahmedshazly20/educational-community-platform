import { StyleSheet } from 'react-native';
import { colors, radius, spacing, touchTarget, typography } from './colors';

export const commonStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.surface.background,
  },
  contentPadding: {
    padding: spacing.base,
  },
  card: {
    backgroundColor: colors.surface.card,
    borderRadius: radius.lg,
    padding: spacing.base,
    borderWidth: 1,
    borderColor: colors.surface.border,
    marginBottom: spacing.md,
  },
  cardElevated: {
    backgroundColor: colors.surface.card,
    borderRadius: radius.lg,
    padding: spacing.base,
    borderWidth: 1,
    borderColor: colors.surface.border,
    marginBottom: spacing.md,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
  },
  h1: {
    fontSize: typography.fontSize['2xl'],
    fontWeight: '700',
    color: colors.neutral.gray900,
    textAlign: 'right',
    writingDirection: 'rtl',
    marginBottom: spacing.sm,
  },
  h2: {
    fontSize: typography.fontSize.xl,
    fontWeight: '700',
    color: colors.neutral.gray900,
    textAlign: 'right',
    writingDirection: 'rtl',
    marginBottom: spacing.xs,
  },
  h3: {
    fontSize: typography.fontSize.lg,
    fontWeight: '600',
    color: colors.neutral.gray800,
    textAlign: 'right',
    writingDirection: 'rtl',
    marginBottom: spacing.xs,
  },
  body: {
    fontSize: typography.fontSize.base,
    color: colors.neutral.gray700,
    lineHeight: 24,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  bodySmall: {
    fontSize: typography.fontSize.sm,
    color: colors.neutral.gray500,
    lineHeight: 20,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  touchTarget: {
    minHeight: touchTarget.minSize,
    minWidth: touchTarget.minSize,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rowRtl: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
  },
  rowBetweenRtl: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  center: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  divider: {
    height: 1,
    backgroundColor: colors.surface.border,
    marginVertical: spacing.md,
  },
});
