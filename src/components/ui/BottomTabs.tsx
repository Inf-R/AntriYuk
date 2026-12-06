/**
 * BottomTabs — bilah navigasi bawah terpadu AntriYuk untuk Pelanggan & Pemilik Usaha.
 * Selaras dengan tema terang Curved Cobalt Hero + Kanvas Putih Bersih:
 * - Bar putih murni bersudut atas membulat dengan bayangan halus
 * - Kapsul aktif Cobalt Mist (#E4ECFB) meluncur mulus di balik ikon aktif (useNativeDriver)
 * - Ikon & label aktif Deep Cobalt (#063C92, Plus Jakarta Sans Bold)
 * - Ikon nonaktif Muted Steel (#8D99AE) & label Cool Slate (#5F6B80)
 * - Umpan balik tekan taktil (PressableScale) & mendukung useReducedMotion
 */
import React, { ComponentProps, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  LayoutChangeEvent,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Tabs } from 'expo-router';
import {
  colors,
  fonts,
  radii,
  shadows,
  sizes,
  spacing,
} from '@/lib/theme';
import { PressableScale } from './GlassMotion';
import { Icon, IconName } from './Icon';
import { useReducedMotion } from './useReducedMotion';

type ExpoTabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

export const LIGHT_TAB_BAR_HEIGHT = 70;
const EXP_OUT = Easing.bezier(0.16, 1, 0.3, 1);
const PILL_WIDTH = 52;

export interface BottomTabItemConfig {
  /** Nama file rute di dalam grup, mis. 'index', 'tiket', 'riwayat', 'profil'. */
  routeName: string;
  label: string;
  activeIcon: IconName;
  inactiveIcon: IconName;
  accessibilityLabel?: string;
}

export interface BottomTabsProps extends ExpoTabBarProps {
  items: readonly BottomTabItemConfig[];
  /** Sembunyikan seluruh bilah tab ketika berada di salah satu rute ini. */
  hideBarOnRoutes?: readonly string[];
}

export function BottomTabs({
  state,
  emitter,
  navigateToTab,
  insets,
  items,
  hideBarOnRoutes = [],
}: BottomTabsProps) {
  const reduceMotion = useReducedMotion();
  const [innerWidth, setInnerWidth] = useState(0);
  const indicatorX = useRef(new Animated.Value(0)).current;
  const hasPositionedRef = useRef(false);

  const visibleItems = items.filter((item) =>
    state.routes.some((r) => r.name === item.routeName)
  );

  const activeRoute = state.routes[state.index];
  const isHidden = Boolean(
    activeRoute && hideBarOnRoutes.includes(activeRoute.name)
  );

  const activeVisibleIndex = Math.max(
    0,
    visibleItems.findIndex((item) => item.routeName === activeRoute?.name)
  );

  const tabCount = Math.max(1, visibleItems.length);
  const slotWidth = innerWidth > 0 ? innerWidth / tabCount : 0;
  const targetX =
    slotWidth > 0
      ? activeVisibleIndex * slotWidth + (slotWidth - PILL_WIDTH) / 2
      : 0;

  useEffect(() => {
    if (isHidden || slotWidth <= 0) {
      return;
    }
    if (!hasPositionedRef.current || reduceMotion) {
      hasPositionedRef.current = true;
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
  }, [indicatorX, isHidden, reduceMotion, slotWidth, targetX]);

  if (isHidden) {
    return null;
  }

  const handleRowLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && Math.abs(w - innerWidth) > 0.5) {
      setInnerWidth(w);
    }
  };

  return (
    <View
      style={[
        styles.bar,
        {
          paddingBottom: Math.max(insets.bottom, spacing.sm + 2),
        },
      ]}
      accessibilityRole="tablist"
    >
      <View style={styles.tabsRow} onLayout={handleRowLayout}>
        {slotWidth > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.slidingPill,
              {
                transform: [{ translateX: indicatorX }],
              },
            ]}
          />
        ) : null}

        {visibleItems.map((item) => {
          const routeIndex = state.routes.findIndex(
            (r) => r.name === item.routeName
          );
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
            <PressableScale
              key={item.routeName}
              onPress={handlePress}
              scaleTo={0.93}
              pressedOpacity={0.85}
              containerStyle={styles.tabSlot}
              accessibilityRole="tab"
              accessibilityState={{ selected: isFocused }}
              accessibilityLabel={item.accessibilityLabel ?? item.label}
              style={styles.tabItem}
            >
              <View
                style={[
                  styles.iconWrap,
                  isFocused && slotWidth <= 0 ? styles.iconWrapFallbackActive : null,
                ]}
              >
                <Icon
                  name={isFocused ? item.activeIcon : item.inactiveIcon}
                  size={21}
                  color={isFocused ? colors.primary : colors.muted}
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
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
    ...shadows.raised,
  },
  tabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
  },
  slidingPill: {
    position: 'absolute',
    top: 3,
    left: 0,
    width: PILL_WIDTH,
    height: 32,
    borderRadius: radii.pill,
    backgroundColor: colors.primarySoft,
  },
  tabSlot: {
    flex: 1,
  },
  tabItem: {
    minHeight: sizes.touchMin + 6,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 3,
    gap: 3,
  },
  iconWrap: {
    width: PILL_WIDTH,
    height: 32,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapFallbackActive: {
    backgroundColor: colors.primarySoft,
  },
  label: {
    fontSize: 11.5,
    lineHeight: 15,
  },
  labelActive: {
    fontFamily: fonts.sansSemiBold,
    color: colors.primary,
  },
  labelInactive: {
    fontFamily: fonts.sansMedium,
    color: colors.slateText,
  },
});
