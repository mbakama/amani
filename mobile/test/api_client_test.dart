import 'dart:convert';

import 'package:amani_mobile/core/api_client.dart';
import 'package:amani_mobile/core/api_exception.dart';
import 'package:amani_mobile/core/models/work.dart';
import 'package:amani_mobile/features/home/works_repository.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;

void main() {
  group('Work.fromJson', () {
    test('parse une œuvre complète', () {
      final work = Work.fromJson({
        'id': 'w1',
        'type': 'music',
        'title': 'Chant',
        'style': 'Gospel',
        'playCount': 3,
        'isFeatured': true,
        'artist': {'id': 'a1', 'fullName': 'Awa', 'city': 'Kinshasa'},
      });

      expect(work.id, 'w1');
      expect(work.typeLabel, 'Musique');
      expect(work.artist.fullName, 'Awa');
      expect(work.isFeatured, isTrue);
    });
  });

  group('ApiClient / WorksRepository', () {
    test('fetchRecent décode la liste', () async {
      final client = ApiClient(
        baseUrl: 'http://example.test',
        get: (uri, {headers}) async {
          expect(uri.path, '/works');
          return http.Response(
            jsonEncode([
              {
                'id': 'w1',
                'type': 'poem',
                'title': 'Vers',
                'playCount': 0,
                'artist': {'id': 'a1', 'fullName': 'Leo'},
              },
            ]),
            200,
            headers: {'content-type': 'application/json'},
          );
        },
      );

      final works = await WorksRepository(client).fetchRecent();
      expect(works, hasLength(1));
      expect(works.first.title, 'Vers');
      expect(works.first.typeLabel, 'Poésie');
    });

    test('erreur réseau explicite', () async {
      final client = ApiClient(
        baseUrl: 'http://example.test',
        get: (uri, {headers}) async {
          throw Exception('socket');
        },
      );

      expect(
        () => client.getJson('/works'),
        throwsA(isA<ApiException>()),
      );
    });

    test('status HTTP non-2xx', () async {
      final client = ApiClient(
        baseUrl: 'http://example.test',
        get: (uri, {headers}) async {
          return http.Response('Nope', 500);
        },
      );

      expect(
        () => client.getJson('/works'),
        throwsA(
          isA<ApiException>().having((e) => e.statusCode, 'status', 500),
        ),
      );
    });
  });
}
