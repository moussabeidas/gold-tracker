import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { track, flush } from "@/lib/analytics";
import { askForRatingAfterWin } from "@/lib/rating";
import { acqProps } from "@/lib/acquisition";
import type { GoldType } from "@/lib/goldType";

export interface GoldPurchase {
  id: string;
  type: GoldType;
  name: string;
  /** Grams of pure gold: every value, chart, alert and widget uses this. */
  weightGrams: number;
  /** What it weighs on a scale, when that isn't all gold (below 24K). */
  grossGrams?: number;
  /** Missing on gold saved before 1.2.5, which was counted as pure. */
  karat?: number;
  pricePaid: number;
  purchaseDate: string;
  imageUri?: string;
  notes?: string;
  createdAt: number;
}

interface PortfolioContextValue {
  purchases: GoldPurchase[];
  isLoading: boolean;
  addPurchase: (purchase: Omit<GoldPurchase, "id" | "createdAt">) => Promise<void>;
  updatePurchase: (
    id: string,
    changes: Partial<Omit<GoldPurchase, "id" | "createdAt">>
  ) => Promise<void>;
  removePurchase: (id: string) => Promise<void>;
  totalWeightGrams: number;
  totalInvested: number;
}

const PortfolioContext = createContext<PortfolioContextValue>({
  purchases: [],
  isLoading: true,
  addPurchase: async () => {},
  updatePurchase: async () => {},
  removePurchase: async () => {},
  totalWeightGrams: 0,
  totalInvested: 0,
});

const STORAGE_KEY = "@gold_portfolio_purchases";

export function PortfolioProvider({
  children,
  userId,
}: {
  children: ReactNode;
  userId?: string | null;
}) {
  const [purchases, setPurchases] = useState<GoldPurchase[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const storageKey = userId ? `${STORAGE_KEY}_${userId}` : STORAGE_KEY;

  useEffect(() => {
    (async () => {
      try {
        let raw = await AsyncStorage.getItem(storageKey);
        // Gold added before signing in lives under the anonymous key; carry
        // it into the account the first time they sign in.
        if (!raw && userId) {
          const anon = await AsyncStorage.getItem(STORAGE_KEY);
          if (anon) {
            await AsyncStorage.setItem(storageKey, anon);
            await AsyncStorage.removeItem(STORAGE_KEY);
            raw = anon;
          }
        }
        if (raw) {
          setPurchases(JSON.parse(raw));
        } else {
          setPurchases([]);
        }
      } catch {
        setPurchases([]);
      } finally {
        setIsLoading(false);
      }
    })();
  }, [storageKey, userId]);

  const persist = useCallback(
    async (items: GoldPurchase[]) => {
      await AsyncStorage.setItem(storageKey, JSON.stringify(items));
    },
    [storageKey]
  );

  const addPurchase = useCallback(
    async (purchase: Omit<GoldPurchase, "id" | "createdAt">) => {
      const newItem: GoldPurchase = {
        ...purchase,
        id: Date.now().toString() + Math.random().toString(36).slice(2, 9),
        createdAt: Date.now(),
      };
      setPurchases((prev) => {
        const updated = [newItem, ...prev];
        persist(updated);
        return updated;
      });
      // Flushed immediately: the referral program's server-side check
      // requires this event before a redeemed code counts.
      track("gold_added", {
        type: purchase.type,
        karat: purchase.karat ?? 24,
        ...acqProps(),
      });
      flush().catch(() => {});
      askForRatingAfterWin("gold_added");
    },
    [persist]
  );

  const updatePurchase = useCallback(
    async (
      id: string,
      changes: Partial<Omit<GoldPurchase, "id" | "createdAt">>
    ) => {
      setPurchases((prev) => {
        const updated = prev.map((p) =>
          p.id === id ? { ...p, ...changes } : p
        );
        persist(updated);
        return updated;
      });
    },
    [persist]
  );

  const removePurchase = useCallback(
    async (id: string) => {
      setPurchases((prev) => {
        const updated = prev.filter((p) => p.id !== id);
        persist(updated);
        return updated;
      });
    },
    [persist]
  );

  const totalWeightGrams = purchases.reduce(
    (sum, p) => sum + p.weightGrams,
    0
  );
  const totalInvested = purchases.reduce((sum, p) => sum + p.pricePaid, 0);

  return (
    <PortfolioContext.Provider
      value={{
        purchases,
        isLoading,
        addPurchase,
        updatePurchase,
        removePurchase,
        totalWeightGrams,
        totalInvested,
      }}
    >
      {children}
    </PortfolioContext.Provider>
  );
}

export function usePortfolio() {
  return useContext(PortfolioContext);
}
