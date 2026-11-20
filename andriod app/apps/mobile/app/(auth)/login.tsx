import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema, type LoginInput } from '@thanaweya/student-core';
import { useAuthActions } from '../../src/features/auth/useAuth';
import { setupPushNotifications } from '../../src/platform/push';
import { APP_ENV } from '../../src/api/api-context';
import { Input } from '../../src/components/Input';
import { Button } from '../../src/components/Button';
import { AR } from '../../src/i18n/ar';
import { colors, radius, spacing, typography } from '../../src/theme/colors';

export default function LoginScreen() {
  const router = useRouter();
  const { login, isLoggingIn } = useAuthActions();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      phone: '',
      password: '',
    },
  });

  const onSubmit = async (data: LoginInput) => {
    setFormError(null);
    try {
      await login({
        phone: data.phone,
        password: data.password,
      });

      // Register push token after successful login
      const claimUrl = `${APP_ENV.supabaseUrl}/functions/v1/claim-push-token`;
      setupPushNotifications(claimUrl);

      router.replace('/(app)/home');
    } catch (err: any) {
      if (err?.code === 'NOT_A_STUDENT') {
        setFormError(AR.auth.staffNotAllowed);
      } else {
        setFormError(err?.message || AR.auth.loginSubtitle);
      }
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.header}>
            <Text style={styles.appName}>{AR.appName}</Text>
            <Text style={styles.title}>{AR.auth.loginTitle}</Text>
            <Text style={styles.subtitle}>{AR.auth.loginSubtitle}</Text>
          </View>

          {formError && (
            <View style={styles.errorBanner}>
              <Text style={styles.errorBannerText}>{formError}</Text>
            </View>
          )}

          <View style={styles.form}>
            <Controller
              control={control}
              name="phone"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label={AR.auth.phoneLabel}
                  placeholder={AR.auth.phonePlaceholder}
                  keyboardType="phone-pad"
                  onBlur={onBlur}
                  onChangeText={onChange}
                  value={value}
                  error={errors.phone?.message}
                />
              )}
            />

            <Controller
              control={control}
              name="password"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label={AR.auth.passwordLabel}
                  placeholder={AR.auth.passwordPlaceholder}
                  secureTextEntry
                  onBlur={onBlur}
                  onChangeText={onChange}
                  value={value}
                  error={errors.password?.message}
                />
              )}
            />

            <TouchableOpacity
              onPress={() => router.push('/(auth)/forgot')}
              style={styles.forgotLink}
            >
              <Text style={styles.forgotLinkText}>{AR.auth.forgotPasswordButton}</Text>
            </TouchableOpacity>

            <Button
              title={AR.auth.loginButton}
              variant="primary"
              isLoading={isLoggingIn}
              onPress={handleSubmit(onSubmit)}
              style={styles.submitButton}
            />
          </View>

          <View style={styles.footer}>
            <TouchableOpacity
              onPress={() => router.push('/(auth)/signup')}
              style={styles.signupLink}
            >
              <Text style={styles.signupLinkText}>{AR.auth.noAccount}</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.surface.background,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
    padding: spacing.xl,
  },
  header: {
    alignItems: 'center',
    marginVertical: spacing.xl,
  },
  appName: {
    fontSize: typography.fontSize.lg,
    color: colors.primary.g700,
    fontWeight: '700',
    marginBottom: spacing.xs,
  },
  title: {
    fontSize: typography.fontSize['2xl'],
    fontWeight: '700',
    color: colors.neutral.gray900,
    marginBottom: spacing.xs,
  },
  subtitle: {
    fontSize: typography.fontSize.sm,
    color: colors.neutral.gray500,
    textAlign: 'center',
  },
  errorBanner: {
    backgroundColor: colors.status.dangerBg,
    borderColor: colors.status.dangerBorder,
    borderWidth: 1,
    padding: spacing.md,
    borderRadius: radius.md,
    marginBottom: spacing.base,
  },
  errorBannerText: {
    color: colors.status.dangerText,
    fontSize: typography.fontSize.sm,
    textAlign: 'center',
  },
  form: {
    width: '100%',
  },
  forgotLink: {
    alignSelf: 'flex-start',
    marginBottom: spacing.xl,
  },
  forgotLinkText: {
    color: colors.primary.g700,
    fontSize: typography.fontSize.sm,
    fontWeight: '600',
  },
  submitButton: {
    width: '100%',
  },
  footer: {
    alignItems: 'center',
    marginTop: spacing.xl,
  },
  signupLink: {
    paddingVertical: spacing.sm,
  },
  signupLinkText: {
    color: colors.primary.g700,
    fontSize: typography.fontSize.sm,
    fontWeight: '600',
    textAlign: 'center',
  },
});
