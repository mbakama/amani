import 'package:amani_mobile/app/app.dart';
import 'package:amani_mobile/core/api_client.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;

void main() {
  testWidgets('Accueil affiche Amani', (tester) async {
    final api = ApiClient(
      baseUrl: 'http://example.test',
      get: (uri, {headers}) async {
        return http.Response('[]', 200, headers: {
          'content-type': 'application/json',
        });
      },
    );

    await tester.pumpWidget(AmaniApp(apiClient: api));
    await tester.pump();
    expect(find.text('Amani'), findsWidgets);
    await tester.pumpAndSettle();
    expect(find.textContaining('Aucune œuvre'), findsOneWidget);
  });
}
