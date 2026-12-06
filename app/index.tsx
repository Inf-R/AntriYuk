import React from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { theme } from '@/lib/theme';

const SPLASH_3D_IMAGE = require('../assets/images/auth-queue-3d.png');

export default function IndexRedirectScreen() {
  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      <View style={styles.artCircle}>
        <Image
          source={SPLASH_3D_IMAGE}
          resizeMode="contain"
          accessibilityIgnoresInvertColors
          style={styles.artImage}
        />
      </View>

      <View style={styles.wordmarkRow}>
        <Text style={styles.wordmarkSans}>Antri</Text>
        <Text style={styles.wordmarkSerif}>Yuk.</Text>
      </View>

      <Text style={styles.tagline}>
        Antrean rapi, tanpa perlu tunggu lama.
      </Text>

      <View style={styles.loaderWrap}>
        <ActivityIndicator size="small" color={theme.colors.primary} />
        <Text style={styles.text}>Menyiapkan aplikasi...</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.white,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.xxl,
    gap: theme.spacing.sm,
  },
  artCircle: {
    width: 172,
    height: 172,
    borderRadius: 86,
    backgroundColor: theme.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.md,
    overflow: 'hidden',
  },
  artImage: {
    width: 148,
    height: 126,
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  wordmarkSans: {
    fontFamily: theme.fonts.sansExtraBold,
    fontSize: 32,
    lineHeight: 38,
    color: theme.colors.ink,
    letterSpacing: -0.6,
  },
  wordmarkSerif: {
    fontFamily: theme.fonts.serifItalic,
    fontSize: 38,
    lineHeight: 42,
    color: theme.colors.primary,
    paddingRight: 2,
  },
  tagline: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 14,
    lineHeight: 20,
    color: theme.colors.slateText,
    textAlign: 'center',
  },
  loaderWrap: {
    marginTop: theme.spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  text: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 13,
    color: theme.colors.slateText,
  },
});
