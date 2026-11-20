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
  Switch,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { signupSchema, type SignupInput } from '@thanaweya/student-core';
import { useStudentApi, APP_ENV } from '../../src/api/api-context';
import { useAuthActions } from '../../src/features/auth/useAuth';
import { setupPushNotifications } from '../../src/platform/push';
import { Input } from '../../src/components/Input';
import { Button } from '../../src/components/Button';
import { AR } from '../../src/i18n/ar';
import { colors, radius, spacing, typography } from '../../src/theme/colors';

export default function SignupScreen() {
  const router = useRouter();
  const api = useStudentApi();
  const { signup, isSigningUp } = useAuthActions();
  const [formError, setFormError] = useState<string | null>(null);

  // Fetch reference data for governorates, administrations, tracks
  const { data: refData, isLoading: isLoadingRef } = useQuery({
    queryKey: ['referenceData'],
    queryFn: () => api.getReferenceData(),
  });

  const {
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<SignupInput>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      full_name: '',
      phone: '',
      password: '',
      confirm_password: '',
      governorate_id: '',
      administration_id: '',
      track_id: '',
      guardian_phone: '',
      accept_terms: false,
    },
  });

  const selectedGovId = watch('governorate_id');
  const selectedTrackId = watch('track_id');

  // Filter administrations by selected governorate
  const availableAdms = (refData?.administrations ?? []).filter(
    (a) => a.governorate_id === selectedGovId
  );

  const handleSelectGov = (govId: string) => {
    setValue('governorate_id', govId, { shouldValidate: true });
    setValue('administration_id', ''); // B3: clears on governorate change
  };

  const onSubmit = async (data: SignupInput) => {
    setFormError(null);
    try {
      const profile = await signup({
        full_name: data.full_name,
        phone: data.phone,
        password: data.password,
        governorate_id: data.governorate_id,
        administration_id: data.administration_id || '',
        track_id: data.track_id,
        guardian_phone: data.guardian_phone || null,
      });

      // Register push token
      const claimUrl = `${APP_ENV.supabaseUrl}/functions/v1/claim-push-token`;
      setupPushNotifications(claimUrl);

      // Check if repeat claimant (trial_ends_at <= now)
      const trialEndsMs = new Date(profile.trial_ends_at).getTime();
      if (trialEndsMs <= Date.now()) {
        router.replace('/(app)/subscribe');
      } else {
        router.replace('/(app)/home');
      }
    } catch (err: any) {
      setFormError(err?.message || 'تعذر إنشاء الحساب، يرجى مراجعة البيانات.');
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
            <Text style={styles.title}>{AR.auth.signupButton}</Text>
            <Text style={styles.subtitle}>سجل الآن واحصل على 30 يومًا تجربة مجانية</Text>
          </View>

          {formError && (
            <View style={styles.errorBanner}>
              <Text style={styles.errorBannerText}>{formError}</Text>
            </View>
          )}

          <View style={styles.form}>
            {/* Full Name */}
            <Controller
              control={control}
              name="full_name"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label={AR.auth.fullNameLabel}
                  placeholder={AR.auth.fullNamePlaceholder}
                  onBlur={onBlur}
                  onChangeText={onChange}
                  value={value}
                  error={errors.full_name?.message}
                />
              )}
            />

            {/* Phone */}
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

            {/* Password */}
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

            {/* Confirm Password */}
            <Controller
              control={control}
              name="confirm_password"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label={AR.auth.confirmPasswordLabel}
                  placeholder={AR.auth.passwordPlaceholder}
                  secureTextEntry
                  onBlur={onBlur}
                  onChangeText={onChange}
                  value={value}
                  error={errors.confirm_password?.message}
                />
              )}
            />

            {/* Governorate Selection */}
            <View style={styles.selectorGroup}>
              <Text style={styles.selectorLabel}>{AR.auth.governorateLabel} *</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
                {(refData?.governorates ?? []).map((gov) => {
                  const isSelected = selectedGovId === gov.id;
                  return (
                    <TouchableOpacity
                      key={gov.id}
                      onPress={() => handleSelectGov(gov.id)}
                      style={[styles.chip, isSelected && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, isSelected && styles.chipTextActive]}>
                        {gov.name_ar}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
              {errors.governorate_id?.message && (
                <Text style={styles.fieldError}>{errors.governorate_id.message}</Text>
              )}
            </View>

            {/* Educational Administration Selection */}
            {selectedGovId ? (
              <View style={styles.selectorGroup}>
                <Text style={styles.selectorLabel}>{AR.auth.administrationLabel}</Text>
                {availableAdms.length === 0 ? (
                  <Text style={styles.hintText}>لا توجد إدارات مسجلة لهذه المحافظة</Text>
                ) : (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
                    {availableAdms.map((adm) => {
                      const isSelected = watch('administration_id') === adm.id;
                      return (
                        <TouchableOpacity
                          key={adm.id}
                          onPress={() => setValue('administration_id', adm.id)}
                          style={[styles.chip, isSelected && styles.chipActive]}
                        >
                          <Text style={[styles.chipText, isSelected && styles.chipTextActive]}>
                            {adm.name_ar}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                )}
              </View>
            ) : null}

            {/* Track Selection */}
            <View style={styles.selectorGroup}>
              <Text style={styles.selectorLabel}>{AR.auth.trackLabel} *</Text>
              <View style={styles.trackOptions}>
                {(refData?.tracks ?? []).map((trk) => {
                  const isSelected = selectedTrackId === trk.id;
                  return (
                    <TouchableOpacity
                      key={trk.id}
                      onPress={() => setValue('track_id', trk.id, { shouldValidate: true })}
                      style={[styles.trackCard, isSelected && styles.trackCardActive]}
                    >
                      <Text style={[styles.trackCardText, isSelected && styles.trackCardTextActive]}>
                        {trk.name_ar}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              {errors.track_id?.message && (
                <Text style={styles.fieldError}>{errors.track_id.message}</Text>
              )}
            </View>

            {/* Guardian Phone */}
            <Controller
              control={control}
              name="guardian_phone"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label={AR.auth.guardianPhoneLabel}
                  placeholder="01xxxxxxxxx (اختياري)"
                  keyboardType="phone-pad"
                  onBlur={onBlur}
                  onChangeText={onChange}
                  value={value || ''}
                  error={errors.guardian_phone?.message}
                />
              )}
            />

            {/* Terms and Privacy Policy Consent */}
            <View style={styles.termsRow}>
              <Controller
                control={control}
                name="accept_terms"
                render={({ field: { onChange, value } }) => (
                  <Switch
                    value={value}
                    onValueChange={onChange}
                    trackColor={{ false: colors.neutral.gray300, true: colors.primary.g700 }}
                  />
                )}
              />
              <View style={styles.termsTextWrapper}>
                <Text style={styles.termsText}>
                  أوافق على{' '}
                  <Text
                    style={styles.termsLink}
                    onPress={() => router.push('/legal/terms')}
                  >
                    شروط الاستخدام
                  </Text>{' '}
                  و{' '}
                  <Text
                    style={styles.termsLink}
                    onPress={() => router.push('/legal/privacy')}
                  >
                    سياسة الخصوصية
                  </Text>
                </Text>
              </View>
            </View>
            {errors.accept_terms?.message && (
              <Text style={styles.fieldError}>{errors.accept_terms.message}</Text>
            )}

            <Button
              title={AR.auth.signupButton}
              variant="primary"
              isLoading={isSigningUp || isLoadingRef}
              onPress={handleSubmit(onSubmit)}
              style={styles.submitButton}
            />
          </View>

          <View style={styles.footer}>
            <TouchableOpacity
              onPress={() => router.push('/(auth)/login')}
              style={styles.loginLink}
            >
              <Text style={styles.loginLinkText}>{AR.auth.haveAccount}</Text>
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
    padding: spacing.xl,
  },
  header: {
    alignItems: 'center',
    marginVertical: spacing.lg,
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
  selectorGroup: {
    marginBottom: spacing.base,
  },
  selectorLabel: {
    fontSize: typography.fontSize.sm,
    fontWeight: '600',
    color: colors.neutral.gray800,
    marginBottom: spacing.xs,
    textAlign: 'right',
  },
  chipScroll: {
    flexDirection: 'row-reverse',
    marginVertical: spacing.xs,
  },
  chip: {
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    backgroundColor: colors.neutral.gray100,
    borderWidth: 1,
    borderColor: colors.neutral.gray300,
    marginRight: spacing.sm,
  },
  chipActive: {
    backgroundColor: colors.primary.g700,
    borderColor: colors.primary.g700,
  },
  chipText: {
    fontSize: typography.fontSize.sm,
    color: colors.neutral.gray700,
  },
  chipTextActive: {
    color: colors.neutral.white,
    fontWeight: '600',
  },
  trackOptions: {
    flexDirection: 'row-reverse',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  trackCard: {
    flex: 1,
    padding: spacing.base,
    borderWidth: 1.5,
    borderColor: colors.surface.border,
    borderRadius: radius.md,
    alignItems: 'center',
    backgroundColor: colors.surface.card,
  },
  trackCardActive: {
    borderColor: colors.primary.g700,
    backgroundColor: colors.primary.g50,
  },
  trackCardText: {
    fontSize: typography.fontSize.base,
    fontWeight: '600',
    color: colors.neutral.gray700,
  },
  trackCardTextActive: {
    color: colors.primary.g800,
    fontWeight: '700',
  },
  hintText: {
    fontSize: typography.fontSize.xs,
    color: colors.neutral.gray500,
    textAlign: 'right',
  },
  fieldError: {
    fontSize: typography.fontSize.xs,
    color: colors.status.dangerText,
    marginTop: spacing.xs,
    textAlign: 'right',
  },
  termsRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    marginVertical: spacing.md,
    gap: spacing.md,
  },
  termsTextWrapper: {
    flex: 1,
  },
  termsText: {
    fontSize: typography.fontSize.xs,
    color: colors.neutral.gray700,
    lineHeight: 18,
    textAlign: 'right',
  },
  termsLink: {
    color: colors.primary.g700,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  submitButton: {
    width: '100%',
    marginTop: spacing.md,
  },
  footer: {
    alignItems: 'center',
    marginVertical: spacing.xl,
  },
  loginLink: {
    paddingVertical: spacing.sm,
  },
  loginLinkText: {
    color: colors.primary.g700,
    fontSize: typography.fontSize.sm,
    fontWeight: '600',
  },
});
