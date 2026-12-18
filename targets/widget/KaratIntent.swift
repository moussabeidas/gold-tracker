import AppIntents
import WidgetKit

/// Tapping a karat on a widget makes it the one every price widget shows.
@available(iOS 17.0, *)
struct SelectKaratIntent: AppIntent {
  static let title: LocalizedStringResource = "Show karat"
  static let isDiscoverable = false

  @Parameter(title: "Karat")
  var karat: Int

  init() {}

  init(karat: Int) {
    self.karat = karat
  }

  func perform() async throws -> some IntentResult {
    if Karat(rawValue: karat) != nil {
      UserDefaults(suiteName: APP_GROUP)?.set(karat, forKey: WIDGET_KARAT_KEY)
    }
    // The tapped widget reloads on its own; this updates the other sizes.
    WidgetCenter.shared.reloadTimelines(ofKind: "GoldPriceWidget")
    return .result()
  }
}
