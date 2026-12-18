import WidgetKit
import SwiftUI

struct PortfolioWidget: Widget {
  let kind = "PortfolioWidget"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: GoldProvider()) { entry in
      PortfolioEntryView(entry: entry)
    }
    .configurationDisplayName("My Gold Portfolio")
    .description("What your gold is worth today, against what you paid.")
    .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular])
    .goldContentMargins()
  }
}

struct PortfolioEntryView: View {
  @Environment(\.widgetFamily) private var family
  @Environment(\.widgetRenderingMode) private var renderingMode
  let entry: GoldEntry

  var body: some View {
    PortfolioWidgetView(family: family, m: entry.model)
      .environment(\.gwTinted, renderingMode == .accented)
      .goldWidgetContainer(family)
      .widgetURL(entry.model.pro ? nil : URL(string: "goldtracker://paywall?from=widget"))
  }
}
