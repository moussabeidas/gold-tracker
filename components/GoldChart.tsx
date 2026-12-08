import React, { useState, useCallback, useMemo, useEffect } from "react";
import { PanResponder, StyleSheet, View, useWindowDimensions } from "react-native";
import Svg, { Path, Defs, LinearGradient, Stop, Line, Circle } from "react-native-svg";
import { Easing, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";

import { PricePoint } from "@/hooks/useGoldData";
import { LineReveal, type XY } from "@/components/LineReveal";
import Colors from "@/constants/colors";

export const CHART_HEIGHT = 210;
// Room on the right for the glowing dot
const RIGHT = 20;
// More points than this can't be seen; fewer keep the path cheap.
const MAX_PATH_POINTS = 140;

function thin(data: PricePoint[]): PricePoint[] {
  if (data.length <= MAX_PATH_POINTS) return data;
  const stride = Math.ceil(data.length / MAX_PATH_POINTS);
  const out = data.filter((_, i) => i % stride === 0);
  if (out[out.length - 1] !== data[data.length - 1]) out.push(data[data.length - 1]);
  return out;
}

function curve(points: XY[]): string {
  return points
    .map((p, i) => {
      if (!i) return `M ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
      const q = points[i - 1];
      const mid = ((q.x + p.x) / 2).toFixed(1);
      return `C ${mid} ${q.y.toFixed(1)} ${mid} ${p.y.toFixed(1)} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
    })
    .join(" ");
}

interface GoldChartProps {
  data: PricePoint[];
  onScrub?: (price: number | null, index: number | null) => void;
}

function GoldChartInner({ data, onScrub }: GoldChartProps) {
  const [scrubX, setScrubX] = useState<number | null>(null);
  // Follows the window, so the chart re-fits when iPhone Duo opens or closes.
  const { width: chartW } = useWindowDimensions();
  const lineW = chartW - RIGHT;
  const gold = Colors.dark.gold;

  // Mounted afresh for each range, so each one draws itself.
  const calm = useReducedMotion();
  const progress = useSharedValue(calm ? 1 : 0);
  useEffect(() => {
    if (calm) return;
    progress.value = withTiming(1, { duration: 1300, easing: Easing.bezier(0.4, 0, 0.2, 1) });
  }, [calm, progress]);

  const { yFor, points } = useMemo(() => {
    const prices = data.map((d) => d.price);
    const min = Math.min(...prices);
    const span = Math.max(...prices) - min || 1;
    const y = (p: number) => CHART_HEIGHT - 12 - ((p - min) / span) * (CHART_HEIGHT - 44);
    const shown = thin(data);
    return {
      yFor: y,
      points: shown.map((d, i) => ({
        x: shown.length > 1 ? (i / (shown.length - 1)) * lineW : lineW,
        y: y(d.price),
      })),
    };
  }, [data, lineW]);

  const path = useMemo(() => curve(points), [points]);

  const indexFor = useCallback(
    (x: number) => Math.round(Math.min(Math.max(x / lineW, 0), 1) * Math.max(data.length - 1, 0)),
    [data.length, lineW]
  );

  // Claim the gesture only for horizontal drags so vertical scrolling
  // that starts on the chart passes through to the ScrollView.
  const panResponder = useMemo(() => {
    const move = (x: number) => {
      const i = indexFor(x);
      setScrubX(Math.min(Math.max(x, 0), lineW));
      onScrub?.(data[i]?.price ?? null, i);
    };
    const end = () => {
      setScrubX(null);
      onScrub?.(null, null);
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_e, gs) =>
        Math.abs(gs.dx) > 8 && Math.abs(gs.dx) > Math.abs(gs.dy) * 1.4,
      onPanResponderGrant: (e) => move(e.nativeEvent.pageX),
      onPanResponderMove: (e) => move(e.nativeEvent.pageX),
      onPanResponderRelease: end,
      onPanResponderTerminate: end,
    });
  }, [data, indexFor, lineW, onScrub]);

  const scrubY =
    scrubX !== null && data.length ? yFor(data[indexFor(scrubX)]?.price ?? data[0].price) : null;

  return (
    <View style={{ width: chartW, height: CHART_HEIGHT }} {...panResponder.panHandlers}>
      <LineReveal
        progress={progress}
        width={chartW}
        height={CHART_HEIGHT}
        line={points}
        color={gold}
        showPen={scrubX === null}
      >
        <Svg width={chartW} height={CHART_HEIGHT} pointerEvents="none">
          <Defs>
            <LinearGradient id="goldArea" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={gold} stopOpacity="0.34" />
              <Stop offset="1" stopColor={gold} stopOpacity="0" />
            </LinearGradient>
            <LinearGradient id="goldLine" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={Colors.dark.goldDim} />
              <Stop offset="0.6" stopColor={gold} />
              <Stop offset="1" stopColor={Colors.dark.goldLight} />
            </LinearGradient>
          </Defs>
          <Path d={`${path} L ${lineW} ${CHART_HEIGHT} L 0 ${CHART_HEIGHT} Z`} fill="url(#goldArea)" />
          <Path d={path} fill="none" stroke={gold} strokeOpacity={0.14} strokeWidth={6} strokeLinejoin="round" />
          <Path
            d={path}
            fill="none"
            stroke="url(#goldLine)"
            strokeWidth={2.4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      </LineReveal>

      {scrubX !== null && scrubY !== null && (
        <Svg width={chartW} height={CHART_HEIGHT} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Line
            x1={scrubX}
            y1={0}
            x2={scrubX}
            y2={CHART_HEIGHT}
            stroke={Colors.dark.goldLight}
            strokeOpacity={0.4}
            strokeWidth={1}
            strokeDasharray="4 3"
          />
          <Circle cx={scrubX} cy={scrubY} r={10} fill={gold} fillOpacity={0.25} />
          <Circle cx={scrubX} cy={scrubY} r={5} fill={gold} strokeWidth={1.5} stroke="#FFF6D6" />
        </Svg>
      )}
    </View>
  );
}

export const GoldChart = React.memo(GoldChartInner);
