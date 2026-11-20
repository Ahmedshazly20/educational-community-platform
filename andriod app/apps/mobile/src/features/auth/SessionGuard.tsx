import React, { useEffect, useState, useCallback } from 'react';
import { AppState, type AppStateStatus, Modal, View, Text, StyleSheet } from 'react-native';
import { useStudentApi, APP_ENV } from '../../api/api-context';
import { useSessionContext, useAuthActions } from './useAuth';
import { AR } from '../../i18n/ar';
import { colors, radius, spacing, typography } from '../../theme/colors';
import { Button } from '../../components/Button';

export const SessionGuard: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const api = useStudentApi();
  const { data: session } = useSessionContext();
  const { logout } = useAuthActions();
  const [isReplaced, setIsReplaced] = useState(false);

  const checkSession = useCallback(async () => {
    if (!session?.user || isReplaced) return;
    try {
      const isCurrent = await api.isSessionCurrent();
      if (!isCurrent) {
        setIsReplaced(true);
      }
    } catch (err: any) {
      if (err?.code === 'SESSION_REPLACED') {
        setIsReplaced(true);
      }
    }
  }, [api, session?.user, isReplaced]);

  // 1. Check every 30 seconds while foreground
  useEffect(() => {
    if (!session?.user) return;

    const interval = setInterval(() => {
      checkSession();
    }, 30000);

    return () => clearInterval(interval);
  }, [session?.user, checkSession]);

  // 2. Check on app resume (AppState active)
  useEffect(() => {
    const handleAppStateChange = (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        checkSession();
      }
    };

    const sub = AppState.addEventListener('change', handleAppStateChange);
    return () => sub.remove();
  }, [checkSession]);

  const handleDismiss = async () => {
    setIsReplaced(false);
    await logout();
  };

  return (
    <>
      {children}

      <Modal
        visible={isReplaced}
        transparent
        animationType="fade"
        onRequestClose={() => {
          // Non-dismissible
        }}
      >
        <View style={styles.overlay}>
          <View style={styles.dialog}>
            <Text style={styles.title}>{AR.auth.sessionReplacedTitle}</Text>
            <Text style={styles.message}>{AR.auth.sessionReplacedMessage}</Text>
            <Button
              title={AR.auth.sessionReplacedOk}
              variant="primary"
              onPress={handleDismiss}
            />
          </View>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.base,
  },
  dialog: {
    backgroundColor: colors.surface.card,
    borderRadius: radius.xl,
    padding: spacing.xl,
    width: '100%',
    maxWidth: 380,
    borderWidth: 1,
    borderColor: colors.status.dangerBorder,
  },
  title: {
    fontSize: typography.fontSize.xl,
    fontWeight: '700',
    color: colors.status.dangerText,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  message: {
    fontSize: typography.fontSize.base,
    color: colors.neutral.gray700,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: spacing.xl,
  },
});
