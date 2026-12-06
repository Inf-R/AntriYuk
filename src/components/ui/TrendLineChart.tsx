/**
 * TrendLineChart — grafik garis 2-seri bergaya Dark Glass bercahaya berbasis react-native-svg:
 * - Sudut patah membulat halus (tanpa overshoot di bawah nol saat hari kosong)
 * - Gradasi area lembut di bawah garis
 * - Pilar sorot kaca vertikal + pil putih mengambang di atas titik terpilih
 * - Lingkaran sorot pada label sumbu-X aktif
 * - Fallback aman bila APK dev build lama belum ter-rebuild dengan react-native-svg
 */
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  LayoutChangeEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  UIManager,
  View,
} from 'react-native';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';
import { theme } from '@/lib/theme';
import { PressableScale } from './GlassMotion';
import { useReducedMotion } from './useReducedMotion';

const EXP_OUT = Easing.bezier(0.16, 1, 0.3, 1);
const LINE_SWEEP_EASE = Easing.bezier(0.22, 1, 0.36, 1);

export interface TrendLinePoint {
  key: string;
  label: string;
  tooltipTitle: string;
  primaryValue: number;
  secondaryValue: number;
  highlight?: boolean;
  accessibilityLabel?: string;
}

export interface TrendLineChartProps {
  points: readonly TrendLinePoint[];
  primaryLabel?: string;
  secondaryLabel?: string;
  primaryColor?: string;
  secondaryColor?: string;
  height?: number;
  emptyLabel?: string;
  /** Ubah kunci ini untuk memutar ulang animasi sapuan garis kiri-ke-kanan. */
  animationKey?: string | number;
  /** Permukaan latar tempat grafik dirender. Default 'light' (kartu putih bersih). */
  surface?: 'light' | 'glass';
}

interface Coord {
  x: number;
  y: number;
}

function isNativeSvgAvailable(): boolean {
  if (Platform.OS === 'web') {
    return true;
  }
  if (typeof UIManager.getViewManagerConfig !== 'function') {
    return true;
  }
  return Boolean(
    UIManager.getViewManagerConfig('RNSVGSvgView') ||
      UIManager.getViewManagerConfig('RNSVGSvgViewAndroid')
  );
}

/**
 * Membangun path polyline dengan sudut melengkung halus (quadratic corner rounding)
 * yang tidak pernah melampaui nilai minimum/maksimum (aman untuk nilai 0).
 */
function buildRoundedLinePath(coords: readonly Coord[], radius = 10): string {
  if (coords.length === 0) {
    return '';
  }
  const first = coords[0];
  if (!first) {
    return '';
  }
  if (coords.length === 1) {
    return `M ${first.x.toFixed(1)} ${first.y.toFixed(1)}`;
  }

  const cmds: string[] = [`M ${first.x.toFixed(1)} ${first.y.toFixed(1)}`];

  for (let i = 1; i < coords.length - 1; i += 1) {
    const prev = coords[i - 1];
    const curr = coords[i];
    const next = coords[i + 1];
    if (!prev || !curr || !next) {
      continue;
    }

    const dx1 = prev.x - curr.x;
    const dy1 = prev.y - curr.y;
    const len1 = Math.hypot(dx1, dy1);

    const dx2 = next.x - curr.x;
    const dy2 = next.y - curr.y;
    const len2 = Math.hypot(dx2, dy2);

    const r = Math.min(radius, len1 * 0.36, len2 * 0.36);
    if (r < 0.8 || len1 === 0 || len2 === 0) {
      cmds.push(`L ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`);
      continue;
    }

    const entryX = curr.x + (dx1 / len1) * r;
    const entryY = curr.y + (dy1 / len1) * r;
    const exitX = curr.x + (dx2 / len2) * r;
    const exitY = curr.y + (dy2 / len2) * r;

    cmds.push(`L ${entryX.toFixed(1)} ${entryY.toFixed(1)}`);
    cmds.push(
      `Q ${curr.x.toFixed(1)} ${curr.y.toFixed(1)} ${exitX.toFixed(1)} ${exitY.toFixed(1)}`
    );
  }

  const last = coords[coords.length - 1];
  if (last) {
    cmds.push(`L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`);
  }

  return cmds.join(' ');
}

function buildClosedAreaPath(
  linePath: string,
  coords: readonly Coord[],
  baselineY: number
): string {
  if (!linePath || coords.length < 2) {
    return '';
  }
  const first = coords[0];
  const last = coords[coords.length - 1];
  if (!first || !last) {
    return '';
  }
  return `${linePath} L ${last.x.toFixed(1)} ${baselineY.toFixed(1)} L ${first.x.toFixed(1)} ${baselineY.toFixed(1)} Z`;
}

export function TrendLineChart({
  points,
  primaryLabel = 'Total',
  secondaryLabel = 'Selesai',
  primaryColor,
  secondaryColor,
  height = 178,
  emptyLabel = 'Belum ada riwayat tren 7 hari.',
  animationKey,
  surface = 'light',
}: TrendLineChartProps) {
  const isGlass = surface === 'glass';
  const resolvedPrimaryColor =
    primaryColor ??
    (isGlass ? theme.colors.glass.textPrimary : theme.colors.primary);
  const resolvedSecondaryColor =
    secondaryColor ??
    (isGlass ? theme.colors.accent : theme.colors.status.called.text);
  const gridStrokeColor = isGlass
    ? theme.colors.glass.divider
    : theme.colors.borderSoft;
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const reduceMotion = useReducedMotion();
  const [plotWidth, setPlotWidth] = useState<number>(260);
  const [pillWidth, setPillWidth] = useState<number>(96);
  const [selectedIndex, setSelectedIndex] = useState<number>(() => {
    const hiIdx = points.findIndex((p) => p.highlight);
    return hiIdx >= 0 ? hiIdx : Math.max(0, points.length - 1);
  });
  const pillTranslateX = useRef(new Animated.Value(0)).current;
  const hasPositionedPillRef = useRef(false);
  const revealProgress = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  const highlightOpacity = useRef(
    new Animated.Value(reduceMotion ? 1 : 0)
  ).current;
  const pillRevealScale = useRef(
    new Animated.Value(reduceMotion ? 1 : 0.9)
  ).current;

  const dataSignature = useMemo(
    () =>
      points
        .map((p) => `${p.key}:${p.primaryValue},${p.secondaryValue}`)
        .join('|'),
    [points]
  );
  const replayKey = `${animationKey ?? ''}__${dataSignature}`;

  // Sinkronkan indeks terpilih saat rentang tanggal berubah
  useEffect(() => {
    const hiIdx = points.findIndex((p) => p.highlight);
    setSelectedIndex(hiIdx >= 0 ? hiIdx : Math.max(0, points.length - 1));
  }, [points]);

  // Sapuan kiri-ke-kanan kedua garis bercahaya lalu munculkan pilar & pil sorot
  useEffect(() => {
    if (points.length === 0) {
      return;
    }
    if (reduceMotion) {
      revealProgress.setValue(1);
      highlightOpacity.setValue(1);
      pillRevealScale.setValue(1);
      return;
    }

    revealProgress.setValue(0);
    highlightOpacity.setValue(0);
    pillRevealScale.setValue(0.9);

    const anim = Animated.parallel([
      Animated.timing(revealProgress, {
        toValue: 1,
        duration: 760,
        easing: LINE_SWEEP_EASE,
        useNativeDriver: true,
      }),
      Animated.timing(highlightOpacity, {
        toValue: 1,
        duration: 260,
        delay: 480,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(pillRevealScale, {
        toValue: 1,
        duration: 260,
        delay: 480,
        easing: EXP_OUT,
        useNativeDriver: true,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [
    highlightOpacity,
    pillRevealScale,
    points.length,
    reduceMotion,
    replayKey,
    revealProgress,
  ]);

  const svgSupported = useMemo(() => isNativeSvgAvailable(), []);

  const safeSelectedIdx =
    points.length > 0
      ? Math.min(Math.max(0, selectedIndex), points.length - 1)
      : 0;
  const sidePad =
    points.length > 0
      ? Math.max(14, plotWidth / (points.length * 2))
      : 14;
  const stepX =
    points.length > 1
      ? (plotWidth - sidePad * 2) / (points.length - 1)
      : 0;
  const activeX =
    points.length <= 1 ? plotWidth / 2 : sidePad + safeSelectedIdx * stepX;

  // Posisi horizontal pil putih mengambang tepat di atas pilar & aman dari tepi
  const pillLeft = Math.max(
    0,
    Math.min(Math.max(0, plotWidth - pillWidth), activeX - pillWidth / 2)
  );

  useEffect(() => {
    if (points.length === 0) {
      return;
    }
    if (!hasPositionedPillRef.current || reduceMotion) {
      hasPositionedPillRef.current = true;
      pillTranslateX.setValue(pillLeft);
      return;
    }
    pillTranslateX.stopAnimation();
    Animated.timing(pillTranslateX, {
      toValue: pillLeft,
      duration: 210,
      easing: EXP_OUT,
      useNativeDriver: true,
    }).start();
  }, [pillLeft, pillTranslateX, points.length, reduceMotion]);

  if (points.length === 0) {
    return (
      <View style={styles.emptyWrap}>
        <Text style={[styles.emptyText, isGlass ? styles.emptyTextGlass : null]}>
          {emptyLabel}
        </Text>
      </View>
    );
  }

  const selectedPoint = points[safeSelectedIdx];

  const rawMax = points.reduce(
    (max, p) => Math.max(max, p.primaryValue, p.secondaryValue),
    0
  );
  const scaleMax =
    rawMax <= 0 ? 4 : rawMax <= 4 ? 4 : Math.ceil(rawMax / 2) * 2;
  const scaleMid = Math.round(scaleMax / 2);

  // Dimensi area plot SVG (sisakan ruang atas untuk pil putih mengambang)
  const pillHeaderSpace = 34;
  const topPad = 10;
  const bottomPad = 8;
  const svgHeight = Math.max(116, height - pillHeaderSpace);
  const drawableHeight = svgHeight - topPad - bottomPad;
  const baselineY = topPad + drawableHeight;

  const valueToY = (val: number): number => {
    const clamped = Math.max(0, Math.min(scaleMax, val));
    return baselineY - (clamped / scaleMax) * drawableHeight;
  };

  const primaryCoords: Coord[] = points.map((p, i) => ({
    x: points.length === 1 ? plotWidth / 2 : sidePad + i * stepX,
    y: valueToY(p.primaryValue),
  }));

  const secondaryCoords: Coord[] = points.map((p, i) => ({
    x: points.length === 1 ? plotWidth / 2 : sidePad + i * stepX,
    y: valueToY(p.secondaryValue),
  }));

  const primaryPath = buildRoundedLinePath(primaryCoords, 10);
  const secondaryPath = buildRoundedLinePath(secondaryCoords, 10);
  const primaryAreaPath = buildClosedAreaPath(
    primaryPath,
    primaryCoords,
    baselineY
  );
  const secondaryAreaPath = buildClosedAreaPath(
    secondaryPath,
    secondaryCoords,
    baselineY
  );

  const activePrimaryCoord = primaryCoords[safeSelectedIdx];
  const activeSecondaryCoord = secondaryCoords[safeSelectedIdx];

  const pillarWidth = 28;
  const pillarTopY = 2;
  const pillarHeight = Math.max(24, baselineY - pillarTopY + 4);

  const handlePlotLayout = (e: LayoutChangeEvent) => {
    const w = Math.floor(e.nativeEvent.layout.width);
    if (w > 40 && Math.abs(w - plotWidth) > 1) {
      setPlotWidth(w);
    }
  };

  const handlePillLayout = (e: LayoutChangeEvent) => {
    const w = Math.ceil(e.nativeEvent.layout.width);
    if (w > 0 && Math.abs(w - pillWidth) > 1) {
      setPillWidth(w);
    }
  };

  const totalAreaGradId = `totalArea_${uid}`;
  const doneAreaGradId = `doneArea_${uid}`;
  const pillarGradId = `pillar_${uid}`;

  // Tirai ganda GPU (useNativeDriver: true) untuk sapuan kiri -> kanan tanpa re-render SVG
  const curtainX = revealProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [-plotWidth, 0],
  });
  const counterCurtainX = revealProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [plotWidth, 0],
  });

  return (
    <View style={styles.root}>
      <View style={styles.chartBody}>
        {/* Sumbu Y di kiri */}
        <View
          style={[
            styles.yAxisCol,
            {
              marginTop: pillHeaderSpace + topPad - 5,
              height: drawableHeight + 10,
            },
          ]}
        >
          <Text style={[styles.yTick, isGlass ? styles.yTickGlass : null]}>
            {scaleMax}
          </Text>
          <Text style={[styles.yTick, isGlass ? styles.yTickGlass : null]}>
            {scaleMid}
          </Text>
          <Text style={[styles.yTick, isGlass ? styles.yTickGlass : null]}>
            0
          </Text>
        </View>

        {/* Kanvas garis + pil mengambang + sumbu X */}
        <View style={styles.plotColumn} onLayout={handlePlotLayout}>
          {/* Pil mengambang yang muncul lembut lalu meluncur mulus di atas pilar sorot */}
          <View style={[styles.floatingPillTrack, { height: pillHeaderSpace }]}>
            {selectedPoint ? (
              <Animated.View
                onLayout={handlePillLayout}
                style={[
                  styles.floatingPill,
                  isGlass ? styles.floatingPillGlass : null,
                  {
                    opacity: highlightOpacity,
                    transform: [
                      { translateX: pillTranslateX },
                      { scale: pillRevealScale },
                    ],
                  },
                ]}
                accessible
                accessibilityLiveRegion="polite"
                accessibilityLabel={`${selectedPoint.tooltipTitle}: ${primaryLabel} ${selectedPoint.primaryValue}, ${secondaryLabel} ${selectedPoint.secondaryValue}`}
              >
                <Text
                  style={[
                    styles.floatingPillPrimary,
                    isGlass ? styles.floatingPillPrimaryGlass : null,
                  ]}
                >
                  {selectedPoint.primaryValue}
                </Text>
                <Text
                  style={[
                    styles.floatingPillSep,
                    isGlass ? styles.floatingPillSepGlass : null,
                  ]}
                >
                  ·
                </Text>
                <Text
                  style={[
                    styles.floatingPillSecondary,
                    isGlass ? styles.floatingPillSecondaryGlass : null,
                  ]}
                >
                  {selectedPoint.secondaryValue} sls
                </Text>
              </Animated.View>
            ) : null}
          </View>

          {/* Area Grafik SVG dengan sapuan kiri-ke-kanan */}
          <View style={[styles.svgFrame, { height: svgHeight }]}>
            {svgSupported ? (
              <>
                {/* Lapisan 1: Garis kisi horizontal stabil */}
                <Svg
                  width={plotWidth}
                  height={svgHeight}
                  style={StyleSheet.absoluteFill}
                >
                  <Line
                    x1={0}
                    y1={topPad}
                    x2={plotWidth}
                    y2={topPad}
                    stroke={gridStrokeColor}
                    strokeWidth={1}
                  />
                  <Line
                    x1={0}
                    y1={topPad + drawableHeight / 2}
                    x2={plotWidth}
                    y2={topPad + drawableHeight / 2}
                    stroke={gridStrokeColor}
                    strokeWidth={1}
                  />
                  <Line
                    x1={0}
                    y1={baselineY}
                    x2={plotWidth}
                    y2={baselineY}
                    stroke={gridStrokeColor}
                    strokeWidth={1}
                  />
                </Svg>

                {/* Lapisan 2: Area gradasi & kedua garis tersapu mulus dari kiri ke kanan */}
                <Animated.View
                  pointerEvents="none"
                  style={[
                    StyleSheet.absoluteFill,
                    styles.curtainMask,
                    { transform: [{ translateX: curtainX }] },
                  ]}
                >
                  <Animated.View
                    style={[
                      StyleSheet.absoluteFill,
                      { transform: [{ translateX: counterCurtainX }] },
                    ]}
                  >
                    <Svg width={plotWidth} height={svgHeight}>
                      <Defs>
                        <LinearGradient
                          id={totalAreaGradId}
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <Stop
                            offset="0%"
                            stopColor={
                              isGlass
                                ? theme.colors.accent
                                : resolvedPrimaryColor
                            }
                            stopOpacity={isGlass ? '0.30' : '0.18'}
                          />
                          <Stop
                            offset="65%"
                            stopColor={theme.colors.primary}
                            stopOpacity={isGlass ? '0.10' : '0.05'}
                          />
                          <Stop
                            offset="100%"
                            stopColor={theme.colors.primary}
                            stopOpacity="0"
                          />
                        </LinearGradient>

                        <LinearGradient
                          id={doneAreaGradId}
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <Stop
                            offset="0%"
                            stopColor={resolvedSecondaryColor}
                            stopOpacity={isGlass ? '0.22' : '0.16'}
                          />
                          <Stop
                            offset="100%"
                            stopColor={resolvedSecondaryColor}
                            stopOpacity="0"
                          />
                        </LinearGradient>
                      </Defs>

                      {primaryAreaPath ? (
                        <Path
                          d={primaryAreaPath}
                          fill={`url(#${totalAreaGradId})`}
                        />
                      ) : null}
                      {secondaryAreaPath ? (
                        <Path
                          d={secondaryAreaPath}
                          fill={`url(#${doneAreaGradId})`}
                        />
                      ) : null}

                      {/* Garis 2: Selesai */}
                      {secondaryPath ? (
                        <>
                          <Path
                            d={secondaryPath}
                            fill="none"
                            stroke={resolvedSecondaryColor}
                            strokeWidth={5.5}
                            strokeOpacity={isGlass ? 0.26 : 0.16}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                          <Path
                            d={secondaryPath}
                            fill="none"
                            stroke={resolvedSecondaryColor}
                            strokeWidth={2.4}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </>
                      ) : null}

                      {/* Garis 1: Total */}
                      {primaryPath ? (
                        <>
                          <Path
                            d={primaryPath}
                            fill="none"
                            stroke={
                              isGlass
                                ? theme.colors.primarySoft
                                : theme.colors.accent
                            }
                            strokeWidth={6}
                            strokeOpacity={isGlass ? 0.22 : 0.16}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                          <Path
                            d={primaryPath}
                            fill="none"
                            stroke={resolvedPrimaryColor}
                            strokeWidth={2.6}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </>
                      ) : null}
                    </Svg>
                  </Animated.View>
                </Animated.View>

                {/* Lapisan 3: Pilar sorot vertikal & titik aktif muncul lembut */}
                <Animated.View
                  pointerEvents="none"
                  style={[
                    StyleSheet.absoluteFill,
                    { opacity: highlightOpacity },
                  ]}
                >
                  <Svg width={plotWidth} height={svgHeight}>
                    <Defs>
                      <LinearGradient
                        id={pillarGradId}
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <Stop
                          offset="0%"
                          stopColor={
                            isGlass
                              ? theme.colors.white
                              : theme.colors.primarySoft
                          }
                          stopOpacity={isGlass ? '0.28' : '0.92'}
                        />
                        <Stop
                          offset="55%"
                          stopColor={theme.colors.primarySoft}
                          stopOpacity={isGlass ? '0.14' : '0.45'}
                        />
                        <Stop
                          offset="100%"
                          stopColor={
                            isGlass
                              ? theme.colors.white
                              : theme.colors.primarySoft
                          }
                          stopOpacity={isGlass ? '0.04' : '0.08'}
                        />
                      </LinearGradient>
                    </Defs>

                    <Rect
                      x={activeX - pillarWidth / 2}
                      y={pillarTopY}
                      width={pillarWidth}
                      height={pillarHeight}
                      rx={pillarWidth / 2}
                      fill={`url(#${pillarGradId})`}
                    />

                    {activeSecondaryCoord ? (
                      <Circle
                        cx={activeSecondaryCoord.x}
                        cy={activeSecondaryCoord.y}
                        r={4.2}
                        fill={resolvedSecondaryColor}
                        stroke={theme.colors.white}
                        strokeWidth={2}
                      />
                    ) : null}

                    {activePrimaryCoord ? (
                      <>
                        <Circle
                          cx={activePrimaryCoord.x}
                          cy={activePrimaryCoord.y}
                          r={8.5}
                          fill={
                            isGlass ? theme.colors.white : resolvedPrimaryColor
                          }
                          fillOpacity={isGlass ? 0.22 : 0.16}
                        />
                        <Circle
                          cx={activePrimaryCoord.x}
                          cy={activePrimaryCoord.y}
                          r={4.5}
                          fill={
                            isGlass ? theme.colors.white : resolvedPrimaryColor
                          }
                          stroke={theme.colors.white}
                          strokeWidth={isGlass ? 0 : 2}
                        />
                      </>
                    ) : null}
                  </Svg>
                </Animated.View>
              </>
            ) : (
              /* Fallback aman bila APK dev build lama belum memiliki RNSVGSvgView */
              <Animated.View
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFill,
                  styles.curtainMask,
                  { transform: [{ translateX: curtainX }] },
                ]}
              >
                <Animated.View
                  style={[
                    StyleSheet.absoluteFill,
                    { transform: [{ translateX: counterCurtainX }] },
                  ]}
                >
                  <View style={styles.fallbackBarsRow}>
                    {points.map((p, idx) => {
                      const isSel = idx === safeSelectedIdx;
                      const h1 =
                        p.primaryValue > 0
                          ? Math.max(
                              6,
                              Math.round(
                                (p.primaryValue / scaleMax) * drawableHeight
                              )
                            )
                          : 2;
                      const h2 =
                        p.secondaryValue > 0
                          ? Math.max(
                              6,
                              Math.round(
                                (p.secondaryValue / scaleMax) * drawableHeight
                              )
                            )
                          : 2;
                      return (
                        <View
                          key={p.key}
                          style={[
                            styles.fallbackCol,
                            isSel
                              ? isGlass
                                ? styles.fallbackColActiveGlass
                                : styles.fallbackColActive
                              : null,
                          ]}
                        >
                          <View
                            style={[
                              styles.fallbackBar,
                              {
                                height: h1,
                                backgroundColor: resolvedPrimaryColor,
                              },
                            ]}
                          />
                          <View
                            style={[
                              styles.fallbackBar,
                              {
                                height: h2,
                                backgroundColor: resolvedSecondaryColor,
                              },
                            ]}
                          />
                        </View>
                      );
                    })}
                  </View>
                </Animated.View>
              </Animated.View>
            )}

            {/* Lapisan sentuh interaktif untuk memilih titik tanggal mana pun */}
            <View style={styles.touchOverlayRow}>
              {points.map((p, idx) => (
                <Pressable
                  key={p.key}
                  onPress={() => setSelectedIndex(idx)}
                  accessibilityRole="button"
                  accessibilityLabel={
                    p.accessibilityLabel ??
                    `${p.tooltipTitle}: ${primaryLabel} ${p.primaryValue}, ${secondaryLabel} ${p.secondaryValue}`
                  }
                  accessibilityState={{ selected: idx === safeSelectedIdx }}
                  style={styles.touchSlice}
                />
              ))}
            </View>
          </View>

          {/* Label Sumbu X dengan lingkaran sorot kaca pada tanggal terpilih */}
          <View style={styles.xAxisRow}>
            {points.map((p, idx) => {
              const isSel = idx === safeSelectedIdx;
              return (
                <PressableScale
                  key={p.key}
                  onPress={() => setSelectedIndex(idx)}
                  hitSlop={4}
                  scaleTo={0.91}
                  containerStyle={styles.xAxisCell}
                  accessibilityRole="button"
                  accessibilityLabel={`Pilih ${p.tooltipTitle}`}
                  accessibilityState={{ selected: isSel }}
                  style={styles.xAxisCellInner}
                >
                  <View
                    style={[
                      styles.xLabelPill,
                      isSel
                        ? isGlass
                          ? styles.xLabelPillActiveGlass
                          : styles.xLabelPillActive
                        : null,
                    ]}
                  >
                    <Text
                      style={[
                        styles.xLabelText,
                        isGlass ? styles.xLabelTextGlass : null,
                        isSel
                          ? isGlass
                            ? styles.xLabelTextActiveGlass
                            : styles.xLabelTextActive
                          : null,
                      ]}
                      numberOfLines={1}
                    >
                      {p.label}
                    </Text>
                  </View>
                </PressableScale>
              );
            })}
          </View>
        </View>
      </View>

      {/* Legenda 2 garis */}
      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View
            style={[
              styles.legendLineSwatch,
              { backgroundColor: resolvedPrimaryColor },
            ]}
          />
          <Text
            style={[styles.legendLabel, isGlass ? styles.legendLabelGlass : null]}
          >
            {primaryLabel}
          </Text>
        </View>
        <View style={styles.legendItem}>
          <View
            style={[
              styles.legendLineSwatch,
              { backgroundColor: resolvedSecondaryColor },
            ]}
          />
          <Text
            style={[styles.legendLabel, isGlass ? styles.legendLabelGlass : null]}
          >
            {secondaryLabel}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: theme.spacing.md,
  },
  emptyWrap: {
    paddingVertical: theme.spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontFamily: theme.fonts.sansRegular,
    fontSize: 13,
    color: theme.colors.slateText,
    textAlign: 'center',
  },
  emptyTextGlass: {
    color: theme.colors.glass.textSecondary,
  },
  chartBody: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.sm,
  },
  yAxisCol: {
    width: 24,
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  yTick: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 10,
    lineHeight: 12,
    color: theme.colors.slateText,
    fontVariant: ['tabular-nums'],
  },
  yTickGlass: {
    color: theme.colors.glass.textMuted,
  },
  plotColumn: {
    flex: 1,
  },
  floatingPillTrack: {
    position: 'relative',
    width: '100%',
    justifyContent: 'center',
  },
  floatingPill: {
    position: 'absolute',
    top: 2,
    left: 0,
    minWidth: 96,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 5,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.primary,
    ...theme.shadows.soft,
  },
  floatingPillGlass: {
    backgroundColor: theme.colors.glass.ctaSurface,
  },
  floatingPillPrimary: {
    fontFamily: theme.fonts.sansExtraBold,
    fontSize: 12,
    lineHeight: 16,
    color: theme.colors.white,
    fontVariant: ['tabular-nums'],
  },
  floatingPillPrimaryGlass: {
    color: theme.colors.glass.ctaText,
  },
  floatingPillSep: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 12,
    color: theme.colors.onInkSecondary,
  },
  floatingPillSepGlass: {
    color: theme.colors.muted,
  },
  floatingPillSecondary: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 11,
    lineHeight: 16,
    color: theme.colors.primarySoft,
    fontVariant: ['tabular-nums'],
  },
  floatingPillSecondaryGlass: {
    color: theme.colors.slateText,
  },
  svgFrame: {
    width: '100%',
    position: 'relative',
    overflow: 'hidden',
  },
  curtainMask: {
    overflow: 'hidden',
  },
  touchOverlayRow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
  },
  touchSlice: {
    flex: 1,
  },
  fallbackBarsRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    paddingBottom: 8,
  },
  fallbackCol: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
    paddingHorizontal: 4,
    paddingVertical: 4,
    borderRadius: theme.radii.sm,
  },
  fallbackColActive: {
    backgroundColor: theme.colors.primarySoft,
  },
  fallbackColActiveGlass: {
    backgroundColor: theme.colors.glass.surfaceElevated,
  },
  fallbackBar: {
    width: 8,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  xAxisRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
  },
  xAxisCell: {
    flex: 1,
    alignItems: 'center',
  },
  xAxisCellInner: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  xLabelPill: {
    paddingHorizontal: 5,
    paddingVertical: 3,
    borderRadius: theme.radii.pill,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  xLabelPillActive: {
    backgroundColor: theme.colors.primarySoft,
    borderColor: theme.colors.statusBorder.info,
  },
  xLabelPillActiveGlass: {
    backgroundColor: theme.colors.glass.surfaceElevated,
    borderColor: theme.colors.glass.borderHighlight,
  },
  xLabelText: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 10,
    lineHeight: 13,
    color: theme.colors.slateText,
    fontVariant: ['tabular-nums'],
  },
  xLabelTextGlass: {
    color: theme.colors.glass.textMuted,
  },
  xLabelTextActive: {
    fontFamily: theme.fonts.sansBold,
    color: theme.colors.primary,
  },
  xLabelTextActiveGlass: {
    fontFamily: theme.fonts.sansBold,
    color: theme.colors.glass.textPrimary,
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.lg,
    paddingTop: 2,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendLineSwatch: {
    width: 16,
    height: 3,
    borderRadius: theme.radii.pill,
  },
  legendLabel: {
    fontFamily: theme.fonts.sansMedium,
    fontSize: 12,
    color: theme.colors.slateText,
  },
  legendLabelGlass: {
    color: theme.colors.glass.textSecondary,
  },
});
