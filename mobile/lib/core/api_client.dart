import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

import '../app/config.dart';
import 'api_exception.dart';

typedef HttpGet = Future<http.Response> Function(
  Uri url, {
  Map<String, String>? headers,
});

class ApiClient {
  ApiClient({
    String? baseUrl,
    http.Client? httpClient,
    HttpGet? get,
    Duration? timeout,
  })  : baseUrl = _normalizeBase(baseUrl ?? AppConfig.apiBaseUrl),
        _client = httpClient ?? http.Client(),
        _get = get,
        timeout = timeout ?? AppConfig.httpTimeout;

  final String baseUrl;
  final http.Client _client;
  final HttpGet? _get;
  final Duration timeout;

  static String _normalizeBase(String url) {
    if (url.endsWith('/')) return url.substring(0, url.length - 1);
    return url;
  }

  Uri _uri(String path) {
    final p = path.startsWith('/') ? path : '/$path';
    return Uri.parse('$baseUrl$p');
  }

  Future<dynamic> getJson(String path) async {
    final uri = _uri(path);
    try {
      final response = _get != null
          ? await _get(uri, headers: _headers).timeout(timeout)
          : await _client.get(uri, headers: _headers).timeout(timeout);

      if (response.statusCode >= 200 && response.statusCode < 300) {
        if (response.body.isEmpty) return null;
        return jsonDecode(response.body);
      }

      throw ApiException(
        _messageForStatus(response.statusCode, response.body),
        statusCode: response.statusCode,
      );
    } on TimeoutException {
      throw ApiException(
        'Délai dépassé. Vérifie ta connexion et réessaie.',
      );
    } on ApiException {
      rethrow;
    } on FormatException {
      throw ApiException('Réponse serveur invalide.');
    } catch (_) {
      throw ApiException(
        'Impossible de joindre le serveur ($baseUrl). '
        'Vérifie que l’API tourne et que l’URL est correcte.',
      );
    }
  }

  Map<String, String> get _headers => const {
        'Accept': 'application/json',
      };

  String _messageForStatus(int code, String body) {
    switch (code) {
      case 401:
        return 'Session expirée. Reconnecte-toi.';
      case 403:
        return 'Accès refusé.';
      case 404:
        return 'Ressource introuvable.';
      default:
        if (body.trim().isNotEmpty && body.length < 200) {
          return body;
        }
        return 'Erreur serveur ($code).';
    }
  }

  void close() {
    _client.close();
  }
}
