import { createContext, useCallback, useContext, useState } from "react";
import { useFocusEffect } from "expo-router";

// The light on the Gold and Portfolio scenes follows the clock on the phone.

export type Daylight = "dawn" | "day" | "dusk" | "night";

type RGB = [number, number, number];

export interface SceneLight {
  /** Sky: overhead, halfway down, at the horizon */
  top: RGB;
  mid: RGB;
  hor: RGB;
  sunC: RGB;
  amb: RGB;
  /** Direction the light comes from */
  L: RGB;
  /** Sun or moon: how far across the screen (0 to 1), and height above the sand */
  sun: [number, number];
  /** 1 when the sun itself is in view */
  disc: number;
  stars: number;
}

export const SCENE_LIGHT: Record<Daylight, SceneLight> = {
  dawn: {
    top: [0.075, 0.08, 0.155], mid: [0.32, 0.215, 0.27], hor: [0.93, 0.6, 0.4],
    sunC: [1, 0.66, 0.4], amb: [0.25, 0.2, 0.27], L: [-0.8, 0.3, 0.42],
    sun: [0.229, 222], disc: 0.8, stars: 0.25,
  },
  day: {
    top: [0.115, 0.205, 0.3], mid: [0.29, 0.39, 0.45], hor: [0.8, 0.69, 0.5],
    sunC: [0.66, 0.53, 0.33], amb: [0.21, 0.2, 0.2], L: [-0.42, 0.72, 0.16],
    sun: [0.299, 484], disc: 0, stars: 0,
  },
  dusk: {
    top: [0.045, 0.035, 0.028], mid: [0.2, 0.115, 0.052], hor: [0.9, 0.545, 0.2],
    sunC: [1, 0.63, 0.26], amb: [0.17, 0.12, 0.092], L: [0.8, 0.27, 0.4],
    sun: [0.791, 222], disc: 1, stars: 0.12,
  },
  night: {
    top: [0.02, 0.022, 0.036], mid: [0.045, 0.052, 0.088], hor: [0.135, 0.13, 0.17],
    sunC: [0.52, 0.55, 0.66], amb: [0.066, 0.072, 0.115], L: [0.62, 0.5, 0.18],
    sun: [0.791, 378], disc: 0, stars: 0.9,
  },
};

/** What the glass cards and the shade behind the headline are tinted with. */
const TINT: Record<Daylight, string> = {
  dawn: "11,10,18",
  day: "22,20,18",
  dusk: "14,11,7",
  night: "8,9,13",
};

export const tint = (light: Daylight, alpha: number) => `rgba(${TINT[light]},${alpha})`;

export function daylightAt(date: Date): Daylight {
  const h = date.getHours();
  if (h >= 5 && h < 8) return "dawn";
  if (h >= 8 && h < 17) return "day";
  if (h >= 17 && h < 20) return "dusk";
  return "night";
}

/** The light right now. Looks at the clock when the screen opens, then every few minutes. */
export function useDaylight(): Daylight {
  const [light, setLight] = useState(() => daylightAt(new Date()));
  useFocusEffect(
    useCallback(() => {
      const look = () => setLight(daylightAt(new Date()));
      look();
      const timer = setInterval(look, 5 * 60_000);
      return () => clearInterval(timer);
    }, [])
  );
  return light;
}

/** Tells the glass on a screen which light it stands in. */
export const DaylightContext = createContext<Daylight>("dusk");
export const useSceneLight = () => useContext(DaylightContext);
