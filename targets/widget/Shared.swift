import WidgetKit
import SwiftUI

let APP_GROUP = "group.com.mbeidas.goldtracker"
let TROY_OUNCE_GRAMS = 31.1035
let SPOT_URL = "https://api.gold-api.com/price/XAU"

// Coerce whatever the JS bridge wrote (NSNumber, String) into a Double.
func asDouble(_ value: Any?) -> Double? {
  if let n = value as? NSNumber { return n.doubleValue }
  if let s = value as? String { return Double(s) }
  return nil
}

/// The figures the app mirrors into the shared App Group container.
struct GoldSnapshot {
  var price: Double
  var prevClose: Double
  var pureGrams: Double
  var costBasis: Double
  var holdingsCount: Int
  var updatedAt: Date
  /// Pro unlocks the portfolio widget. Snapshots written before the flag
  /// existed decode as unlocked until the app next runs.
  var pro: Bool

  /// Nothing known yet: zero prices show as a dash, never as a figure.
  static let empty = GoldSnapshot(
    price: 0, prevClose: 0, pureGrams: 0, costBasis: 0,
    holdingsCount: 0, updatedAt: .distantPast, pro: true
  )

  static func load() -> GoldSnapshot {
    let defaults = UserDefaults(suiteName: APP_GROUP)
    // ExtensionStorage.setObject stores the payload as JSON *Data*, not a
    // plist dictionary — decode that first, with dictionary(forKey:) kept
    // as a fallback in case the storage format ever changes.
    var stored: [String: Any]? = nil
    if let data = defaults?.data(forKey: "goldWidget") {
      stored = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any]
    }
    if stored == nil {
      stored = defaults?.dictionary(forKey: "goldWidget")
    }
    guard let dict = stored else { return .empty }
    let updated = asDouble(dict["updatedAt"]) ?? Date().timeIntervalSince1970
    return GoldSnapshot(
      price: asDouble(dict["price"]) ?? 0,
      prevClose: asDouble(dict["prevClose"]) ?? 0,
      pureGrams: asDouble(dict["pureGrams"]) ?? 0,
      costBasis: asDouble(dict["costBasis"]) ?? 0,
      holdingsCount: Int(asDouble(dict["holdingsCount"]) ?? 0),
      updatedAt: Date(timeIntervalSince1970: updated),
      pro: (asDouble(dict["pro"]) ?? 1) >= 0.5
    )
  }
}

/// One timeline entry: the stored snapshot plus freshly fetched prices.
struct GoldEntry: TimelineEntry {
  let date: Date
  let snapshot: GoldSnapshot
  /// 0 when no price is known
  let livePrice: Double
  /// Yesterday's close; 0 when it isn't known, and then no change is shown
  let prevClose: Double

  var hasPrice: Bool { livePrice > 0 }
  var hasChange: Bool { hasPrice && prevClose > 0 }
  var change: Double { livePrice - prevClose }
  var changePct: Double { hasChange ? (change / prevClose) * 100 : 0 }
  var isUp: Bool { change >= 0 }
  var pricePerGram: Double { livePrice / TROY_OUNCE_GRAMS }
  var portfolioValue: Double { snapshot.pureGrams * pricePerGram }
  var portfolioGain: Double { portfolioValue - snapshot.costBasis }
  var portfolioGainPct: Double {
    snapshot.costBasis > 0 ? (portfolioGain / snapshot.costBasis) * 100 : 0
  }
  var hasHoldings: Bool { snapshot.holdingsCount > 0 && snapshot.pureGrams > 0 }
}

/// Fetch the live spot price; the widget stays current even when the app
/// hasn't been opened. Extensions may make network requests without any
/// extra entitlement.
func fetchSpot() async -> Double? {
  guard let url = URL(string: SPOT_URL) else { return nil }
  do {
    let (data, _) = try await URLSession.shared.data(from: url)
    let obj = try JSONSerialization.jsonObject(with: data) as? [String: Any]
    if let p = asDouble(obj?["price"]), p > 500, p < 20000 { return p }
  } catch {}
  return nil
}

/// Gold's move since yesterday's close, as a ratio (1.01 = up 1%), from
/// futures: the only free source of a close. `range=1d` matters, because over
/// a longer range Yahoo's "previous close" is the one before that whole range.
func fetchDayRatio() async -> Double? {
  guard let url = URL(
    string: "https://query1.finance.yahoo.com/v8/finance/chart/GC%3DF?range=1d&interval=5m"
  ) else { return nil }
  do {
    let (data, _) = try await URLSession.shared.data(from: url)
    let obj = try JSONSerialization.jsonObject(with: data) as? [String: Any]
    let chart = obj?["chart"] as? [String: Any]
    let result = (chart?["result"] as? [[String: Any]])?.first
    let meta = result?["meta"] as? [String: Any]
    guard let now = asDouble(meta?["regularMarketPrice"]),
          let close = asDouble(meta?["chartPreviousClose"]),
          now > 500, close > 500 else { return nil }
    let ratio = now / close
    return ratio > 0.8 && ratio < 1.25 ? ratio : nil
  } catch {}
  return nil
}

/// The app's own close while it's fresh, so the two agree; otherwise our own.
func closeFor(_ snap: GoldSnapshot, live: Double) async -> Double {
  if snap.prevClose > 0, Date().timeIntervalSince(snap.updatedAt) < 2 * 3600 {
    return snap.prevClose
  }
  guard live > 0, let ratio = await fetchDayRatio() else { return 0 }
  return live / ratio
}

/// Timeline provider shared by every widget family. Refreshes every 15 min.
struct GoldProvider: TimelineProvider {
  func placeholder(in context: Context) -> GoldEntry {
    GoldEntry(date: Date(), snapshot: .empty, livePrice: 0, prevClose: 0)
  }

  private func current() async -> GoldEntry {
    let snap = GoldSnapshot.load()
    let live = await fetchSpot() ?? snap.price
    let close = await closeFor(snap, live: live)
    return GoldEntry(date: Date(), snapshot: snap, livePrice: live, prevClose: close)
  }

  func getSnapshot(in context: Context, completion: @escaping (GoldEntry) -> Void) {
    Task { completion(await current()) }
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<GoldEntry>) -> Void) {
    Task {
      let entry = await current()
      let next = Calendar.current.date(byAdding: .minute, value: 15, to: Date())!
      completion(Timeline(entries: [entry], policy: .after(next)))
    }
  }
}

// MARK: - Formatting helpers

func fmtPrice(_ value: Double, fractionDigits: Int = 2) -> String {
  value > 0 ? fmtUsd(value, fractionDigits: fractionDigits) : "—"
}

func fmtUsd(_ value: Double, fractionDigits: Int = 2) -> String {
  let f = NumberFormatter()
  f.numberStyle = .decimal
  f.minimumFractionDigits = fractionDigits
  f.maximumFractionDigits = fractionDigits
  return "$" + (f.string(from: NSNumber(value: value)) ?? String(format: "%.2f", value))
}

func fmtSignedUsd(_ value: Double) -> String {
  (value >= 0 ? "+" : "−") + fmtUsd(abs(value))
}

func fmtPct(_ value: Double) -> String {
  String(format: "%@%.2f%%", value >= 0 ? "+" : "−", abs(value))
}

// MARK: - Brand palette

extension Color {
  static let goldTop = Color("goldTop")
  static let goldBottom = Color("goldBottom")
  static let widgetBg = Color("widgetBg")
  static let upColor = Color("up")
  static let downColor = Color("down")
}

var goldGradient: LinearGradient {
  LinearGradient(
    colors: [.goldTop, .goldBottom],
    startPoint: .topLeading, endPoint: .bottomTrailing
  )
}

var bgGradient: LinearGradient {
  LinearGradient(
    colors: [Color(red: 0.23, green: 0.18, blue: 0.07),
             Color(red: 0.08, green: 0.07, blue: 0.05)],
    startPoint: .topTrailing, endPoint: .bottomLeading
  )
}

extension View {
  /// Full-bleed dark background that also satisfies the iOS 17 requirement
  /// that widgets declare a `containerBackground`.
  @ViewBuilder
  func widgetBackground() -> some View {
    if #available(iOS 17.0, *) {
      self.containerBackground(for: .widget) { bgGradient }
    } else {
      self.background(bgGradient)
    }
  }
}
