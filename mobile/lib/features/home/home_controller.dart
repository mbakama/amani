import 'package:flutter/foundation.dart';

import '../../core/api_exception.dart';
import '../../core/models/work.dart';
import 'works_repository.dart';

enum HomeLoadState { idle, loading, ready, empty, error }

class HomeController extends ChangeNotifier {
  HomeController(this._repo);

  final WorksRepository _repo;

  HomeLoadState state = HomeLoadState.idle;
  List<Work> featured = const [];
  List<Work> recent = const [];
  String? errorMessage;

  Future<void> load() async {
    state = HomeLoadState.loading;
    errorMessage = null;
    notifyListeners();

    try {
      final results = await Future.wait([
        _repo.fetchFeatured(),
        _repo.fetchRecent(),
      ]);
      featured = results[0];
      recent = results[1];

      if (featured.isEmpty && recent.isEmpty) {
        state = HomeLoadState.empty;
      } else {
        state = HomeLoadState.ready;
      }
    } on ApiException catch (e) {
      featured = const [];
      recent = const [];
      errorMessage = e.message;
      state = HomeLoadState.error;
    } catch (_) {
      featured = const [];
      recent = const [];
      errorMessage = 'Une erreur inattendue est survenue.';
      state = HomeLoadState.error;
    }

    notifyListeners();
  }
}
