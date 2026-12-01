/**
 * GlassTabBar — bilah navigasi bawah mengambang berbentuk kapsul kaca gelap
 * khusus untuk grup rute pemilik usaha.
 *
 * - Pada rute bergaya glass gelap (`floatingRoutes`, mis. 'index'), bar
 *   mengambang absolut di atas kanvas gelap agar cahaya latar tetap terlihat.
 * - Pada rute pemilik lain yang masih terang, bar tetap tampil sebagai kapsul
 *   kaca gelap di dalam alur normal agar tidak menutupi tombol bawah layar.
 */
import React, { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Tabs } from 'expo-router';
import { colors, fonts, radii, shadows, sizes, spacing } from '@/lib/theme';
import type { BottomTabItemConfig } from './BottomTabs';
import { useReduceTransparency } from './GlassPanel';
import { Icon } from './Icon';

type ExpoTabBarProps = Parameters<
  NonNullable<ComponentProps<typeof Tabs>['tabBar']>
>[0];

export interface GlassTabBarProps extends ExpoTabBarProps {
  items: readonly BottomTabItemConfig[];
  /** Sembunyikan seluruh bilah tab ketika berada di salah satu rute ini. */
  hideBarOnRoutes?: readonly string[];
  /** Rute yang merender bar secara absolut mengambang di atas konten. */
  floatingRoutes?: readonly string[];
}

export const GLASS_TAB_BAR_HEIGHT = 72;

export function GlassTabBar({
  state,
  emitter,
  navigateToTab,
  insets,
  items,
  hideBarOnRoutes = [],
  floatingRoutes = ['index'],
}: GlassTabBarProps) {
  const reduceTransparency = useReduceTransparency();
  const activeRoute = state.routes[state.index];
  if (activeRoute && hideBarOnRoutes.includes(activeRoute.name)) {
    return null;
  }

  const isFloatingOverDark =
    activeRoute !== undefined && floatingRoutes.includes(activeRoute.name);
  const bottomInset = Math.max(insets.bottom, spacing.md);

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.outer,
        isFloatingOverDark ? styles.outerFloating : styles.outerDockedLight,
        { paddingBottom: bottomInset },
      ]}
    >
      <View
        style={[
          styles.pillBar,
          reduceTransparency ? styles.pillBarSolid : null,
        ]}
        accessibilityRole="tablist"
      >
        {!reduceTransparency ? (
          <View pointerEvents="none" style={styles.topSpecular} />
        ) : null}

        {items.map((item) => {
          const routeIndex = state.routes.findIndex(
            (r) => r.name === item.routeName
          );
          if (routeIndex === -1) {
            return null;
          }
          const route = state.routes[routeIndex];
          if (!route) {
            return null;
          }
          const isFocused = state.index === routeIndex;

          const handlePress = () => {
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });

            if (!isFocused && !event.defaultPrevented) {
              navigateToTab(route.key);
            }
          };

          return (
            <Pressable
              key={item.routeName}
              onPress={handlePress}
              accessibilityRole="tab"
              accessibilityState={{ selected: isFocused }}
              accessibilityLabel={item.accessibilityLabel ?? item.label}
              style={({ pressed }) => [
                styles.tabItem,
                pressed ? styles.tabItemPressed : null,
              ]}
            >
              <View
                style={[
                  styles.iconBadge,
                  isFocused ? styles.iconBadgeActive : null,
                ]}
              >
                <Icon
                  name={isFocused ? item.activeIcon : item.inactiveIcon}
                  size={20}
                  color={
                    isFocused
                      ? colors.glass.tabActiveIcon
                      : colors.glass.tabInactiveIcon
                  }
                />
              </View>
              <Text
                numberOfLines={1}
                style={[
                  styles.label,
                  isFocused ? styles.labelActive : styles.labelInactive,
                ]}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.sm,
  },
  outerFloating: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'transparent',
  },
  outerDockedLight: {
    backgroundColor: colors.canvas,
  },
  pillBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.glass.tabBarSurface,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.glass.tabBarBorder,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs + 2,
    overflow: 'hidden',
    ...shadows.raised,
  },
  pillBarSolid: {
    backgroundColor: colors.glass.surfaceSolid,
  },
  topSpecular: {
    position: 'absolute',
    top: 0,
    left: 28,
    right: 28,
    height: 1,
    backgroundColor: colors.glass.borderHighlight,
  },
  tabItem: {
    flex: 1,
    minHeight: sizes.touchMin + 6,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 2,
  },
  tabItemPressed: {
    opacity: 0.78,
  },
  iconBadge: {
    width: 40,
    height: 32,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBadgeActive: {
    backgroundColor: colors.glass.tabActiveCircle,
  },
  label: {
    fontSize: 11,
    lineHeight: 14,
  },
  labelActive: {
    fontFamily: fonts.sansBold,
    color: colors.glass.textPrimary,
  },
  labelInactive: {
    fontFamily: fonts.sansMedium,
    color: colors.glass.tabInactiveIcon,
  },
});
