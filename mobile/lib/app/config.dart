/// Configuration runtime. Passer l'URL via :
/// `flutter run --dart-define=API_BASE_URL=http://10.0.2.2:3001`
class AppConfig {
  AppConfig._();

  /// Émulateur Android → machine hôte. Sur téléphone réel, utiliser l'IP LAN.
  static const String apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://10.0.2.2:3001',
  );

  static const Duration httpTimeout = Duration(seconds: 20);
}
