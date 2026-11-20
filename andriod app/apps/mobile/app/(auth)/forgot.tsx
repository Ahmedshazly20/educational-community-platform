import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  Linking,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { useRouter } from 'expo-router';
import { APP_ENV } from '../../src/api/api-context';
import { Header } from '../../src/components/Header';
import { Input } from '../../src/components/Input';
import { Button } from '../../src/components/Button';
import { Card } from '../../src/components/Card';
import { AR } from '../../src/i18n/ar';
import { colors, radius, spacing, typography } from '../../src/theme/colors';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [studentName, setStudentName] = useState('');
  const [studentPhone, setStudentPhone] = useState('');

  const handleOpenWhatsApp = () => {
    const text = encodeURIComponent(
      `السلام عليكم، أود استعادة كلمة المرور لحسابي في مجتمع ثانوية عامة.\nالاسم: ${studentName || '—'}\nرقم الموبايل: ${studentPhone || '—'}`
    );
    const url = `https://wa.me/${APP_ENV.supportWhatsApp}?text=${text}`;
    Linking.openURL(url);
  };

  return (
    <SafeAreaView style={styles.container}>
      <Header title={AR.forgot.title} showBack onBackPress={() => router.back()} />

      <ScrollView contentContainerStyle={styles.content}>
        <Card style={styles.infoCard}>
          <Text style={styles.infoTitle}>إعادة تعيين كلمة المرور</Text>
          <Text style={styles.infoText}>{AR.forgot.explanation}</Text>
        </Card>

        <View style={styles.formSection}>
          <Text style={styles.formHint}>
            أدخل بياناتك اختياريًا لتجهيز رسالة واتساب مباشرة:
          </Text>

          <Input
            label={AR.auth.fullNameLabel}
            placeholder={AR.auth.fullNamePlaceholder}
            value={studentName}
            onChangeText={setStudentName}
          />

          <Input
            label={AR.auth.phoneLabel}
            placeholder={AR.auth.phonePlaceholder}
            keyboardType="phone-pad"
            value={studentPhone}
            onChangeText={setStudentPhone}
          />

          <Button
            title={AR.forgot.whatsappButton}
            variant="primary"
            onPress={handleOpenWhatsApp}
            style={styles.whatsappButton}
          />
        </View>

        <TouchableOpacity
          onPress={() => router.push('/(auth)/login')}
          style={styles.backLink}
        >
          <Text style={styles.backLinkText}>{AR.forgot.backToLogin}</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.surface.background,
  },
  content: {
    padding: spacing.xl,
    flexGrow: 1,
    justifyContent: 'space-between',
  },
  infoCard: {
    backgroundColor: colors.primary.g50,
    borderColor: colors.primary.g300,
    padding: spacing.xl,
  },
  infoTitle: {
    fontSize: typography.fontSize.lg,
    fontWeight: '700',
    color: colors.primary.g900,
    marginBottom: spacing.sm,
    textAlign: 'right',
  },
  infoText: {
    fontSize: typography.fontSize.sm,
    color: colors.neutral.gray700,
    lineHeight: 24,
    textAlign: 'right',
  },
  formSection: {
    marginVertical: spacing.xl,
  },
  formHint: {
    fontSize: typography.fontSize.xs,
    color: colors.neutral.gray600,
    marginBottom: spacing.md,
    textAlign: 'right',
  },
  whatsappButton: {
    backgroundColor: '#25D366', // WhatsApp brand color
    marginTop: spacing.md,
  },
  backLink: {
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  backLinkText: {
    color: colors.primary.g700,
    fontSize: typography.fontSize.sm,
    fontWeight: '600',
  },
});
