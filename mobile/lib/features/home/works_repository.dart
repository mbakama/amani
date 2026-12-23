import '../../core/api_client.dart';
import '../../core/models/work.dart';

class WorksRepository {
  WorksRepository(this._api);

  final ApiClient _api;

  Future<List<Work>> fetchRecent() async {
    final raw = await _api.getJson('/works');
    return Work.listFromJson(raw);
  }

  Future<List<Work>> fetchFeatured() async {
    final raw = await _api.getJson('/works/featured');
    return Work.listFromJson(raw);
  }
}
