import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from "react";
import { AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  TROY_OUNCE_GRAMS,
  fetchPrevClose,
  fetchSpot,
  isPlausibleGold,
} from "@/lib/goldMarket";

export { TROY_OUNCE_GRAMS };

const FETCH_INTERVAL_MS = 30_000;
const PREV_CLOSE_INTERVAL_MS = 5 * 60_000;
/** Stop calling the price live once it's this old. */
const LIVE_FOR_MS = 2 * 60_000;
const LAST_SPOT_KEY = "@gold_last_spot_v1";

interface GoldPriceContextValue {
  /** Last real price, USD per troy ounce. 0 until one is known. */
  anchorPrice: number;
  /** Last real price in USD per gram. 0 until one is known. */
  pricePerGram: number;
  /** Yesterday's close, USD per troy ounce; null until known. */
  prevClose: number | null;
  /** Change since yesterday's close; null until known. */
  dayChange: number | null;
  dayChangePct: number | null;
  /** True while the price on screen is from the last couple of minutes */
  isLive: boolean;
}

const GoldPriceContext = createContext<GoldPriceContextValue>({
  anchorPrice: 0,
  pricePerGram: 0,
  prevClose: null,
  dayChange: null,
  dayChangePct: null,
  isLive: false,
});

export function GoldPriceProvider({ children }: { children: ReactNode }) {
  const [anchorPrice, setAnchorPrice] = useState(0);
  const [prevClose, setPrevClose] = useState<number | null>(null);
  const [isLive, setIsLive] = useState(false);
  const liveAt = useRef(0);

  // The last real price fills in straight away, until a live one arrives.
  useEffect(() => {
    AsyncStorage.getItem(LAST_SPOT_KEY)
      .then((raw) => {
        const cached = Number(raw);
        if (!liveAt.current && isPlausibleGold(cached)) setAnchorPrice(cached);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;

    const updatePrice = async () => {
      const price = await fetchSpot();
      if (cancelled) return;
      if (price) {
        liveAt.current = Date.now();
        setAnchorPrice(price);
        AsyncStorage.setItem(LAST_SPOT_KEY, String(price)).catch(() => {});
      }
      setIsLive(Date.now() - liveAt.current < LIVE_FOR_MS);
    };
    const updateClose = async () => {
      const close = await fetchPrevClose();
      if (!cancelled && close) setPrevClose(close);
    };
    const updateAll = () => updatePrice().then(updateClose);

    updateAll();
    const priceTimer = setInterval(updatePrice, FETCH_INTERVAL_MS);
    const closeTimer = setInterval(updateClose, PREV_CLOSE_INTERVAL_MS);
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") updateAll();
    });
    return () => {
      cancelled = true;
      clearInterval(priceTimer);
      clearInterval(closeTimer);
      sub.remove();
    };
  }, []);

  const value = useMemo(() => {
    const known = anchorPrice > 0 && prevClose !== null;
    return {
      anchorPrice,
      pricePerGram: anchorPrice / TROY_OUNCE_GRAMS,
      prevClose,
      dayChange: known ? anchorPrice - prevClose : null,
      dayChangePct: known ? (anchorPrice / prevClose - 1) * 100 : null,
      isLive,
    };
  }, [anchorPrice, prevClose, isLive]);

  return <GoldPriceContext.Provider value={value}>{children}</GoldPriceContext.Provider>;
}

export function useGoldPrice(): GoldPriceContextValue {
  return useContext(GoldPriceContext);
}
