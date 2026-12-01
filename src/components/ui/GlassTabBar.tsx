/**
 * GlassTabBar — bilah navigasi bawah mengambang berbentuk kapsul kaca gelap
 * khusus untuk grup rute pemilik usaha, dengan indikator pil putih yang meluncur
 * mulus antar tab dan efek tekan taktil.
 *
 * - Pada rute bergaya glass gelap (`floatingRoutes`), bar mengambang absolut
 *   di atas kanvas gelap agar cahaya latar tetap terlihat.
 * - Pada rute pemilik lain yang masih terang, bar tetap tampil sebagai kapsul
 *   kaca gelap di dalam alur normal agar tidak menutupi tombol bawah layar.
 */
import React, { ComponentProps, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  LayoutChangeEvent,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Tabs } from 'expo-router';
import { colors, fonts, radii, shadows, sizes, spacing } from '@/lib/theme';
import type { BottomTabItemConfig } from './BottomTabs';
import { PressableScale } from './GlassMotion';
import { useReduceTransparency } from './GlassPanel';
import { Icon } from './Icon';
import { useReducedMotion } from './useReducedMotion';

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

const INDICATOR_WIDTH = 44;
const INDICATOR_HEIGHT = 32;
const EXP_OUT = Easing.bezier(0.16, 1, 0.3, 1);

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
  const reduceMotion = useReducedMotion();
  const [rowWidth, setRowWidth] = useState(0);
  const indicatorX = useRef(new Animated.Value(0)).current;
  const hasMeasuredRef = useRef(false);

  const visibleEntries = useMemo(() => {
    return items
      .map((item) => {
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
        return { item, route, routeIndex };
      })
      .filter(
        (
          entry
        ): entry is {
          item: BottomTabItemConfig;
          route: (typeof state.routes)[number];
          routeIndex: number;
        } => entry !== null
      );
  }, [items, state.routes]);

  const activeVisibleIdx = visibleEntries.findIndex(
    (entry) => entry.routeIndex === state.index
  );

  useEffect(() => {
    if (
      rowWidth <= 0 ||
      visibleEntries.length === 0 ||
      activeVisibleIdx < 0
    ) {
      return;
    }
    const slotWidth = rowWidth / visibleEntries.length;
    const targetX =
      slotWidth * activeVisibleIdx + (slotWidth - INDICATOR_WIDTH) / 2;

    if (!hasMeasuredRef.current || reduceMotion) {
      hasMeasuredRef.current = true;
      indicatorX.setValue(targetX);
      return;
    }

    indicatorX.stopAnimation();
    Animated.timing(indicatorX, {
      toValue: targetX,
      duration: 240,
      easing: EXP_OUT,
      useNativeDriver: true,
    }).start();
  }, [activeVisibleIdx, indicatorX, reduceMotion, rowWidth, visibleEntries.length]);

  const activeRoute = state.routes[state.index];
  if (activeRoute && hideBarOnRoutes.includes(activeRoute.name)) {
    return null;
  }

  const isFloatingOverDark =
    activeRoute !== undefined && floatingRoutes.includes(activeRoute.name);
  const bottomInset = Math.max(insets.bottom, spacing.md);

  const handleRowLayout = (e: LayoutChangeEvent) => {
    const nextWidth = e.nativeEvent.layout.width;
    if (nextWidth > 0 && Math.abs(nextWidth - rowWidth) > 0.5) {
      setRowWidth(nextWidth);
    }
  };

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

        <View style={styles.tabsRow} onLayout={handleRowLayout}>
          {/* Indikator kapsul putih yang meluncur mulus mengikuti tab aktif */}
          {rowWidth > 0 && activeVisibleIdx >= 0 ? (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.slidingActivePill,
                { transform: [{ translateX: indicatorX }] },
              ]}
            />
          ) : null}

          {visibleEntries.map(({ item, route, routeIndex }) => {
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
              <PressableScale
                key={item.routeName}
                onPress={handlePress}
                scaleTo={0.93}
                pressedOpacity={0.84}
                containerStyle={styles.tabSlot}
                accessibilityRole="tab"
                accessibilityState={{ selected: isFocused }}
                accessibilityLabel={item.accessibilityLabel ?? item.label}
                style={styles.tabItem}
              >
                <View
                  style={[
                    styles.iconBadge,
                    isFocused && rowWidth <= 0 ? styles.iconBadgeActive : null,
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
              </PressableScale>
            );
          })}
        </View>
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
  tabsRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
  },
  slidingActivePill: {
    position: 'absolute',
    top: 3,
    left: 0,
    width: INDICATOR_WIDTH,
    height: INDICATOR_HEIGHT,
    borderRadius: radii.pill,
    backgroundColor: colors.glass.tabActiveCircle,
  },
  tabSlot: {
    flex: 1,
  },
  tabItem: {
    minHeight: sizes.touchMin + 6,
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 3,
    paddingTop: 3,
    paddingBottom: 2,
  },
  iconBadge: {
    width: INDICATOR_WIDTH,
    height: INDICATOR_HEIGHT,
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
