// Intro + feature tour copy in every language the app ships in (matching
// its App Store listings). Chosen from the phone's language; English is
// the fallback.

import type { AcqSource } from "@/lib/acquisition";

export type Lang = "en" | "tr" | "hi";

export function deviceLang(): Lang {
  let locale = "en";
  try {
    locale = Intl.DateTimeFormat().resolvedOptions().locale || "en";
  } catch {}
  const code = locale.toLowerCase().slice(0, 2);
  return code === "tr" || code === "hi" ? code : "en";
}

export interface OnboardingCopy {
  skip: string;
  continue: string;
  done: string;
  // page 1 — live price, chart, news
  welcomeEyebrow: string;
  tourEyebrow: string;
  welcomeTitle: string;
  tourTitle: string;
  perOzNow: (price: string) => string;
  welcomeBody: string;
  tourBody: string;
  // page 1, intro only — "Where did you hear about us?" (experiment 8)
  hearQuestion: string;
  hearChips: Record<AcqSource, string>;
  hearThanks: string;
  // page 2 — purities, metals, currencies
  marketsTitle: string;
  marketsBody: string;
  perGram: string;
  // page 3 — portfolio
  scanTitle: string;
  scanBody: string;
  // page 4 — alerts
  alertsTitle: string;
  alertsBody: string;
  turnOnAlerts: string;
  alertsOn: string;
  openAlertSettings: string;
  // page 5 — widget, share, invite, marketplace
  everywhereTitle: string;
  everywhereBody: string;
  marketplaceSoon: string;
  // page 6 — Pro
  proTitle: string;
  proTitleHave: string;
  proFeatures: [string, string, string, string];
  proFreeNote: string;
  proHaveNote: string;
  addFirstGold: string;
  // Home tab card while the portfolio is empty
  homeAddTitle: string;
  homeAddBody: string;
  exploreFirst: string;
  seePro: string;
  // demos
  demo: {
    name: string;
    weight: string;
    purity: string;
    barName: string;
    readFromPhoto: string;
    appName: string;
    now: string;
    rallyTitle: string;
    rallyBody: (price: string) => string;
    briefTitle: string;
    briefBody: (price: string) => string;
    widgetGold: string;
    widgetChange: string;
  };
}

const en: OnboardingCopy = {
  skip: "Skip",
  continue: "Continue",
  done: "Done",
  welcomeEyebrow: "WELCOME TO GOLD PRICER",
  tourEyebrow: "WHAT'S IN GOLD PRICER",
  welcomeTitle: "Your gold, priced live",
  tourTitle: "A quick tour of everything",
  perOzNow: (p) => `${p} / oz right now`,
  welcomeBody:
    "The live spot price, charts from one day to five years, and the latest gold news — in your currency.",
  tourBody:
    "Live price, charts and news — plus what's new: add gold without signing in, price targets and iPhone Duo support.",
  hearQuestion: "Where did you hear about Gold Pricer?",
  hearChips: {
    tiktok: "TikTok",
    instagram: "Instagram",
    app_store_search: "App Store search",
    ai_chat: "ChatGPT or another AI",
    friend: "A friend",
    other: "Other",
  },
  hearThanks: "Thanks!",
  marketsTitle: "Every karat, per gram",
  marketsBody:
    "Prices from 24K down to 10K, in any of 45+ currencies. Know the number before you walk into the shop.",
  perGram: "per gram",
  scanTitle: "Snap it. We read it.",
  scanBody:
    "Photograph a bar or coin and the details fill in. For jewelry, pick the karat and type the weight. You see what it's worth right away. No account needed.",
  alertsTitle: "Never miss a move",
  alertsBody: "A ping when gold rallies or drops, and a morning brief with the price and the news.",
  turnOnAlerts: "Turn on alerts",
  alertsOn: "Alerts are on",
  openAlertSettings: "Alert settings",
  everywhereTitle: "Gold everywhere",
  everywhereBody:
    "Add the price widget to your Home or Lock Screen, share today's price as an image, and invite friends — each one adds a free slot.",
  marketplaceSoon: "Coming soon: buy and sell gold in the Marketplace.",
  proTitle: "Go further with Pro",
  proTitleHave: "You have Pro",
  proFeatures: [
    "Unlimited holdings",
    "Alerts at the price you choose",
    "Your gold's value over time",
    "Portfolio widget",
  ],
  proFreeNote: "Free includes 2 holdings. Invite 10 friends for 6 months of Pro.",
  proHaveNote: "Everything is unlocked. Thanks for supporting Gold Pricer.",
  addFirstGold: "Add my first gold",
  homeAddTitle: "What's your gold worth?",
  homeAddBody: "Add a ring, chain, bar or coin and see what it's worth at today's price.",
  exploreFirst: "Explore first",
  seePro: "See Pro plans",
  demo: {
    name: "Name",
    weight: "Weight",
    purity: "Purity",
    barName: "PAMP Suisse bar",
    readFromPhoto: "Read from your photo",
    appName: "GOLD PRICER",
    now: "now",
    rallyTitle: "Gold is rallying 📈",
    rallyBody: (p) => `Up 1.8% today — ${p}. Your holdings just gained value.`,
    briefTitle: "Your morning gold brief ☀️",
    briefBody: (p) => `Gold opens at ${p}. Fed comments lift bullion demand…`,
    widgetGold: "GOLD",
    widgetChange: "+1.8% today",
  },
};

const tr: OnboardingCopy = {
  skip: "Geç",
  continue: "Devam",
  done: "Tamam",
  welcomeEyebrow: "GOLD PRICER'A HOŞ GELDİNİZ",
  tourEyebrow: "GOLD PRICER'DA NELER VAR",
  welcomeTitle: "Altınınız, canlı fiyatla",
  tourTitle: "Her şeye kısa bir tur",
  perOzNow: (p) => `Şu anda ons başına ${p}`,
  welcomeBody:
    "Canlı spot fiyat, bir günden beş yıla grafikler ve en son altın haberleri — kendi para biriminizde.",
  tourBody:
    "Canlı fiyat, grafikler ve haberler — ve yenilikler: giriş yapmadan altın ekleme, hedef fiyatlar ve iPhone Duo desteği.",
  hearQuestion: "Gold Pricer'ı nereden duydunuz?",
  hearChips: {
    tiktok: "TikTok",
    instagram: "Instagram",
    app_store_search: "App Store araması",
    ai_chat: "ChatGPT ya da başka bir yapay zekâ",
    friend: "Bir arkadaş",
    other: "Diğer",
  },
  hearThanks: "Teşekkürler!",
  marketsTitle: "Her ayar, gram fiyatıyla",
  marketsBody:
    "24 ayardan 10 ayara gram fiyatları, 45'ten fazla para biriminde. Kuyumcuya girmeden fiyatı bilin.",
  perGram: "gram başına",
  scanTitle: "Fotoğrafını çekin, biz okuyalım.",
  scanBody:
    "Külçe ya da sikkenin fotoğrafını çekin, bilgiler kendiliğinden dolsun. Takı için ayarı seçip gramını yazın, değerini hemen görün. Hesap gerekmez.",
  alertsTitle: "Hiçbir hareketi kaçırmayın",
  alertsBody: "Altın yükseldiğinde ya da düştüğünde bildirim, sabahları da fiyat ve haberlerle kısa bir özet.",
  turnOnAlerts: "Bildirimleri aç",
  alertsOn: "Bildirimler açık",
  openAlertSettings: "Bildirim ayarları",
  everywhereTitle: "Altın her yerde",
  everywhereBody:
    "Fiyat widget'ını Ana Ekran'a ya da Kilit Ekranı'na ekleyin, günün fiyatını görsel olarak paylaşın ve arkadaşlarınızı davet edin — her biri size ücretsiz bir yer kazandırır.",
  marketplaceSoon: "Yakında: Pazar Yeri'nde altın alıp satın.",
  proTitle: "Pro ile daha fazlası",
  proTitleHave: "Pro üyesisiniz",
  proFeatures: [
    "Sınırsız varlık",
    "Seçtiğiniz fiyatta bildirim",
    "Altınınızın zaman içindeki değeri",
    "Portföy widget'ı",
  ],
  proFreeNote: "Ücretsiz sürümde 2 varlık var. 10 arkadaşınızı davet edin, 6 ay Pro kazanın.",
  proHaveNote: "Tüm özellikler açık. Gold Pricer'ı desteklediğiniz için teşekkürler.",
  addFirstGold: "İlk altınımı ekle",
  homeAddTitle: "Altınınız bugün ne kadar eder?",
  homeAddBody: "Bir yüzük, zincir, külçe ya da altın para ekleyin, bugünkü fiyatla değerini görün.",
  exploreFirst: "Önce keşfet",
  seePro: "Pro planlarını gör",
  demo: {
    name: "Ad",
    weight: "Ağırlık",
    purity: "Ayar",
    barName: "PAMP Suisse külçe",
    readFromPhoto: "Fotoğraftan okundu",
    appName: "GOLD PRICER",
    now: "şimdi",
    rallyTitle: "Altın yükselişte 📈",
    rallyBody: (p) => `Bugün %1,8 arttı — ${p}. Varlıklarınız değer kazandı.`,
    briefTitle: "Sabah altın özetiniz ☀️",
    briefBody: (p) => `Altın ${p} seviyesinden açıldı. Fed açıklamaları talebi artırıyor…`,
    widgetGold: "ALTIN",
    widgetChange: "Bugün +%1,8",
  },
};

const hi: OnboardingCopy = {
  skip: "छोड़ें",
  continue: "आगे बढ़ें",
  done: "हो गया",
  welcomeEyebrow: "GOLD PRICER में आपका स्वागत है",
  tourEyebrow: "GOLD PRICER में क्या है",
  welcomeTitle: "आपका सोना, लाइव कीमत पर",
  tourTitle: "हर चीज़ की एक छोटी सैर",
  perOzNow: (p) => `अभी ${p} प्रति औंस`,
  welcomeBody:
    "लाइव स्पॉट कीमत, एक दिन से पाँच साल तक के चार्ट और सोने की ताज़ा ख़बरें — आपकी अपनी मुद्रा में।",
  tourBody:
    "लाइव कीमत, चार्ट और ख़बरें — और नया क्या है: बिना साइन-इन के सोना जोड़ें, तय कीमत पर अलर्ट और iPhone Duo सपोर्ट।",
  hearQuestion: "आपने Gold Pricer के बारे में कहाँ सुना?",
  hearChips: {
    tiktok: "TikTok",
    instagram: "Instagram",
    app_store_search: "App Store सर्च",
    ai_chat: "ChatGPT या कोई और AI",
    friend: "किसी दोस्त से",
    other: "कहीं और",
  },
  hearThanks: "धन्यवाद!",
  marketsTitle: "हर कैरेट, प्रति ग्राम",
  marketsBody:
    "24K से 10K तक की कीमतें, 45 से ज़्यादा मुद्राओं में। दुकान में जाने से पहले कीमत जान लें।",
  perGram: "प्रति ग्राम",
  scanTitle: "फ़ोटो लें, हम पढ़ लेंगे।",
  scanBody:
    "छड़ या सिक्के की फ़ोटो लें और जानकारी अपने-आप भर जाएगी। गहनों के लिए कैरेट चुनें और वज़न लिखें, कीमत तुरंत दिखेगी। किसी अकाउंट की ज़रूरत नहीं।",
  alertsTitle: "कोई भी हलचल न चूकें",
  alertsBody: "सोना चढ़े या गिरे तो सूचना, और हर सुबह कीमत और ख़बरों के साथ एक छोटा ब्रीफ़।",
  turnOnAlerts: "अलर्ट चालू करें",
  alertsOn: "अलर्ट चालू हैं",
  openAlertSettings: "अलर्ट सेटिंग्स",
  everywhereTitle: "सोना हर जगह",
  everywhereBody:
    "कीमत वाला विजेट होम या लॉक स्क्रीन पर लगाएँ, आज की कीमत तस्वीर के रूप में शेयर करें और दोस्तों को बुलाएँ — हर दोस्त एक मुफ़्त जगह जोड़ता है।",
  marketplaceSoon: "जल्द आ रहा है: मार्केटप्लेस में सोना ख़रीदें और बेचें।",
  proTitle: "Pro के साथ और आगे बढ़ें",
  proTitleHave: "आपके पास Pro है",
  proFeatures: [
    "असीमित होल्डिंग्स",
    "आपकी चुनी हुई कीमत पर अलर्ट",
    "समय के साथ आपके सोने की कीमत",
    "पोर्टफ़ोलियो विजेट",
  ],
  proFreeNote: "मुफ़्त में 2 होल्डिंग्स मिलती हैं। 10 दोस्तों को बुलाएँ और 6 महीने का Pro पाएँ।",
  proHaveNote: "सब कुछ अनलॉक है। Gold Pricer का साथ देने के लिए धन्यवाद।",
  addFirstGold: "अपना पहला सोना जोड़ें",
  homeAddTitle: "आपके सोने की कीमत कितनी है?",
  homeAddBody: "अंगूठी, चेन, बार या सिक्का जोड़ें और आज के भाव पर उसकी कीमत देखें।",
  exploreFirst: "पहले देखें",
  seePro: "Pro प्लान देखें",
  demo: {
    name: "नाम",
    weight: "वज़न",
    purity: "शुद्धता",
    barName: "PAMP Suisse छड़",
    readFromPhoto: "आपकी फ़ोटो से पढ़ा गया",
    appName: "GOLD PRICER",
    now: "अभी",
    rallyTitle: "सोने में तेज़ी 📈",
    rallyBody: (p) => `आज 1.8% ऊपर — ${p}। आपकी होल्डिंग्स की कीमत बढ़ी।`,
    briefTitle: "आपका सुबह का गोल्ड ब्रीफ़ ☀️",
    briefBody: (p) => `सोना ${p} पर खुला। फ़ेड की टिप्पणियों से माँग बढ़ी…`,
    widgetGold: "सोना",
    widgetChange: "आज +1.8%",
  },
};

export const ONBOARDING_COPY: Record<Lang, OnboardingCopy> = { en, tr, hi };
