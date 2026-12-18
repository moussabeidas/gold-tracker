import WidgetKit
import SwiftUI

struct GoldPriceWidget: Widget {
  let kind = "GoldPriceWidget"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: GoldProvider()) { entry in
      GoldPriceEntryView(entry: entry)
    }
    .configurationDisplayName("Gold Price")
    .description("Gold per gram in your currency, with today's move. Tap a karat to switch.")
    .supportedFamilies([
      .systemSmall, .systemMedium, .systemLarge,
      .accessoryRectangular, .accessoryInline, .accessoryCircular,
    ])
    .goldContentMargins()
  }
}

struct GoldPriceEntryView: View {
  @Environment(\.widgetFamily) private var family
  @Environment(\.widgetRenderingMode) private var renderingMode
  let entry: GoldEntry

  var body: some View {
    PriceWidgetView(family: family, m: entry.model, interactive: true)
      .environment(\.gwTinted, renderingMode == .accented)
      .goldWidgetContainer(family)
  }
}
