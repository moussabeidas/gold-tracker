import WidgetKit
import SwiftUI

let APP_GROUP = "group.com.mbeidas.goldtracker"
let SPOT_URL = "https://api.gold-api.com/price/XAU"
/// The karat the widgets show; set by tapping a karat on a widget.
let WIDGET_KARAT_KEY = "widgetKarat"

// Coerce whatever the JS bridge wrote (NSNumber, String) into a Double.
func asDouble(_ value: Any?) -> Double? {
  if let n = value as? NSNumber { return n.doubleValue }
  if let s = value as? String { return Double(s) }
  return nil
}

/// The figures the app mirrors into the shared App Group container
/// (lib/widgetBridge.ts).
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
  /// The app's display currency. Older snapshots have none: dollars.
  var currency: WidgetCurrency

  static let empty = GoldSnapshot(
    price: 0, prevClose: 0, pureGrams: 0, costBasis: 0,
    holdingsCount: 0, updatedAt: .distantPast, pro: true, currency: .usd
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
    var currency = WidgetCurrency.usd
    if let code = dict["currencyCode"] as? String, !code.isEmpty,
       let rate = asDouble(dict["currencyRate"]), rate > 0 {
      let symbol = (dict["currencySymbol"] as? String).flatMap { $0.isEmpty ? nil : $0 } ?? code
      currency = WidgetCurrency(code: code, symbol: symbol, rate: rate)
    }
    return GoldSnapshot(
      price: asDouble(dict["price"]) ?? 0,
      prevClose: asDouble(dict["prevClose"]) ?? 0,
      pureGrams: asDouble(dict["pureGrams"]) ?? 0,
      costBasis: asDouble(dict["costBasis"]) ?? 0,
      holdingsCount: Int(asDouble(dict["holdingsCount"]) ?? 0),
      updatedAt: Date(timeIntervalSince1970: updated),
      pro: (asDouble(dict["pro"]) ?? 1) >= 0.5,
      currency: currency
    )
  }
}

func storedKarat() -> Karat {
  let raw = UserDefaults(suiteName: APP_GROUP)?.integer(forKey: WIDGET_KARAT_KEY) ?? 0
  return Karat(rawValue: raw) ?? .k24
}

/// One timeline entry.
struct GoldEntry: TimelineEntry {
  let date: Date
  let model: GoldWidgetModel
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

/// Today in gold futures: the only free source of yesterday's close and of
/// the day's path. Futures trade a little above spot, so the widget uses
/// the shape and the ratios, scaled onto spot.
struct GoldDay {
  /// Futures price now over yesterday's close (1.01 = up 1%).
  var ratio: Double
  var closes: [Double]
  var high: Double
  var low: Double
  var lastTrade: Date?
}

/// `range=1d` matters: over a longer range Yahoo's "previous close" is the
/// one before that whole range.
func fetchDay() async -> GoldDay? {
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
    guard ratio > 0.8, ratio < 1.25 else { return nil }
    let quote = ((result?["indicators"] as? [String: Any])?["quote"] as? [[String: Any]])?.first
    let raw = (quote?["close"] as? [Any])?.compactMap { asDouble($0) }.filter { $0 > 500 } ?? []
    let closes = downsample(raw, to: 40)
    let high = asDouble(meta?["regularMarketDayHigh"]) ?? (raw.max() ?? 0)
    let low = asDouble(meta?["regularMarketDayLow"]) ?? (raw.min() ?? 0)
    let last = asDouble(meta?["regularMarketTime"]).map { Date(timeIntervalSince1970: $0) }
    return GoldDay(ratio: ratio, closes: closes, high: high, low: low, lastTrade: last)
  } catch {}
  return nil
}

/// At most `n` points, each the average of its slice of the day, so the
/// line shows the day's shape rather than five-minute noise. The last
/// point stays the latest price, so the line ends where the number is.
func downsample(_ values: [Double], to n: Int) -> [Double] {
  guard values.count > n, n > 1, let last = values.last else { return values }
  let size = Double(values.count) / Double(n)
  var out: [Double] = []
  for i in 0..<n {
    let lo = Int((Double(i) * size).rounded(.down))
    let hi = max(lo + 1, Int((Double(i + 1) * size).rounded(.down)))
    let slice = values[lo..<min(hi, values.count)]
    out.append(slice.reduce(0, +) / Double(slice.count))
  }
  out[n - 1] = last
  return out
}

/// Timeline provider shared by every widget family. Refreshes every 15 min.
struct GoldProvider: TimelineProvider {
  func placeholder(in context: Context) -> GoldEntry {
    GoldEntry(date: Date(), model: .sample())
  }

  static func current() async -> GoldWidgetModel {
    let snap = GoldSnapshot.load()
    async let spotFetch = fetchSpot()
    async let dayFetch = fetchDay()
    let live = await spotFetch ?? snap.price
    let day = await dayFetch
    let now = Date()

    var m = GoldWidgetModel(spot: live)
    // The app's own close while it's fresh, so the two agree.
    if snap.prevClose > 0, now.timeIntervalSince(snap.updatedAt) < 2 * 3600 {
      m.prevClose = snap.prevClose
    } else if let day, live > 0 {
      m.prevClose = live / day.ratio
    }
    if let day, live > 0, let lastClose = day.closes.last, lastClose > 0 {
      let scale = live / lastClose
      m.series = day.closes.map { $0 * scale }
      m.dayHigh = max(day.high * scale, live)
      m.dayLow = min(day.low * scale, live)
    }
    m.currency = snap.currency
    m.karat = storedKarat()
    m.updatedAt = now
    m.market = .comex(at: now)
    // A trading day with no trade for hours is a holiday the schedule
    // doesn't know about.
    if m.market.isOpen, let t = day?.lastTrade, now.timeIntervalSince(t) > 2 * 3600 {
      m.market = MarketStatus(isOpen: false, next: nil)
    }
    m.pro = snap.pro
    m.pureGrams = snap.pureGrams
    m.costBasis = snap.costBasis
    m.holdings = snap.holdingsCount
    return m
  }

  func getSnapshot(in context: Context, completion: @escaping (GoldEntry) -> Void) {
    Task {
      var m = await Self.current()
      // The widget gallery shows a full widget even before the first price.
      if context.isPreview, !m.hasPrice { m = .sample() }
      completion(GoldEntry(date: Date(), model: m))
    }
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<GoldEntry>) -> Void) {
    Task {
      let now = Date()
      let m = await Self.current()
      let refresh = now.addingTimeInterval(15 * 60)
      var entries = [GoldEntry(date: now, model: m)]
      // If the market opens or closes before the next refresh, flip the
      // status on time instead of letting the countdown run past zero.
      if let next = m.market.next, next > now, next < refresh {
        var flipped = m
        flipped.market = .comex(at: next.addingTimeInterval(1))
        entries.append(GoldEntry(date: next, model: flipped))
      }
      completion(Timeline(entries: entries, policy: .after(refresh)))
    }
  }
}

extension View {
  /// The dark gold card on the Home Screen; nothing on the Lock Screen.
  /// iOS 17 requires every widget to declare its background this way.
  @ViewBuilder
  func goldWidgetContainer(_ family: WidgetFamily) -> some View {
    switch family {
    case .accessoryCircular, .accessoryRectangular, .accessoryInline:
      if #available(iOS 17.0, *) {
        self.containerBackground(for: .widget) { Color.clear }
      } else {
        self
      }
    default:
      if #available(iOS 17.0, *) {
        self.containerBackground(for: .widget) { GoldCardBackground() }
      } else {
        self.background(GoldCardBackground())
      }
    }
  }
}

extension WidgetConfiguration {
  /// The designs set their own padding, and the charts run to the edges.
  func goldContentMargins() -> some WidgetConfiguration {
    if #available(iOS 17.0, *) {
      return self.contentMarginsDisabled()
    } else {
      return self
    }
  }
}
