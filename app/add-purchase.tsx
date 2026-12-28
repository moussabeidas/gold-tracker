import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  Image,
  ActivityIndicator,
  Alert,
  Platform,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
} from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { usePortfolio, GoldPurchase } from "@/context/PortfolioContext";
import { TROY_OUNCE_GRAMS, useGoldPrice } from "@/context/GoldPriceContext";
import { useCurrency } from "@/context/CurrencyContext";
import { GoldAdded } from "@/components/GoldAdded";
import { fetchGoldPriceOnDate } from "@/lib/goldMarket";
import { parseDecimal, toDecimalText } from "@/lib/decimal";
import { useModalTop } from "@/hooks/useModalTop";
import { scanGoldImage } from "@/lib/goldVision";
import { parseYmd, toYmd, formatYmd } from "@/lib/dates";
import { persistImage, resolveImageUri } from "@/lib/images";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSubscription } from "@/context/SubscriptionContext";
import { track } from "@/lib/analytics";
import { GoldButton } from "@/components/GoldButton";
import { deviceLang } from "@/lib/onboardingCopy";
import { KARATS, defaultKarat, defaultName, pureGrams, type GoldType } from "@/lib/goldType";

const FIRST_GOLD_OFFER_KEY = "@gold_first_gold_offer_shown";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function InputField({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType = "default",
  prefix,
  suffix,
  selectOnFocus = false,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  keyboardType?: "default" | "numeric" | "decimal-pad";
  prefix?: string;
  suffix?: string;
  /** Typing replaces what's there, for a field the app filled in. */
  selectOnFocus?: boolean;
}) {
  return (
    <View style={styles.inputWrapper}>
      <Text style={styles.inputLabel}>{label}</Text>
      <View style={styles.inputRow}>
        {prefix ? <Text style={styles.inputAdorn}>{prefix}</Text> : null}
        <TextInput
          style={styles.textInput}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={Colors.dark.textTertiary}
          keyboardType={keyboardType}
          selectTextOnFocus={selectOnFocus}
          returnKeyType="done"
        />
        {suffix ? <Text style={styles.inputAdornRight}>{suffix}</Text> : null}
      </View>
    </View>
  );
}

export default function AddPurchaseScreen() {
  const insets = useSafeAreaInsets();
  const { addPurchase, updatePurchase, removePurchase, purchases } = usePortfolio();
  const { isPro } = useSubscription();
  const { pricePerGram } = useGoldPrice();
  const { fmt } = useCurrency();
  const { id, from } = useLocalSearchParams<{ id?: string; from?: string }>();
  const editing = id ? purchases.find((p) => p.id === id) : undefined;

  // Which entry point opened the form; compare with gold_added per person.
  useEffect(() => {
    if (!id) {
      track("add_gold_open", { from: from ?? "unknown", holdings: purchases.length });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [type, setType] = useState<GoldType>(editing?.type ?? "jewelry");
  const [karat, setKarat] = useState(
    editing ? editing.karat ?? 24 : defaultKarat("jewelry", deviceLang())
  );
  const [name, setName] = useState(editing?.name ?? "");
  const [weightGrams, setWeightGrams] = useState(
    editing ? toDecimalText(editing.grossGrams ?? editing.weightGrams) : ""
  );
  const [pricePaid, setPricePaid] = useState(
    editing ? toDecimalText(editing.pricePaid, 2) : ""
  );
  const [purchaseDate, setPurchaseDate] = useState(
    editing?.purchaseDate ?? toYmd(new Date())
  );
  const [imageUri, setImageUri] = useState<string | undefined>(
    editing?.imageUri
  );
  const [notes, setNotes] = useState(editing?.notes ?? "");
  const [isSaving, setIsSaving] = useState(false);
  // Set once new gold is saved: shows the "Gold added" moment.
  const [added, setAdded] = useState<{
    name: string;
    grams: number;
    pure: number;
    first: boolean;
  } | null>(null);
  const [imageLoading, setImageLoading] = useState(false);
  const [estimate, setEstimate] = useState<{
    cost: number;
    pricePerOz: number;
    date: string;
  } | null>(null);
  const [estimating, setEstimating] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanSummary, setScanSummary] = useState<string | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [pickerDate, setPickerDate] = useState<Date>(new Date());
  // Once the user types a price or picks a date by hand, stop auto-filling it
  const priceEdited = useRef(!!editing);
  const priceAutoFilled = useRef(false);
  const dateEdited = useRef(!!editing);
  const karatEdited = useRef(!!editing);

  const chooseType = (next: GoldType) => {
    setType(next);
    // Bars are pure gold; the rest start from the usual karat.
    if (next === "bar" || !karatEdited.current) setKarat(defaultKarat(next, deviceLang()));
  };
  const chooseKarat = (next: number) => {
    Haptics.selectionAsync();
    karatEdited.current = true;
    setKarat(next);
  };

  const handlePriceChange = (v: string) => {
    priceEdited.current = true;
    priceAutoFilled.current = false;
    setPricePaid(v);
  };

  // Photo metadata → purchase date (when the user hasn't chosen one)
  const applyExifDate = (asset: ImagePicker.ImagePickerAsset) => {
    if (dateEdited.current) return;
    const exif: any = asset.exif ?? {};
    const raw =
      exif.DateTimeOriginal ??
      exif["{Exif}"]?.DateTimeOriginal ??
      exif.DateTimeDigitized ??
      exif.DateTime ??
      exif["{TIFF}"]?.DateTime;
    if (typeof raw !== "string") return;
    const m = raw.match(/^(\d{4})[:-](\d{2})[:-](\d{2})/);
    if (!m) return;
    const iso = `${m[1]}-${m[2]}-${m[3]}`;
    const parsed = parseYmd(iso);
    if (!parsed || parsed.getTime() > Date.now() + 86400_000) return;
    setPurchaseDate(iso);
  };

  // Read the stamps on the photographed bar/coin (on-device OCR) and
  // prefill whatever the user hasn't typed yet — they review before saving.
  const scanImage = async (uri: string) => {
    setScanning(true);
    setScanSummary(null);
    const result = await scanGoldImage(uri);
    setScanning(false);
    if (!result) return;

    const filled: string[] = [];
    if (result.type) {
      chooseType(result.type);
    }
    if (result.name) {
      setName((prev) => {
        if (prev.trim()) return prev;
        filled.push(result.name!);
        return result.name!;
      });
    }
    if (result.weightGrams) {
      setWeightGrams((prev) => {
        if (prev.trim()) return prev;
        filled.push(`${result.weightGrams}g`);
        return toDecimalText(result.weightGrams!);
      });
    }
    if (filled.length || result.type) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setScanSummary(
        result.name
          ? `Recognized: ${result.name}${result.purity ? ` · ${result.purity} fine` : ""}`
          : "Details recognized from your photo"
      );
    }
  };

  // Look up the real gold price on the purchase date and suggest the
  // market cost for the entered weight.
  useEffect(() => {
    setEstimate(null);
    const weight = parseDecimal(weightGrams);
    const parsedDate = parseYmd(purchaseDate);
    if (!parsedDate || !weight || weight <= 0) return;
    const dateMs = parsedDate.getTime();
    if (dateMs > Date.now() + 86400_000) return;

    let cancelled = false;
    setEstimating(true);
    const timer = setTimeout(() => {
      fetchGoldPriceOnDate(dateMs)
        .then((pricePerOz) => {
          if (cancelled || !pricePerOz) return;
          const cost = (pureGrams(weight, karat) / TROY_OUNCE_GRAMS) * pricePerOz;
          setEstimate({ cost, pricePerOz, date: purchaseDate });
          // Auto-fill unless the user typed their own price
          setPricePaid((prev) => {
            if (priceEdited.current && prev.trim()) return prev;
            priceAutoFilled.current = true;
            return toDecimalText(cost, 2);
          });
        })
        .finally(() => {
          if (!cancelled) setEstimating(false);
        });
    }, 500);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [purchaseDate, weightGrams, karat]);

  const applyEstimate = () => {
    if (!estimate) return;
    Haptics.selectionAsync();
    priceEdited.current = false;
    priceAutoFilled.current = true;
    setPricePaid(toDecimalText(estimate.cost, 2));
  };

  const openDatePicker = () => {
    Haptics.selectionAsync();
    setPickerDate(parseYmd(purchaseDate) ?? new Date());
    setShowDatePicker(true);
  };

  const confirmDate = () => {
    dateEdited.current = true;
    setPurchaseDate(toYmd(pickerDate));
    setShowDatePicker(false);
  };

  const formattedPurchaseDate = formatYmd(purchaseDate, {
    weekday: "short",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  const handlePickImage = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();

    if (status !== "granted") {
      const galleryStatus =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (galleryStatus.status !== "granted") {
        Alert.alert(
          "Permission needed",
          "Please allow camera or photo library access in your settings."
        );
        return;
      }
      const galleryResult = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
        exif: true,
      });
      if (!galleryResult.canceled) {
        setImageUri(galleryResult.assets[0].uri);
        applyExifDate(galleryResult.assets[0]);
        scanImage(galleryResult.assets[0].uri);
      }
      return;
    }

    Alert.alert("Add Photo", "Choose photo source", [
      {
        text: "Take Photo",
        onPress: async () => {
          setImageLoading(true);
          const result = await ImagePicker.launchCameraAsync({
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.8,
            exif: true,
          });
          setImageLoading(false);
          if (!result.canceled) {
            setImageUri(result.assets[0].uri);
            applyExifDate(result.assets[0]);
            scanImage(result.assets[0].uri);
          }
        },
      },
      {
        text: "Choose from Library",
        onPress: async () => {
          const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.8,
            exif: true,
          });
          if (!result.canceled) {
            setImageUri(result.assets[0].uri);
            applyExifDate(result.assets[0]);
            scanImage(result.assets[0].uri);
          }
        },
      },
      { text: "Cancel", style: "cancel" },
    ]);
  };

  const handleSave = async () => {
    const weight = parseDecimal(weightGrams);
    if (!weight || weight <= 0) {
      Alert.alert("How much does it weigh?", "Enter the weight in grams.");
      return;
    }
    const pure = pureGrams(weight, karat);

    setIsSaving(true);

    // Left blank: use gold's price on the purchase date.
    let price = parseDecimal(pricePaid);
    if (!price) {
      const day = parseYmd(purchaseDate);
      const perOz = day ? await fetchGoldPriceOnDate(day.getTime()).catch(() => null) : null;
      if (perOz) price = Math.round((pure / TROY_OUNCE_GRAMS) * perOz * 100) / 100;
      else if (purchaseDate === toYmd(new Date()) && pricePerGram > 0) {
        price = Math.round(pure * pricePerGram * 100) / 100;
      }
    }
    if (!price) {
      setIsSaving(false);
      Alert.alert(
        "What did you pay?",
        "We couldn't look up gold's price for that date. Enter what you paid, or try again when you're online."
      );
      return;
    }

    // Move fresh picker photos out of the volatile cache before saving
    let storedImage = imageUri;
    if (imageUri && imageUri !== editing?.imageUri && imageUri.includes("://")) {
      storedImage = await persistImage(imageUri);
    }

    const record = {
      type,
      name: name.trim() || defaultName(type, karat),
      weightGrams: pure,
      grossGrams: karat < 24 ? weight : undefined,
      karat,
      pricePaid: price,
      purchaseDate,
      imageUri: storedImage,
      notes: notes.trim() || undefined,
    };
    const wasFirst = !editing && purchases.length === 0;
    if (editing) {
      await updatePurchase(editing.id, record);
    } else {
      await addPurchase(record);
    }

    setIsSaving(false);
    if (editing) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } else {
      Keyboard.dismiss();
      setAdded({ name: record.name, grams: weight, pure, first: wasFirst });
    }
  };

  const leaveAfterAdding = async () => {
    router.back();

    // Right after someone sees their first gold valued is when Pro makes
    // the most sense — offer it once, ever.
    if (added?.first && !isPro) {
      const shown = await AsyncStorage.getItem(FIRST_GOLD_OFFER_KEY).catch(() => "1");
      if (!shown) {
        await AsyncStorage.setItem(FIRST_GOLD_OFFER_KEY, "1").catch(() => {});
        // The offer leads with history, so put their (locked) history card
        // on screen behind it first: it sits near the top of Portfolio.
        router.navigate("/(tabs)/portfolio");
        setTimeout(() => {
          router.push({ pathname: "/paywall", params: { from: "first_gold" } });
        }, 2500);
      }
    }
  };

  const handleRemove = () => {
    if (!editing) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert(`Remove ${editing.name}?`, "It will be taken out of your portfolio.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          await removePurchase(editing.id);
          router.back();
        },
      },
    ]);
  };

  const topPad = useModalTop();

  if (added) {
    return (
      <GoldAdded
        title={added.first ? "Your first gold is in" : "Gold added"}
        value={pricePerGram > 0 ? fmt(added.pure * pricePerGram, { decimals: 2 }) : null}
        detail={`${added.name}, ${toDecimalText(added.grams)} g${
          pricePerGram > 0 ? ", at today's price" : ""
        }`}
        onDone={leaveAfterAdding}
      />
    );
  }

  // The intro page about photos leads here, so that comes first for them.
  const photoFirst = !!editing || from === "onboarding_scan";
  const typedWeight = parseDecimal(weightGrams);
  const worth =
    typedWeight && typedWeight > 0 && pricePerGram > 0
      ? pureGrams(typedWeight, karat) * pricePerGram
      : null;

  const photoSection = (
    <View style={styles.photoSection}>
      <Pressable
        style={({ pressed }) => [
          styles.photoButton,
          pressed && { opacity: 0.75 },
        ]}
        onPress={handlePickImage}
      >
        {imageLoading ? (
          <ActivityIndicator color={Colors.dark.gold} />
        ) : imageUri ? (
          <>
            <Image
              source={{ uri: resolveImageUri(imageUri) }}
              style={styles.photoPreview}
            />
            <View style={styles.photoEditBadge}>
              <Feather name="camera" size={12} color={Colors.dark.background} />
            </View>
          </>
        ) : (
          <>
            <View style={styles.photoIcon}>
              <Feather name="camera" size={28} color={Colors.dark.gold} />
            </View>
            <Text style={styles.photoHint}>Tap to photograph</Text>
            <Text style={styles.photoSubhint}>your bar or coin</Text>
          </>
        )}
      </Pressable>
      {scanning ? (
        <View style={styles.scanBanner}>
          <ActivityIndicator size="small" color={Colors.dark.gold} />
          <Text style={styles.scanText}>Reading your gold’s stamps…</Text>
        </View>
      ) : scanSummary ? (
        <View style={styles.scanBanner}>
          <Feather name="zap" size={13} color={Colors.dark.gold} />
          <Text style={styles.scanText}>
            {scanSummary} — review the details below
          </Text>
        </View>
      ) : null}
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      {/* Fixed header — Save stays visible no matter how far you scroll */}
      <View style={[styles.topBar, { paddingTop: topPad }]}>
        <Pressable
          onPress={() => router.back()}
          style={styles.cancelBtn}
        >
          <Text style={styles.cancelText}>Cancel</Text>
        </Pressable>
        <Text style={styles.modalTitle}>
          {editing ? "Edit gold" : "Add your gold"}
        </Text>
        <Pressable
          onPress={handleSave}
          style={({ pressed }) => [
            styles.saveBtn,
            pressed && styles.saveBtnPressed,
            isSaving && styles.saveBtnDisabled,
          ]}
          disabled={isSaving}
        >
          {isSaving ? (
            <ActivityIndicator color={Colors.dark.background} size="small" />
          ) : (
            <Text style={styles.saveText}>Save</Text>
          )}
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: 8,
            paddingBottom: Platform.OS === "web"
              ? insets.bottom + 34
              : insets.bottom + 40,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {photoFirst ? photoSection : null}

        <View style={styles.typeSection}>
          <Text style={styles.sectionLabel}>Type</Text>
          <View style={styles.typeRow}>
            {(["jewelry", "bar", "coin"] as GoldType[]).map((t) => (
              <Pressable
                key={t}
                style={[
                  styles.typeBtn,
                  type === t && styles.typeBtnSelected,
                ]}
                onPress={() => {
                  Haptics.selectionAsync();
                  chooseType(t);
                }}
              >
                <Feather
                  name={t === "bar" ? "layers" : t === "coin" ? "disc" : "circle"}
                  size={16}
                  color={type === t ? Colors.dark.background : Colors.dark.textSecondary}
                />
                <Text
                  style={[
                    styles.typeBtnText,
                    type === t && styles.typeBtnTextSelected,
                  ]}
                >
                  {t === "bar" ? "Bar" : t === "coin" ? "Coin" : "Jewelry"}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.form}>
          {type !== "bar" ? (
            <View style={styles.inputWrapper}>
              <Text style={styles.inputLabel}>Karat</Text>
              <View style={styles.karatRow}>
                {KARATS.map((k) => (
                  <Pressable
                    key={k}
                    style={[styles.karatBtn, karat === k && styles.typeBtnSelected]}
                    onPress={() => chooseKarat(k)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: karat === k }}
                  >
                    <Text
                      style={[styles.typeBtnText, karat === k && styles.typeBtnTextSelected]}
                    >
                      {k}K
                    </Text>
                  </Pressable>
                ))}
              </View>
              {type === "jewelry" ? (
                <Text style={styles.karatHint}>
                  Look for a stamp: 916 is 22K, 875 is 21K, 750 is 18K, 585 is 14K.
                </Text>
              ) : null}
            </View>
          ) : null}
          <InputField
            label="Weight"
            value={weightGrams}
            onChangeText={setWeightGrams}
            placeholder={type === "jewelry" ? "e.g. 8" : toDecimalText(31.1, 2)}
            keyboardType="decimal-pad"
            suffix="grams"
          />
          {worth !== null ? (
            <View style={styles.worth}>
              <Text style={styles.worthLabel}>Worth today</Text>
              <Text style={styles.worthValue}>{fmt(worth, { decimals: 2 })}</Text>
            </View>
          ) : null}
          {!editing ? (
            <GoldButton icon="plus" label="Add to my gold" busy={isSaving} onPress={handleSave} />
          ) : null}
          {photoFirst ? null : photoSection}
          <InputField
            label="Name (optional)"
            value={name}
            onChangeText={setName}
            placeholder={
              type === "bar"
                ? "e.g. PAMP Suisse 1oz Bar"
                : type === "coin"
                  ? "e.g. American Gold Eagle 1oz"
                  : "e.g. Wedding ring"
            }
          />
          <InputField
            label="Price paid in USD (optional)"
            value={pricePaid}
            onChangeText={handlePriceChange}
            selectOnFocus
            placeholder={toDecimalText(0, 2)}
            keyboardType="decimal-pad"
            prefix="$"
          />
          {estimating ? (
            <View style={styles.estimateChip}>
              <ActivityIndicator size="small" color={Colors.dark.gold} />
              <Text style={styles.estimateText}>
                Looking up the gold price on that date…
              </Text>
            </View>
          ) : estimate ? (
            <Pressable
              onPress={applyEstimate}
              style={({ pressed }) => [
                styles.estimateChip,
                pressed && { opacity: 0.7 },
              ]}
            >
              <Feather name="clock" size={14} color={Colors.dark.gold} />
              <Text style={styles.estimateText}>
                Market value on{" "}
                {formatYmd(estimate.date, { month: "short", day: "numeric", year: "numeric" })}: $
                {estimate.cost.toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}{" "}
                (${estimate.pricePerOz.toLocaleString("en-US")}/oz)
              </Text>
              <Text style={styles.estimateUse}>
                {priceAutoFilled.current ? "Applied" : "Use"}
              </Text>
            </Pressable>
          ) : null}
          <View style={styles.inputWrapper}>
            <Text style={styles.inputLabel}>Purchase Date</Text>
            <Pressable
              style={({ pressed }) => [
                styles.inputRow,
                pressed && { opacity: 0.75 },
              ]}
              onPress={openDatePicker}
            >
              <Text style={styles.dateValue}>{formattedPurchaseDate}</Text>
              <Feather name="calendar" size={16} color={Colors.dark.gold} />
            </Pressable>
          </View>
          <InputField
            label="Notes (optional)"
            value={notes}
            onChangeText={setNotes}
            placeholder="e.g. Bought from local dealer"
          />
          {editing ? (
            <Pressable
              onPress={handleRemove}
              accessibilityRole="button"
              style={({ pressed }) => [styles.remove, pressed && { opacity: 0.6 }]}
            >
              <Text style={styles.removeText}>Remove from portfolio</Text>
            </Pressable>
          ) : null}
        </View>
      </ScrollView>

      {/* System date picker */}
      <Modal
        visible={showDatePicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowDatePicker(false)}
      >
        <Pressable
          style={styles.pickerBackdrop}
          onPress={() => setShowDatePicker(false)}
        />
        <View style={[styles.pickerSheet, { paddingBottom: insets.bottom + 12 }]}>
          <View style={styles.pickerHeader}>
            <Pressable onPress={() => setShowDatePicker(false)} hitSlop={10}>
              <Text style={styles.pickerCancel}>Cancel</Text>
            </Pressable>
            <Text style={styles.pickerTitle}>Purchase Date</Text>
            <Pressable onPress={confirmDate} hitSlop={10}>
              <Text style={styles.pickerDone}>Done</Text>
            </Pressable>
          </View>
          <DateTimePicker
            value={pickerDate}
            mode="date"
            display={Platform.OS === "ios" ? "spinner" : "default"}
            themeVariant="dark"
            maximumDate={new Date()}
            onChange={(_e, d) => {
              if (d) setPickerDate(d);
              if (Platform.OS !== "ios") {
                setShowDatePicker(false);
                if (d) {
                  dateEdited.current = true;
                  const y = d.getFullYear();
                  const mo = String(d.getMonth() + 1).padStart(2, "0");
                  const da = String(d.getDate()).padStart(2, "0");
                  setPurchaseDate(`${y}-${mo}-${da}`);
                }
              }
            }}
          />
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  remove: {
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  removeText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: Colors.dark.down,
  },
  flex: {
    flex: 1,
    backgroundColor: Colors.dark.background,
  },
  scroll: {
    flex: 1,
    backgroundColor: Colors.dark.background,
  },
  content: {
    paddingHorizontal: 20,
    gap: 20,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 12,
    backgroundColor: Colors.dark.background,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.dark.border,
  },
  dateValue: {
    flex: 1,
    fontSize: 16,
    fontFamily: "Inter_400Regular",
    color: Colors.dark.text,
  },
  pickerBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  pickerSheet: {
    backgroundColor: Colors.dark.surfaceElevated,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 6,
  },
  pickerHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.dark.border,
  },
  pickerTitle: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: Colors.dark.text,
  },
  pickerCancel: {
    fontSize: 16,
    fontFamily: "Inter_400Regular",
    color: Colors.dark.textSecondary,
  },
  pickerDone: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: Colors.dark.gold,
  },
  cancelBtn: {
    paddingVertical: 6,
    paddingRight: 12,
  },
  cancelText: {
    fontSize: 16,
    fontFamily: "Inter_400Regular",
    color: Colors.dark.textSecondary,
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    color: Colors.dark.text,
  },
  saveBtn: {
    backgroundColor: Colors.dark.gold,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 20,
    minWidth: 60,
    alignItems: "center",
  },
  saveBtnPressed: {
    opacity: 0.8,
  },
  saveBtnDisabled: {
    opacity: 0.6,
  },
  saveText: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: Colors.dark.background,
  },
  photoSection: {
    alignItems: "center",
    gap: 10,
  },
  scanBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: Colors.dark.goldFaint,
    borderWidth: 1,
    borderColor: "rgba(233,198,92,0.35)",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    maxWidth: 320,
  },
  scanText: {
    flexShrink: 1,
    fontSize: 12.5,
    fontFamily: "Inter_500Medium",
    color: Colors.dark.text,
    lineHeight: 17,
  },
  photoButton: {
    width: 140,
    height: 140,
    borderRadius: 18,
    backgroundColor: Colors.dark.surfaceElevated,
    borderWidth: 2,
    borderColor: Colors.dark.border,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    position: "relative",
  },
  photoPreview: {
    width: 140,
    height: 140,
    borderRadius: 16,
  },
  photoEditBadge: {
    position: "absolute",
    bottom: 8,
    right: 8,
    backgroundColor: Colors.dark.gold,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  photoIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.dark.goldFaint,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  photoHint: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: Colors.dark.text,
  },
  photoSubhint: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.dark.textSecondary,
  },
  typeSection: {
    gap: 10,
  },
  sectionLabel: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: Colors.dark.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  typeRow: {
    flexDirection: "row",
    gap: 10,
  },
  typeBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: Colors.dark.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  karatRow: {
    flexDirection: "row",
    gap: 8,
  },
  karatBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: Colors.dark.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  karatHint: {
    fontSize: 12.5,
    lineHeight: 17,
    fontFamily: "Inter_400Regular",
    color: Colors.dark.textSecondary,
  },
  worth: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 12,
  },
  worthLabel: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    color: Colors.dark.textSecondary,
  },
  worthValue: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    color: Colors.dark.gold,
    fontVariant: ["tabular-nums"],
  },
  typeBtnSelected: {
    backgroundColor: Colors.dark.gold,
    borderColor: Colors.dark.gold,
  },
  typeBtnText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: Colors.dark.textSecondary,
  },
  typeBtnTextSelected: {
    color: Colors.dark.background,
  },
  form: {
    gap: 16,
  },
  estimateChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.dark.goldFaint,
    borderWidth: 1,
    borderColor: "rgba(233,198,92,0.35)",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: -6,
  },
  estimateText: {
    flex: 1,
    fontSize: 12.5,
    fontFamily: "Inter_500Medium",
    color: Colors.dark.text,
    lineHeight: 17,
  },
  estimateUse: {
    fontSize: 13,
    fontFamily: "Inter_700Bold",
    color: Colors.dark.gold,
  },
  inputWrapper: {
    gap: 8,
  },
  inputLabel: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: Colors.dark.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.dark.surfaceElevated,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.dark.border,
    paddingHorizontal: 14,
    height: 52,
  },
  inputAdorn: {
    fontSize: 16,
    fontFamily: "Inter_400Regular",
    color: Colors.dark.textSecondary,
    marginRight: 4,
  },
  inputAdornRight: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.dark.textSecondary,
    marginLeft: 4,
  },
  textInput: {
    flex: 1,
    fontSize: 16,
    fontFamily: "Inter_400Regular",
    color: Colors.dark.text,
    height: "100%",
  },
});
