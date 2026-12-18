import SwiftUI
import WidgetKit
import Charts

// Gold Pricer widgets, v2 design (Dec 2026).
// Every view here is a pure function of a GoldWidgetModel plus the widget
// family, so the same code renders in the widget and in a design preview.

// MARK: - Tokens (same values as constants/colors.ts in the app)

extension Color {
  init(hex: UInt32, opacity: Double = 1) {
    self.init(
      red: Double((hex >> 16) & 0xFF) / 255,
      green: Double((hex >> 8) & 0xFF) / 255,
      blue: Double(hex & 0xFF) / 255,
      opacity: opacity
    )
  }
}

enum GW {
  static let gold = Color(hex: 0xE9C65C)
  static let goldLight = Color(hex: 0xFBE9A9)
  static let goldDim = Color(hex: 0xB98A25)
  static let text = Color(hex: 0xFAF4E4)
  static let text2 = Color(hex: 0xB9AD92)
  static let text3 = Color(hex: 0x978C73)
  static let ink = Color(hex: 0x1D1403)
  static let up = Color(hex: 0x30D158)
  static let down = Color(hex: 0xFF5A4F)
  /// CARD_FILL: the app's dark gold card.
  static let card = [Color(hex: 0x3B2F12), Color(hex: 0x1F190D), Color(hex: 0x15120C)]
  /// GOLD_FILL: minted gold, for gold pieces and the karat stamp.
  static let mint = [Color(hex: 0xFFF0AD), Color(hex: 0xEFC657), Color(hex: 0xC08E22)]
  static var mintFill: LinearGradient {
    LinearGradient(colors: mint, startPoint: .top, endPoint: .bottom)
  }

  static func label(_ size: CGFloat = 10.5) -> Font { .system(size: size, weight: .semibold) }
  /// Optima, the app's and the website's headline face.
  static func display(_ size: CGFloat) -> Font { .custom("Optima-Bold", size: size) }
}

/// True on a tinted or clear Home Screen (iOS 18+), where the system paints
/// the widget in one colour and drops its background. Minted-gold fills with
/// dark text would turn into a blank block there, so they switch to outlines.
private struct GWTintedKey: EnvironmentKey {
  static let defaultValue = false
}

extension EnvironmentValues {
  var gwTinted: Bool {
    get { self[GWTintedKey.self] }
    set { self[GWTintedKey.self] = newValue }
  }
}

// MARK: - Model

enum Karat: Int, CaseIterable, Identifiable {
  case k24 = 24, k22 = 22, k21 = 21, k18 = 18
  var id: Int { rawValue }
  var fraction: Double { Double(rawValue) / 24 }
  var label: String { "\(rawValue)K" }
  /// The next karat on the board, for the small widget's tap.
  var next: Karat {
    let all = Karat.allCases
    let i = all.firstIndex(of: self) ?? 0
    return all[(i + 1) % all.count]
  }
}

struct WidgetCurrency: Equatable {
  var code: String
  var symbol: String
  /// USD → this currency.
  var rate: Double

  static let usd = WidgetCurrency(code: "USD", symbol: "$", rate: 1)
  private static let zeroDecimal: Set<String> = ["JPY", "KRW", "IDR", "VND", "CLP", "COP", "HUF"]

  func decimals(for local: Double) -> Int {
    WidgetCurrency.zeroDecimal.contains(code) ? 0 : (abs(local) >= 10_000 ? 0 : 2)
  }

  /// A USD amount in this currency, number only ("412.35").
  func number(_ usd: Double, decimals: Int? = nil) -> String {
    let local = usd * rate
    return GWFormat.number(abs(local), decimals: decimals ?? self.decimals(for: local))
  }

  /// With the symbol, as the app writes it ("AED 412.35", "₺5,503.42").
  func amount(_ usd: Double, decimals: Int? = nil) -> String {
    let sep = symbol.last?.isLetter == true ? " " : ""
    return (usd < 0 ? "−" : "") + symbol + sep + number(usd, decimals: decimals)
  }

  /// "412", "5.5k", "12k" for the small lock-screen ring.
  func compact(_ usd: Double) -> String {
    let v = abs(usd * rate)
    if v >= 1_000_000 { return String(format: "%.1fM", v / 1_000_000) }
    if v >= 10_000 { return String(format: "%.0fk", v / 1000) }
    if v >= 1000 { return String(format: "%.1fk", v / 1000) }
    return String(format: "%.0f", v)
  }
}

enum GWFormat {
  static func number(_ v: Double, decimals: Int) -> String {
    let f = NumberFormatter()
    f.locale = Locale(identifier: "en_US")
    f.numberStyle = .decimal
    f.minimumFractionDigits = decimals
    f.maximumFractionDigits = decimals
    return f.string(from: NSNumber(value: v)) ?? String(format: "%.\(decimals)f", v)
  }

  static func pct(_ ratio: Double, decimals: Int = 2) -> String {
    String(format: "%.\(decimals)f%%", abs(ratio) * 100)
  }

  static func grams(_ g: Double) -> String {
    number(g, decimals: g >= 100 ? 0 : (g.rounded() == g ? 0 : 1)) + " g"
  }
}

/// COMEX gold: Sunday 6 PM to Friday 5 PM New York time, with a one-hour
/// pause at 5 PM on weekdays.
struct MarketStatus: Equatable {
  var isOpen: Bool
  /// When it next closes (if open) or opens (if closed). Nil when unknown,
  /// such as a holiday the schedule doesn't know about.
  var next: Date?

  static func comex(at now: Date) -> MarketStatus {
    var cal = Calendar(identifier: .gregorian)
    cal.timeZone = TimeZone(identifier: "America/New_York") ?? .current
    let day = cal.startOfDay(for: now)
    func at(_ dayOffset: Int, _ hour: Int) -> Date? {
      guard let d = cal.date(byAdding: .day, value: dayOffset, to: day) else { return nil }
      return cal.date(bySettingHour: hour, minute: 0, second: 0, of: d)
    }
    let weekday = cal.component(.weekday, from: now) // 1 = Sunday
    let hour = cal.component(.hour, from: now)
    switch weekday {
    case 7: return MarketStatus(isOpen: false, next: at(1, 18))
    case 1: return hour < 18
      ? MarketStatus(isOpen: false, next: at(0, 18))
      : MarketStatus(isOpen: true, next: at(1, 17))
    case 6: return hour < 17
      ? MarketStatus(isOpen: true, next: at(0, 17))
      : MarketStatus(isOpen: false, next: at(2, 18))
    default:
      if hour < 17 { return MarketStatus(isOpen: true, next: at(0, 17)) }
      if hour < 18 { return MarketStatus(isOpen: false, next: at(0, 18)) }
      return MarketStatus(isOpen: true, next: at(1, 17))
    }
  }
}

struct GoldWidgetModel {
  /// Spot, USD per troy ounce; 0 when unknown.
  var spot: Double
  var prevClose: Double = 0
  var dayHigh: Double = 0
  var dayLow: Double = 0
  /// Today's path, USD per ounce, oldest first. Empty when unknown.
  var series: [Double] = []
  var currency: WidgetCurrency = .usd
  var karat: Karat = .k24
  var updatedAt: Date = Date()
  var market: MarketStatus = MarketStatus(isOpen: true, next: nil)
  var pro: Bool = true
  var pureGrams: Double = 0
  /// What was paid, USD.
  var costBasis: Double = 0
  var holdings: Int = 0

  static let gramsPerOunce = 31.1035

  var hasPrice: Bool { spot > 0 }
  var hasChange: Bool { hasPrice && prevClose > 0 }
  var changeRatio: Double { hasChange ? spot / prevClose - 1 : 0 }
  var isUp: Bool { changeRatio >= 0 }
  /// "today" while trading; over a weekend the move is the last session's.
  var changeSuffix: String { market.isOpen ? "today" : "at close" }

  /// USD per gram of this karat.
  func perGram(_ k: Karat) -> Double { spot / Self.gramsPerOunce * k.fraction }
  var perGramChange: Double {
    hasChange ? (spot - prevClose) / Self.gramsPerOunce * karat.fraction : 0
  }

  var hasHoldings: Bool { holdings > 0 && pureGrams > 0 }
  var value: Double { pureGrams * spot / Self.gramsPerOunce }
  var gain: Double { value - costBasis }
  var gainRatio: Double { costBasis > 0 ? gain / costBasis : 0 }
  var todayGain: Double { hasChange ? pureGrams * (spot - prevClose) / Self.gramsPerOunce : 0 }
  /// USD paid per gram of pure gold.
  var paidPerGram: Double { pureGrams > 0 ? costBasis / pureGrams : 0 }

  /// For the widget gallery before any price is known: a calm made-up day.
  static func sample(at now: Date = Date()) -> GoldWidgetModel {
    let base = 3600.0
    let series = (0..<60).map { i -> Double in
      let x = Double(i) / 59
      return base * (1 + 0.004 * sin(x * 5.2) + 0.006 * x)
    }
    return GoldWidgetModel(
      spot: series.last ?? base, prevClose: base * 0.997,
      dayHigh: series.max() ?? base, dayLow: series.min() ?? base,
      series: series, updatedAt: now, market: .comex(at: now),
      pro: true, pureGrams: 50, costBasis: 4900, holdings: 3
    )
  }
}

// MARK: - Building blocks

extension View {
  /// Digits roll to the new value when the widget updates (iOS 17+).
  @ViewBuilder func rollingNumber(_ value: Double) -> some View {
    if #available(iOS 17.0, *) {
      self.contentTransition(.numericText(value: value))
    } else {
      self
    }
  }

  /// Digits roll when the text changes, direction unknown (iOS 16+).
  func rollingDigits() -> some View {
    self.contentTransition(.numericText())
  }

  /// Shimmers while a tap's update is on its way (iOS 17+).
  @ViewBuilder func pendingWhileUpdating() -> some View {
    if #available(iOS 17.0, *) {
      self.invalidatableContent()
    } else {
      self
    }
  }
}

struct GoldCardBackground: View {
  var body: some View {
    ZStack {
      LinearGradient(colors: GW.card, startPoint: .topLeading, endPoint: .bottomTrailing)
      RadialGradient(
        colors: [GW.gold.opacity(0.17), .clear],
        center: .topTrailing, startRadius: 0, endRadius: 190
      )
    }
  }
}

/// The karat, struck like a hallmark on minted gold.
struct KaratStamp: View {
  @Environment(\.gwTinted) private var tinted
  let karat: Karat
  var size: CGFloat = 10

  var body: some View {
    Text(karat.label)
      .font(.system(size: size, weight: .heavy))
      .monospacedDigit()
      .foregroundStyle(tinted ? Color.primary : GW.ink)
      .rollingNumber(Double(karat.rawValue))
      .padding(.horizontal, size * 0.5)
      .padding(.vertical, size * 0.18)
      .background {
        if tinted {
          Capsule().strokeBorder(Color.primary.opacity(0.7), lineWidth: 1)
        } else {
          Capsule().fill(GW.mintFill)
        }
      }
      .widgetAccentable()
  }
}

struct ChangeText: View {
  let ratio: Double
  var size: CGFloat = 13
  var decimals: Int = 2
  var suffix: String? = "today"
  var amount: String? = nil
  var colored = true

  var body: some View {
    let up = ratio >= 0
    HStack(spacing: 3) {
      Image(systemName: up ? "arrowtriangle.up.fill" : "arrowtriangle.down.fill")
        .font(.system(size: size * 0.58, weight: .bold))
      if let amount {
        Text(amount).font(.system(size: size, weight: .semibold)).monospacedDigit()
        Text("·").font(.system(size: size, weight: .semibold)).opacity(0.6)
      }
      Text(GWFormat.pct(ratio, decimals: decimals))
        .font(.system(size: size, weight: .semibold))
        .monospacedDigit()
        .rollingNumber(ratio)
      if let suffix {
        Text(suffix)
          .font(.system(size: size, weight: .regular))
          .foregroundStyle(colored ? GW.text3 : Color.secondary)
      }
    }
    .lineLimit(1)
    .minimumScaleFactor(0.8)
    .foregroundStyle(colored ? (up ? GW.up : GW.down) : Color.primary)
  }
}

struct MarketDot: View {
  let market: MarketStatus
  var body: some View {
    Circle()
      .fill(market.isOpen ? GW.up : GW.text3)
      .frame(width: 6, height: 6)
      .shadow(color: market.isOpen ? GW.up.opacity(0.7) : .clear, radius: 3)
  }
}

/// "Closes in 5:51:16", ticking every second without a reload.
struct MarketLine: View {
  let market: MarketStatus
  var size: CGFloat = 11

  var body: some View {
    HStack(spacing: 5) {
      MarketDot(market: market)
      Group {
        if let next = market.next, next > Date() {
          if market.isOpen {
            Text("Closes in ") + Text(next, style: .timer)
          } else if next.timeIntervalSinceNow < 3 * 3600 {
            Text("Opens in ") + Text(next, style: .timer)
          } else {
            Text("Opens " + MarketLine.dayTime.string(from: next))
          }
        } else {
          Text(market.isOpen ? "Market open" : "Market closed")
        }
      }
      .font(.system(size: size, weight: .medium))
      .monospacedDigit()
      .foregroundStyle(GW.text2)
      .lineLimit(1)
    }
  }

  /// "Mon 3:00 AM", in the phone's own time zone.
  static let dayTime: DateFormatter = {
    let f = DateFormatter()
    f.setLocalizedDateFormatFromTemplate("EEE j:mm")
    return f
  }()
}

/// Today's price path: gold line, soft fill, yesterday's close dotted.
struct DaySparkline: View {
  let points: [Double]
  var baseline: Double? = nil
  var lineWidth: CGFloat = 2
  var fill = true
  var dot = true
  var color: Color = GW.gold
  var headroom: Double = 0.14

  private var fillStyle: LinearGradient {
    LinearGradient(colors: [color.opacity(0.34), color.opacity(0.0)], startPoint: .top, endPoint: .bottom)
  }

  var body: some View {
    let all = points + (baseline.map { [$0] } ?? [])
    let lo0 = all.min() ?? 0
    let hi0 = all.max() ?? 1
    let pad = max((hi0 - lo0) * headroom, hi0 * 0.0004)
    let lo = lo0 - pad
    let hi = hi0 + pad
    let lastX = Double(max(points.count - 1, 1))
    // Room on the right so the end dot isn't cut by the widget's edge.
    let endX = lastX * (dot ? 1.045 : 1)
    Chart {
      if let baseline {
        RuleMark(y: .value("Close", baseline))
          .foregroundStyle(GW.text3.opacity(0.6))
          .lineStyle(StrokeStyle(lineWidth: 1, dash: [1.5, 3]))
      }
      ForEach(Array(points.enumerated()), id: \.offset) { i, p in
        if fill {
          AreaMark(x: .value("t", Double(i)), yStart: .value("lo", lo), yEnd: .value("p", p))
            .foregroundStyle(fillStyle)
            .interpolationMethod(.monotone)
        }
        LineMark(x: .value("t", Double(i)), y: .value("p", p))
          .foregroundStyle(color)
          .lineStyle(StrokeStyle(lineWidth: lineWidth, lineCap: .round, lineJoin: .round))
          .interpolationMethod(.monotone)
      }
      if dot, fill, let last = points.last {
        // Carry the fill on to the edge, past the end dot.
        AreaMark(x: .value("t", endX), yStart: .value("lo", lo), yEnd: .value("p", last))
          .foregroundStyle(fillStyle)
          .interpolationMethod(.monotone)
      }
      if dot, let last = points.last {
        PointMark(x: .value("t", lastX), y: .value("p", last))
          .symbolSize(130)
          .foregroundStyle(GW.goldLight.opacity(0.22))
        PointMark(x: .value("t", lastX), y: .value("p", last))
          .symbolSize(30)
          .foregroundStyle(GW.goldLight)
      }
    }
    .chartXAxis(.hidden)
    .chartYAxis(.hidden)
    .chartLegend(.hidden)
    .chartXScale(domain: 0...endX)
    .chartYScale(domain: lo...hi)
    .widgetAccentable()
  }
}

/// A karat that switches the widget when tapped (iOS 17+ interactive
/// widgets). Elsewhere, and in previews, it's just the label.
struct KaratTap<Label: View>: View {
  let karat: Karat
  var enabled = true
  @ViewBuilder let label: () -> Label

  var body: some View {
    if enabled {
      if #available(iOS 17.0, *) {
        Button(intent: SelectKaratIntent(karat: karat.rawValue)) { label() }
          .buttonStyle(.plain)
      } else {
        label()
      }
    } else {
      label()
    }
  }
}

/// One line of the rate board: "22K   412.61".
struct KaratRow: View {
  @Environment(\.gwTinted) private var tinted
  let karat: Karat
  let value: String
  let selected: Bool
  var size: CGFloat = 14

  var body: some View {
    let onPill = selected && !tinted
    HStack(spacing: 0) {
      Text(karat.label)
        .font(.system(size: size * 0.78, weight: .bold))
        .monospacedDigit()
        .foregroundStyle(onPill ? GW.ink : GW.text3)
      Spacer(minLength: 6)
      Text(value)
        .font(.system(size: size, weight: .semibold))
        .monospacedDigit()
        .foregroundStyle(onPill ? GW.ink : GW.text)
        .lineLimit(1)
        .minimumScaleFactor(0.7)
        .rollingDigits()
    }
    .padding(.horizontal, 9)
    .frame(maxHeight: .infinity)
    .contentShape(Rectangle())
  }
}

/// The minted-gold pill behind the chosen karat. It is one view that moves,
/// so when the karat changes it slides to the new row instead of blinking.
struct KaratPill: View {
  @Environment(\.gwTinted) private var tinted
  var radius: CGFloat = 8

  var body: some View {
    if tinted {
      RoundedRectangle(cornerRadius: radius, style: .continuous)
        .fill(Color.primary.opacity(0.16))
        .widgetAccentable()
    } else {
      RoundedRectangle(cornerRadius: radius, style: .continuous)
        .fill(GW.mintFill)
        .shadow(color: GW.gold.opacity(0.35), radius: 6, y: 1)
    }
  }
}

/// What you paid against what it's worth now, as one bar.
struct PaidNowBar: View {
  @Environment(\.gwTinted) private var tinted
  let paid: Double
  let now: Double
  let currency: WidgetCurrency
  var labels = true

  var body: some View {
    let base: AnyShapeStyle = tinted ? AnyShapeStyle(Color.primary) : AnyShapeStyle(GW.mintFill)
    let gainStyle: Color = tinted ? Color.primary.opacity(0.4) : GW.up
    let lossStyle: Color = tinted ? Color.primary.opacity(0.22) : GW.down.opacity(0.45)
    VStack(spacing: 5) {
      GeometryReader { g in
        let top = max(paid, now, 0.0001)
        let w = g.size.width
        let paidW = w * paid / top
        let nowW = w * now / top
        ZStack(alignment: .leading) {
          Capsule().fill(Color.white.opacity(0.08))
          if now >= paid {
            Capsule().fill(gainStyle).frame(width: nowW)
            Capsule().fill(base).frame(width: paidW).widgetAccentable()
          } else {
            Capsule().fill(lossStyle).frame(width: paidW)
            Capsule().fill(base).frame(width: nowW).widgetAccentable()
          }
        }
      }
      .frame(height: 6)
      if labels {
        HStack {
          Text("Paid ").foregroundColor(GW.text3)
            + Text(currency.number(paid, decimals: 0)).foregroundColor(GW.text2)
          Spacer(minLength: 4)
          Text("Now ").foregroundColor(GW.text3)
            + Text(currency.number(now, decimals: 0)).foregroundColor(GW.text)
        }
        .font(.system(size: 10, weight: .medium))
        .monospacedDigit()
        .lineLimit(1)
        .minimumScaleFactor(0.8)
      }
    }
  }
}

struct HallmarkCoin: View {
  @Environment(\.gwTinted) private var tinted
  var size: CGFloat = 16

  var body: some View {
    ZStack {
      if tinted {
        Circle().strokeBorder(Color.primary.opacity(0.8), lineWidth: size * 0.07)
      } else {
        Circle().fill(LinearGradient(colors: GW.mint, startPoint: .topLeading, endPoint: .bottomTrailing))
        Circle().strokeBorder(GW.ink.opacity(0.25), lineWidth: size * 0.06).padding(size * 0.12)
      }
      Text("Au")
        .font(.system(size: size * 0.4, weight: .heavy, design: .rounded))
        .foregroundStyle(tinted ? Color.primary : GW.ink.opacity(0.8))
    }
    .frame(width: size, height: size)
    .widgetAccentable()
  }
}

struct ProChip: View {
  @Environment(\.gwTinted) private var tinted
  var body: some View {
    Text("PRO")
      .font(.system(size: 9, weight: .heavy))
      .foregroundStyle(tinted ? Color.primary : GW.ink)
      .padding(.horizontal, 5)
      .padding(.vertical, 2)
      .background {
        if tinted {
          Capsule().strokeBorder(Color.primary.opacity(0.7), lineWidth: 1)
        } else {
          Capsule().fill(GW.mintFill)
        }
      }
      .widgetAccentable()
  }
}

// MARK: - Price widget

struct PriceWidgetView: View {
  @Environment(\.gwTinted) private var tinted
  let family: WidgetFamily
  let m: GoldWidgetModel
  /// Karat taps switch the widget (off in previews).
  var interactive = false

  var body: some View {
    switch family {
    case .systemMedium: medium
    case .systemLarge: large
    case .accessoryRectangular: lockRect
    case .accessoryCircular: lockCircle
    case .accessoryInline: lockInline
    default: small
    }
  }

  private var hero: String { m.hasPrice ? m.currency.number(m.perGram(m.karat)) : "—" }
  private var unit: String { "\(m.currency.code)/g" }
  private var karatIndex: CGFloat { CGFloat(Karat.allCases.firstIndex(of: m.karat) ?? 0) }

  private func heroText(_ size: CGFloat, tracking: CGFloat) -> some View {
    Text(hero)
      .font(.system(size: size, weight: .semibold))
      .monospacedDigit()
      .tracking(tracking)
      .foregroundStyle(GW.text)
      .lineLimit(1)
      .minimumScaleFactor(0.55)
      .rollingNumber(m.perGram(m.karat))
      .pendingWhileUpdating()
  }

  // Small: karat stamp, the price per gram, today's move, today's line.
  // Tapping the stamp moves to the next karat.
  private var small: some View {
    ZStack(alignment: .bottom) {
      if m.series.count > 1 {
        DaySparkline(points: m.series, baseline: m.hasChange ? m.prevClose : nil)
          .frame(height: 60)
      }
      VStack(alignment: .leading, spacing: 3) {
        HStack(spacing: 6) {
          KaratTap(karat: m.karat.next, enabled: interactive) {
            HStack(spacing: 6) {
              KaratStamp(karat: m.karat)
              Text(unit)
                .font(GW.label())
                .foregroundStyle(GW.text3)
            }
            .contentShape(Rectangle())
          }
          Spacer(minLength: 0)
          MarketDot(market: m.market)
        }
        .padding(.bottom, 9)
        heroText(32, tracking: -0.8)
        if m.hasChange { ChangeText(ratio: m.changeRatio, size: 12.5, suffix: m.changeSuffix) }
        Spacer(minLength: 0)
      }
      .padding(15)
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }
  }

  // Medium: the price on the left, the souk rate board on the right.
  private var medium: some View {
    HStack(spacing: 0) {
      ZStack(alignment: .bottom) {
        if m.series.count > 1 {
          DaySparkline(points: m.series, baseline: m.hasChange ? m.prevClose : nil)
            .frame(height: 58)
        }
        VStack(alignment: .leading, spacing: 3) {
          HStack(spacing: 6) {
            HallmarkCoin(size: 16)
            Text("GOLD · \(unit)")
              .font(GW.label())
              .tracking(0.6)
              .foregroundStyle(GW.gold)
          }
          .padding(.bottom, 8)
          heroText(34, tracking: -0.9)
          if m.hasChange { ChangeText(ratio: m.changeRatio, size: 12.5, suffix: m.changeSuffix) }
          Spacer(minLength: 0)
        }
        .padding(15)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
      }
      .frame(width: 176)

      VStack(spacing: 0) {
        let rowH: CGFloat = 25
        let gap: CGFloat = 3
        ZStack(alignment: .top) {
          KaratPill()
            .frame(height: rowH)
            .offset(y: karatIndex * (rowH + gap))
          VStack(spacing: gap) {
            ForEach(Karat.allCases) { k in
              KaratTap(karat: k, enabled: interactive) {
                KaratRow(
                  karat: k,
                  value: m.hasPrice ? m.currency.number(m.perGram(k)) : "—",
                  selected: k == m.karat
                )
              }
              .frame(height: rowH)
            }
          }
        }
        Spacer(minLength: 0)
        MarketLine(market: m.market, size: 9.5)
          .frame(maxWidth: .infinity, alignment: .leading)
          .padding(.leading, 9)
      }
      .padding(.vertical, 13)
      .padding(.trailing, 13)
    }
  }

  // Large: everything, with the day's low and high.
  private var large: some View {
    VStack(alignment: .leading, spacing: 0) {
      HStack(spacing: 7) {
        HallmarkCoin(size: 20)
        Text("Gold")
          .font(GW.display(18))
          .foregroundStyle(GW.text)
        Spacer(minLength: 0)
        MarketLine(market: m.market, size: 10.5)
      }
      .padding(.bottom, 14)

      HStack(alignment: .firstTextBaseline, spacing: 6) {
        Text(hero)
          .font(.system(size: 46, weight: .semibold))
          .monospacedDigit()
          .tracking(-1.4)
          .foregroundStyle(GW.text)
          .lineLimit(1)
          .minimumScaleFactor(0.6)
          .rollingNumber(m.perGram(m.karat))
          .pendingWhileUpdating()
        Text(unit)
          .font(.system(size: 13, weight: .semibold))
          .foregroundStyle(GW.text3)
      }
      HStack(spacing: 8) {
        KaratStamp(karat: m.karat, size: 10.5)
        if m.hasChange {
          ChangeText(
            ratio: m.changeRatio, size: 12.5, suffix: m.changeSuffix,
            amount: (m.perGramChange >= 0 ? "+" : "−") + m.currency.number(m.perGramChange)
          )
        }
      }
      .padding(.top, 2)

      if m.dayHigh > 0, m.dayLow > 0 {
        HStack(spacing: 10) {
          Spacer(minLength: 0)
          Text("Low ").foregroundColor(GW.text3)
            + Text(m.currency.number(m.dayLow / GoldWidgetModel.gramsPerOunce * m.karat.fraction))
              .foregroundColor(GW.text2)
          Text("High ").foregroundColor(GW.text3)
            + Text(m.currency.number(m.dayHigh / GoldWidgetModel.gramsPerOunce * m.karat.fraction))
              .foregroundColor(GW.text2)
        }
        .font(.system(size: 10, weight: .medium))
        .monospacedDigit()
        .padding(.top, 8)
      }
      Group {
        if m.series.count > 1 {
          DaySparkline(points: m.series, baseline: m.hasChange ? m.prevClose : nil, lineWidth: 2.2)
        } else {
          Color.clear
        }
      }
      .frame(height: 104)
      .padding(.top, 4)
      .padding(.horizontal, -16)

      GeometryReader { g in
        let gap: CGFloat = 4
        let w = (g.size.width - gap * 3) / 4
        ZStack(alignment: .leading) {
          HStack(spacing: gap) {
            ForEach(Karat.allCases) { _ in
              RoundedRectangle(cornerRadius: 9, style: .continuous)
                .fill(Color.white.opacity(0.045))
                .frame(width: w)
            }
          }
          KaratPill(radius: 9)
            .frame(width: w)
            .offset(x: karatIndex * (w + gap))
          HStack(spacing: gap) {
            ForEach(Karat.allCases) { k in
              let onPill = k == m.karat && !tinted
              KaratTap(karat: k, enabled: interactive) {
                VStack(spacing: 3) {
                  Text(k.label)
                    .font(.system(size: 10, weight: .bold))
                    .foregroundStyle(onPill ? GW.ink : GW.text3)
                  Text(m.hasPrice ? m.currency.number(m.perGram(k)) : "—")
                    .font(.system(size: 14, weight: .semibold))
                    .monospacedDigit()
                    .foregroundStyle(onPill ? GW.ink : GW.text)
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
                    .rollingNumber(m.perGram(k))
                }
                .frame(width: w)
                .frame(maxHeight: .infinity)
                .contentShape(Rectangle())
              }
            }
          }
        }
      }
      .frame(height: 46)
      .padding(.top, 10)

      Spacer(minLength: 0)
      HStack {
        Text(m.hasPrice ? "$" + GWFormat.number(m.spot, decimals: 2) + " / oz" : "")
        Spacer()
        Text("Updated ") + Text(m.updatedAt, style: .time)
      }
      .font(.system(size: 10, weight: .medium))
      .monospacedDigit()
      .foregroundStyle(GW.text3)
      .lineLimit(1)
    }
    .padding(16)
  }

  // Lock screen: the system draws these in one colour, so no gold here.
  private var lockRect: some View {
    HStack(spacing: 8) {
      VStack(alignment: .leading, spacing: 0) {
        Text("\(m.karat.label) · \(unit)")
          .font(.system(size: 11, weight: .semibold))
          .foregroundStyle(.secondary)
        Text(hero)
          .font(.system(size: 22, weight: .semibold))
          .monospacedDigit()
          .lineLimit(1)
          .minimumScaleFactor(0.6)
          .rollingNumber(m.perGram(m.karat))
        if m.hasChange {
          ChangeText(ratio: m.changeRatio, size: 11, suffix: nil, colored: false)
        }
      }
      Spacer(minLength: 0)
      if m.series.count > 1 {
        DaySparkline(
          points: m.series, baseline: m.hasChange ? m.prevClose : nil,
          lineWidth: 1.6, fill: false, dot: false, color: .primary
        )
        .frame(width: 54, height: 34)
      }
    }
    .frame(maxWidth: .infinity, alignment: .leading)
  }

  @ViewBuilder private var lockCircle: some View {
    if m.hasPrice, m.dayHigh > m.dayLow {
      Gauge(value: min(max(m.spot, m.dayLow), m.dayHigh), in: m.dayLow...m.dayHigh) {
        Text(m.karat.label)
      } currentValueLabel: {
        Text(m.currency.compact(m.perGram(m.karat)))
      }
      .gaugeStyle(.accessoryCircular)
    } else {
      ZStack {
        AccessoryWidgetBackground()
        Text(m.hasPrice ? m.currency.compact(m.perGram(m.karat)) : "—")
          .font(.system(size: 15, weight: .semibold))
      }
    }
  }

  private var lockInline: some View {
    let arrow = m.isUp ? "▲" : "▼"
    let change = m.hasChange ? " \(arrow)\(GWFormat.pct(m.changeRatio))" : ""
    return Text("Gold \(m.karat.label) \(hero) \(m.currency.code)\(change)")
  }
}

// MARK: - Portfolio widget

struct PortfolioWidgetView: View {
  let family: WidgetFamily
  let m: GoldWidgetModel

  var body: some View {
    if !m.pro {
      locked
    } else if !m.hasHoldings {
      empty
    } else {
      switch family {
      case .systemMedium: medium
      case .accessoryRectangular: lockRect
      default: small
      }
    }
  }

  private var valueNumber: String {
    m.currency.number(m.value, decimals: m.value * m.currency.rate >= 1000 ? 0 : 2)
  }

  private func heroValue(_ size: CGFloat) -> some View {
    HStack(alignment: .firstTextBaseline, spacing: 3) {
      Text(m.currency.symbol)
        .font(.system(size: size * 0.42, weight: .semibold))
        .foregroundStyle(GW.text2)
      Text(valueNumber)
        .font(.system(size: size, weight: .semibold))
        .monospacedDigit()
        .tracking(-size * 0.025)
        .foregroundStyle(GW.text)
        .rollingNumber(m.value)
    }
    .lineLimit(1)
    .minimumScaleFactor(0.55)
  }

  private var header: some View {
    HStack(spacing: 6) {
      Text("YOUR GOLD")
        .font(GW.label())
        .tracking(0.8)
        .foregroundStyle(GW.gold)
      Spacer(minLength: 0)
      Text(GWFormat.grams(m.pureGrams))
        .font(GW.label())
        .monospacedDigit()
        .foregroundStyle(GW.text3)
    }
  }

  private var small: some View {
    VStack(alignment: .leading, spacing: 3) {
      header
      Spacer(minLength: 0)
      heroValue(28)
      ChangeText(ratio: m.gainRatio, size: 12, decimals: 1, suffix: "overall")
      Spacer(minLength: 0)
      PaidNowBar(paid: m.costBasis, now: m.value, currency: m.currency)
    }
    .padding(15)
  }

  private var medium: some View {
    HStack(spacing: 18) {
      VStack(alignment: .leading, spacing: 3) {
        header
        Spacer(minLength: 0)
        heroValue(34)
        ChangeText(
          ratio: m.gainRatio, size: 12.5, decimals: 1, suffix: "overall",
          amount: (m.gain >= 0 ? "+" : "−") + m.currency.number(m.gain, decimals: 0)
        )
        Spacer(minLength: 0)
        if m.hasChange {
          HStack(spacing: 4) {
            Text("Today")
              .foregroundStyle(GW.text3)
            Text((m.todayGain >= 0 ? "+" : "−") + m.currency.amount(abs(m.todayGain), decimals: 0))
              .foregroundStyle(m.todayGain >= 0 ? GW.up : GW.down)
              .monospacedDigit()
          }
          .font(.system(size: 11, weight: .medium))
        }
      }
      VStack(alignment: .leading, spacing: 9) {
        compareRow("PAID / g", m.currency.number(m.paidPerGram), GW.text2)
        compareRow(
          "NOW / g", m.currency.number(m.perGram(.k24)),
          m.perGram(.k24) >= m.paidPerGram ? GW.up : GW.down
        )
        Spacer(minLength: 0)
        PaidNowBar(paid: m.costBasis, now: m.value, currency: m.currency, labels: false)
        Text("\(m.holdings) \(m.holdings == 1 ? "piece" : "pieces") · 24K value")
          .font(.system(size: 9.5, weight: .medium))
          .foregroundStyle(GW.text3)
      }
      .frame(width: 118)
    }
    .padding(15)
  }

  private func compareRow(_ label: String, _ value: String, _ color: Color) -> some View {
    VStack(alignment: .leading, spacing: 1) {
      Text(label)
        .font(.system(size: 9, weight: .semibold))
        .tracking(0.6)
        .foregroundStyle(GW.text3)
      Text(value)
        .font(.system(size: 16, weight: .semibold))
        .monospacedDigit()
        .foregroundStyle(color)
        .lineLimit(1)
        .minimumScaleFactor(0.7)
        .rollingDigits()
    }
  }

  // Free users: their own grams, the value hidden behind Pro. Opens the offer.
  private var locked: some View {
    VStack(alignment: .leading, spacing: 4) {
      HStack {
        Text("YOUR GOLD")
          .font(GW.label())
          .tracking(0.8)
          .foregroundStyle(GW.gold)
        Spacer(minLength: 0)
        ProChip()
      }
      Spacer(minLength: 0)
      if m.hasHoldings {
        Text(GWFormat.grams(m.pureGrams) + " of gold")
          .font(GW.display(16))
          .foregroundStyle(GW.text)
          .lineLimit(1)
          .minimumScaleFactor(0.7)
        if family != .accessoryRectangular {
          HStack(alignment: .firstTextBaseline, spacing: 3) {
            Text(m.currency.symbol)
              .font(.system(size: 12, weight: .semibold))
              .foregroundStyle(GW.text3)
            // Same length as the real figure, but never the real digits.
            Text(String(valueNumber.map { $0.isNumber ? "8" : $0 }))
              .font(.system(size: 26, weight: .semibold))
              .monospacedDigit()
              .foregroundStyle(GW.gold)
              .blur(radius: 6)
          }
        }
        Text("Its value, live, with Pro")
          .font(.system(size: 10.5, weight: .medium))
          .foregroundStyle(GW.text3)
      } else {
        Text("Your gold, live")
          .font(GW.display(17))
          .foregroundStyle(GW.text)
        Text("Add your gold, then unlock with Pro")
          .font(.system(size: 10.5, weight: .medium))
          .foregroundStyle(GW.text3)
      }
    }
    .padding(family == .accessoryRectangular ? 0 : 15)
  }

  private var empty: some View {
    VStack(alignment: .leading, spacing: 4) {
      HallmarkCoin(size: 22)
      Spacer(minLength: 0)
      Text("Add your gold")
        .font(GW.display(17))
        .foregroundStyle(GW.text)
      Text("See what it's worth, live.")
        .font(.system(size: 10.5, weight: .medium))
        .foregroundStyle(GW.text3)
    }
    .padding(family == .accessoryRectangular ? 0 : 15)
    .frame(maxWidth: .infinity, alignment: .leading)
  }

  private var lockRect: some View {
    VStack(alignment: .leading, spacing: 0) {
      Text("YOUR GOLD · \(GWFormat.grams(m.pureGrams))")
        .font(.system(size: 11, weight: .semibold))
        .foregroundStyle(.secondary)
      Text(m.currency.amount(m.value, decimals: 0))
        .font(.system(size: 22, weight: .semibold))
        .monospacedDigit()
        .lineLimit(1)
        .minimumScaleFactor(0.6)
        .rollingNumber(m.value)
      ChangeText(ratio: m.gainRatio, size: 11, decimals: 1, suffix: "overall", colored: false)
    }
    .frame(maxWidth: .infinity, alignment: .leading)
  }
}
