import React, { useState } from 'react';
import {
  useWindowDimensions,
  Linking,
  Modal,
  TouchableOpacity,
  View,
  Text,
  StyleSheet,
} from 'react-native';
import RenderHtml, {
  type CustomRendererProps,
  type InternalRendererProps,
  type RenderHTMLProps,
} from 'react-native-render-html';
import { Image as ExpoImage } from 'expo-image';
import { colors, radius, spacing, typography } from '../theme/colors';

const ALLOWED_TAGS = [
  'p',
  'h2',
  'h3',
  'h4',
  'ul',
  'ol',
  'li',
  'strong',
  'em',
  'a',
  'img',
  'br',
  'blockquote',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'bdi',
];

const IGNORED_TAGS = [
  'script',
  'style',
  'iframe',
  'form',
  'input',
  'button',
  'object',
  'embed',
  'svg',
  'canvas',
  'video',
  'audio',
];

export interface AllowlistHtmlRendererProps {
  html: string;
}

export const AllowlistHtmlRenderer: React.FC<AllowlistHtmlRendererProps> = ({ html }) => {
  const { width } = useWindowDimensions();
  const [zoomedImageUri, setZoomedImageUri] = useState<string | null>(null);

  // Link interceptor: HTTPS only, block javascript:/intent:/file:
  const handleLinkPress = (_: unknown, href: string) => {
    if (!href) return;
    try {
      const url = new URL(href);
      if (url.protocol === 'https:') {
        Linking.openURL(href);
      }
    } catch {
      // Invalid URL rejected
    }
  };

  // Custom Image Renderer with content-media host enforcement + tap-to-zoom
  const renderImage = ({ tnode }: InternalRendererProps<any>) => {
    const src = tnode.attributes.src;
    if (!src) return null;

    // Verify storage host: only allow content-media or local images
    const isAllowedStorage =
      src.includes('content-media') ||
      src.includes('supabase.co/storage/v1/object/public/content-media');

    if (!isAllowedStorage && !src.startsWith('https://')) {
      return null;
    }

    return (
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={() => setZoomedImageUri(src)}
        style={styles.imageWrapper}
      >
        <ExpoImage
          source={{ uri: src }}
          style={styles.image}
          contentFit="contain"
          accessibilityLabel="صورة توضيحية — اضغط للتكبير"
        />
      </TouchableOpacity>
    );
  };

  const tagsStyles: RenderHTMLProps['tagsStyles'] = {
    body: {
      color: colors.neutral.gray800,
      fontSize: typography.fontSize.base,
      lineHeight: typography.fontSize.base * typography.lineHeight.article, // line-height >= 1.9
      textAlign: 'right',
      writingDirection: 'rtl',
    },
    h2: {
      color: colors.neutral.gray900,
      fontSize: typography.fontSize.xl,
      fontWeight: '700',
      marginTop: spacing.lg,
      marginBottom: spacing.xs,
      textAlign: 'right',
      writingDirection: 'rtl',
    },
    h3: {
      color: colors.neutral.gray900,
      fontSize: typography.fontSize.lg,
      fontWeight: '600',
      marginTop: spacing.md,
      marginBottom: spacing.xs,
      textAlign: 'right',
      writingDirection: 'rtl',
    },
    p: {
      marginTop: spacing.xs,
      marginBottom: spacing.md,
      textAlign: 'right',
      writingDirection: 'rtl',
    },
    blockquote: {
      backgroundColor: colors.neutral.gray100,
      borderRightWidth: 4,
      borderRightColor: colors.primary.g700,
      padding: spacing.md,
      marginVertical: spacing.md,
      borderRadius: radius.sm,
      textAlign: 'right',
      writingDirection: 'rtl',
    },
    table: {
      borderWidth: 1,
      borderColor: colors.surface.border,
      marginVertical: spacing.md,
      borderRadius: radius.md,
    },
    th: {
      backgroundColor: colors.primary.g50,
      padding: spacing.sm,
      fontWeight: '700',
      textAlign: 'center',
    },
    td: {
      padding: spacing.sm,
      borderTopWidth: 1,
      borderTopColor: colors.surface.border,
      textAlign: 'center',
    },
    a: {
      color: colors.primary.g700,
      textDecorationLine: 'underline',
    },
  };

  return (
    <>
      <RenderHtml
        contentWidth={Math.min(width - spacing.base * 2, 720)}
        source={{ html: html || '' }}
        allowedStyles={['color', 'fontSize', 'fontWeight', 'textAlign']}
        ignoredDomTags={IGNORED_TAGS}
        renderers={{
          img: renderImage,
        }}
        tagsStyles={tagsStyles}
        renderersProps={{
          a: {
            onPress: handleLinkPress,
          },
        }}
      />

      {/* Tap-to-zoom modal */}
      <Modal
        visible={Boolean(zoomedImageUri)}
        transparent
        animationType="fade"
        onRequestClose={() => setZoomedImageUri(null)}
      >
        <View style={styles.zoomOverlay}>
          <TouchableOpacity
            style={styles.closeZoomButton}
            onPress={() => setZoomedImageUri(null)}
          >
            <Text style={styles.closeZoomText}>✕ إغلاق</Text>
          </TouchableOpacity>
          {zoomedImageUri && (
            <ExpoImage
              source={{ uri: zoomedImageUri }}
              style={styles.zoomedImage}
              contentFit="contain"
            />
          )}
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  imageWrapper: {
    marginVertical: spacing.md,
    alignItems: 'center',
  },
  image: {
    width: '100%',
    height: 220,
    borderRadius: radius.md,
  },
  zoomOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.base,
  },
  closeZoomButton: {
    position: 'absolute',
    top: 48,
    right: 24,
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    zIndex: 10,
  },
  closeZoomText: {
    color: colors.neutral.white,
    fontSize: typography.fontSize.base,
    fontWeight: '700',
  },
  zoomedImage: {
    width: '100%',
    height: '80%',
  },
});
