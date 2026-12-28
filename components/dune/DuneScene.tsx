import React, { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { PixelRatio, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { GLView, type ExpoWebGLRenderingContext } from "expo-gl";
import { useIsFocused } from "expo-router";
import { useReducedMotion } from "react-native-reanimated";
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";

import { DuneEngine } from "./engine";
import { SCENE_LIGHT, type Daylight } from "@/lib/daylight";
import { SAMPLES } from "@/lib/ridge";

// Pixels drawn per point. Sand and sky look the same at 2 as at 3, for less
// than half the work.
const DENSITY = 2;

const rgb = (c: number[], k = 1) =>
  `rgb(${c.map((v) => Math.round(Math.min(v * k, 1) * 255)).join(",")})`;

/**
 * The same dune as a plain drawing. On screen for the moment before the real
 * one is ready, and on any phone that can't draw the real one, so there is
 * always a chart.
 */
function DuneDrawing({ ridge, light, width, height, base }: Omit<Props, "ref" | "style">) {
  const l = SCENE_LIGHT[light];
  const crest = useMemo(() => {
    let d = "";
    for (let i = 0; i < SAMPLES; i += 6) {
      const x = (i / (SAMPLES - 1)) * width;
      d += `${i ? "L" : "M"}${x.toFixed(1)} ${ridge[i].toFixed(1)}`;
    }
    return d;
  }, [ridge, width]);

  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id="duneSky" x1="0" y1="0" x2="0" y2={base / height}>
          <Stop offset="0.1" stopColor={rgb(l.top)} />
          <Stop offset="0.6" stopColor={rgb(l.mid)} />
          <Stop offset="0.9" stopColor={rgb(l.hor)} />
        </LinearGradient>
        <LinearGradient id="duneSand" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={rgb([l.sunC[0] * 0.86, l.sunC[1] * 0.6, l.sunC[2] * 0.4], 0.8)} />
          <Stop offset="0.45" stopColor={rgb([l.amb[0], l.amb[1] * 0.8, l.amb[2] * 0.5], 1.2)} />
          <Stop offset="1" stopColor={rgb([l.amb[0], l.amb[1] * 0.75, l.amb[2] * 0.45], 0.5)} />
        </LinearGradient>
      </Defs>
      <Rect width={width} height={height} fill="url(#duneSky)" />
      {l.disc > 0 && (
        <Circle cx={l.sun[0] * width} cy={base - l.sun[1]} r={20} fill={rgb(l.sunC, 1.3)} opacity={l.disc} />
      )}
      <Path d={`${crest}L${width} ${height}L0 ${height}Z`} fill="url(#duneSand)" />
      <Path d={crest} fill="none" stroke="#FFF1C2" strokeWidth={2} strokeLinejoin="round" />
    </Svg>
  );
}

export interface DuneHandle {
  /** Call when someone touches the screen: keeps the sand moving. */
  wake: () => void;
}

interface Props {
  ref?: React.Ref<DuneHandle>;
  /** Height of the crest from the top of the screen (see lib/ridge.ts) */
  ridge: Float32Array;
  light: Daylight;
  width: number;
  height: number;
  /** The sand line, from the top of the screen */
  base: number;
  style?: StyleProp<ViewStyle>;
}

function DuneSceneInner({ ref, ridge, light, width, height, base, style }: Props) {
  const calm = useReducedMotion();
  const focused = useIsFocused();
  const engine = useRef<DuneEngine | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const latest = useRef({ ridge, light, focused });
  useEffect(() => {
    latest.current = { ridge, light, focused };
  });

  const start = useCallback(
    (gl: ExpoWebGLRenderingContext) => {
      const now = latest.current;
      try {
        engine.current = new DuneEngine(gl, { width, base }, now.ridge, now.light, calm);
        if (now.focused) engine.current.play();
        setState("ready");
      } catch (e) {
        if (__DEV__) console.warn("[dune]", e);
        setState("failed");
      }
    },
    [width, base, calm]
  );

  useEffect(() => engine.current?.setRidge(ridge), [ridge]);
  useEffect(() => engine.current?.setLight(light), [light]);
  useEffect(() => {
    if (focused) engine.current?.play();
    else engine.current?.pause();
  }, [focused]);
  useEffect(
    () => () => {
      engine.current?.pause();
      engine.current = null;
    },
    []
  );
  useImperativeHandle(ref, () => ({ wake: () => engine.current?.wake() }), []);

  const shrink = Math.min(DENSITY / PixelRatio.get(), 1);
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.scene, style]}>
      {state !== "ready" && (
        <DuneDrawing ridge={ridge} light={light} width={width} height={height} base={base} />
      )}
      {state !== "failed" && (
        <View
          style={[
            styles.canvas,
            {
              width: width * shrink,
              height: height * shrink,
              transform: [{ scale: 1 / shrink }],
              opacity: state === "ready" ? 1 : 0,
            },
          ]}
        >
          <GLView style={StyleSheet.absoluteFill} msaaSamples={0} onContextCreate={start} />
        </View>
      )}
    </View>
  );
}

/** The live dune behind the Gold screen. Its crest is the price line. */
export function DuneScene(props: Props) {
  // A new size (iPhone Duo opening or closing) needs a new drawing surface.
  return <DuneSceneInner key={`${props.width}x${props.height}x${props.base}`} {...props} />;
}

const styles = StyleSheet.create({
  scene: {
    overflow: "hidden",
    backgroundColor: "#0C0A07",
  },
  canvas: {
    position: "absolute",
    left: 0,
    top: 0,
    transformOrigin: "top left",
  },
});
