import React, { useEffect, useState } from 'react';
import { View, Text, Modal, StyleSheet, Linking, TouchableOpacity } from 'react-native';
import Constants from 'expo-constants';
import { APP_ENV } from '../../api/api-context';
import { AR } from '../../i18n/ar';
import { Button } from '../../components/Button';
import { colors, radius, spacing, typography } from '../../theme/colors';

interface VersionInfo {
  min_version: string;
  latest: string;
  download_url: string;
}

function compareVersions(v1: string, v2: string): number {
  const p1 = v1.split('.').map((n) => parseInt(n, 10) || 0);
  const p2 = v2.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(p1.length, p2.length); i += 1) {
    const num1 = p1[i] ?? 0;
    const num2 = p2[i] ?? 0;
    if (num1 < num2) return -1;
    if (num1 > num2) return 1;
  }
  return 0;
}

export const VersionGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isBlocking, setIsBlocking] = useState(false);
  const [isOptionalBannerVisible, setIsOptionalBannerVisible] = useState(false);
  const [downloadUrl, setDownloadUrl] = useState('');

  const currentVersion = Constants.expoConfig?.version || '1.0.0';

  useEffect(() => {
    if (!APP_ENV.versionCheckUrl) return;

    fetch(APP_ENV.versionCheckUrl)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: VersionInfo | null) => {
        if (!data || !data.min_version || !data.download_url) return;

        setDownloadUrl(data.download_url);

        // Check blocking min_version
        if (compareVersions(currentVersion, data.min_version) < 0) {
          setIsBlocking(true);
        } else if (data.latest && compareVersions(currentVersion, data.latest) < 0) {
          setIsOptionalBannerVisible(true);
        }
      })
      .catch(() => {
        // Fetch failure NEVER blocks per requirement §5
      });
  }, [currentVersion]);

  const handleUpdate = () => {
    if (downloadUrl) {
      Linking.openURL(downloadUrl);
    }
  };

  return (
    <>
      {isOptionalBannerVisible && (
        <View style={styles.bannerContainer}>
          <Text style={styles.bannerText}>{AR.common.versionOutdatedMessage}</Text>
          <View style={styles.bannerActions}>
            <TouchableOpacity onPress={handleUpdate} style={styles.bannerUpdateButton}>
              <Text style={styles.bannerUpdateText}>{AR.common.updateNow}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setIsOptionalBannerVisible(false)}
              style={styles.bannerDismissButton}
            >
              <Text style={styles.bannerDismissText}>{AR.common.dismiss}</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {children}

      {/* Blocking Modal when version is below min_version */}
      <Modal
        visible={isBlocking}
        transparent
        animationType="fade"
        onRequestClose={() => {
          // Blocking: non-dismissible
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.dialog}>
            <Text style={styles.title}>{AR.common.versionOutdatedTitle}</Text>
            <Text style={styles.message}>{AR.common.versionOutdatedMessage}</Text>
            <Button
              title={AR.common.updateNow}
              variant="primary"
              onPress={handleUpdate}
            />
          </View>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  bannerContainer: {
    backgroundColor: colors.primary.g100,
    borderBottomWidth: 1,
    borderBottomColor: colors.primary.g300,
    padding: spacing.md,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bannerText: {
    flex: 1,
    fontSize: typography.fontSize.xs,
    color: colors.primary.g900,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  bannerActions: {
    flexDirection: 'row-reverse',
    gap: spacing.sm,
    marginLeft: spacing.sm,
  },
  bannerUpdateButton: {
    backgroundColor: colors.primary.g700,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
  },
  bannerUpdateText: {
    color: colors.neutral.white,
    fontSize: typography.fontSize.xs,
    fontWeight: '700',
  },
  bannerDismissButton: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  bannerDismissText: {
    color: colors.neutral.gray600,
    fontSize: typography.fontSize.xs,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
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
    alignItems: 'center',
  },
  title: {
    fontSize: typography.fontSize.xl,
    fontWeight: '700',
    color: colors.neutral.gray900,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  message: {
    fontSize: typography.fontSize.base,
    color: colors.neutral.gray700,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: spacing.xl,
  },
});
