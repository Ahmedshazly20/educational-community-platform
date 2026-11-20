import React, { useState } from 'react';
import { View, Text, StyleSheet, SafeAreaView, Dimensions, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { Button } from '../../src/components/Button';
import { AR } from '../../src/i18n/ar';
import { colors, radius, spacing, typography } from '../../src/theme/colors';

const { width } = Dimensions.get('window');

const SLIDES = [
  {
    title: 'مجتمع تعليمي متكامل لطلاب الثانوية العامة',
    subtitle: 'شروحات وافية، أسئلة تفاعلية بعد كل درس، وتدريب حقيقي على امتحانات مركزية تحاكي نظام التقييم الحديث.',
    badge: 'تجربة مجانية 30 يومًا فور التسجيل',
  },
  {
    title: 'فيديوهات الشرح الحصرية داخل التطبيق فقط',
    subtitle: 'مشاهدة مباشرة بدون إعلانات أو تشتت مع مشغل مدمج فائق السرعة يدعم وضع ملء الشاشة بجودة عالية.',
    badge: 'ميزة حصرية لتطبيق الأندرويد',
  },
  {
    title: 'اشتراك ترم كامل يفتح كل مواد شعبتك',
    subtitle: 'اشتراك واحد لكل ترم دراسي يتيح لك الوصول لجميع المواد والامتحانات المقررة لمسارك دون أي رسوم إضافية.',
    badge: 'وضوح وشفافية دون أسعار مجزأة',
  },
];

export default function LandingScreen() {
  const router = useRouter();
  const [currentSlide, setCurrentSlide] = useState(0);

  const handleNext = () => {
    if (currentSlide < SLIDES.length - 1) {
      setCurrentSlide(currentSlide + 1);
    } else {
      router.push('/(auth)/signup');
    }
  };

  const slide = SLIDES[currentSlide];

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.appTitle}>{AR.appName}</Text>
      </View>

      <View style={styles.content}>
        <View style={styles.badgeContainer}>
          <Text style={styles.badgeText}>{slide.badge}</Text>
        </View>

        <Text style={styles.slideTitle}>{slide.title}</Text>
        <Text style={styles.slideSubtitle}>{slide.subtitle}</Text>

        {/* Indicators */}
        <View style={styles.indicators}>
          {SLIDES.map((_, i) => (
            <TouchableOpacity
              key={i}
              onPress={() => setCurrentSlide(i)}
              style={[
                styles.dot,
                currentSlide === i && styles.activeDot,
              ]}
            />
          ))}
        </View>
      </View>

      <View style={styles.footer}>
        <Button
          title={currentSlide === SLIDES.length - 1 ? 'ابدأ الآن مجانًا' : 'التالي'}
          variant="primary"
          onPress={handleNext}
          style={styles.actionButton}
        />

        <TouchableOpacity
          onPress={() => router.push('/(auth)/login')}
          style={styles.loginLink}
        >
          <Text style={styles.loginLinkText}>{AR.auth.haveAccount}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.surface.background,
    justifyContent: 'space-between',
    padding: spacing.xl,
  },
  header: {
    alignItems: 'center',
    marginTop: spacing.xl,
  },
  appTitle: {
    fontSize: typography.fontSize['2xl'],
    fontWeight: '700',
    color: colors.primary.g700,
  },
  content: {
    alignItems: 'center',
    paddingHorizontal: spacing.base,
  },
  badgeContainer: {
    backgroundColor: colors.primary.g100,
    borderColor: colors.primary.g300,
    borderWidth: 1,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    marginBottom: spacing.xl,
  },
  badgeText: {
    color: colors.primary.g800,
    fontSize: typography.fontSize.xs,
    fontWeight: '700',
  },
  slideTitle: {
    fontSize: typography.fontSize.xl,
    fontWeight: '700',
    color: colors.neutral.gray900,
    textAlign: 'center',
    lineHeight: 32,
    marginBottom: spacing.md,
  },
  slideSubtitle: {
    fontSize: typography.fontSize.base,
    color: colors.neutral.gray600,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: spacing['2xl'],
  },
  indicators: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: radius.full,
    backgroundColor: colors.neutral.gray300,
  },
  activeDot: {
    width: 24,
    backgroundColor: colors.primary.g700,
  },
  footer: {
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  actionButton: {
    width: '100%',
  },
  loginLink: {
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  loginLinkText: {
    fontSize: typography.fontSize.sm,
    color: colors.primary.g700,
    fontWeight: '600',
  },
});
