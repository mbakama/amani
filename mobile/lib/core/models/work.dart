class WorkArtist {
  const WorkArtist({
    required this.id,
    required this.fullName,
    this.city,
  });

  final String id;
  final String fullName;
  final String? city;

  factory WorkArtist.fromJson(Map<String, dynamic> json) {
    return WorkArtist(
      id: json['id'] as String? ?? '',
      fullName: json['fullName'] as String? ?? 'Artiste',
      city: json['city'] as String?,
    );
  }
}

class Work {
  const Work({
    required this.id,
    required this.type,
    required this.title,
    required this.playCount,
    required this.artist,
    this.style,
    this.city,
    this.sourceType,
    this.fileUrl,
    this.externalUrl,
    this.textContent,
    this.durationSeconds,
    this.isFeatured = false,
    this.createdAt,
  });

  final String id;
  final String type;
  final String title;
  final String? style;
  final String? city;
  final String? sourceType;
  final String? fileUrl;
  final String? externalUrl;
  final String? textContent;
  final int? durationSeconds;
  final int playCount;
  final bool isFeatured;
  final String? createdAt;
  final WorkArtist artist;

  String get typeLabel {
    switch (type) {
      case 'music':
        return 'Musique';
      case 'slam':
        return 'Slam';
      case 'poem':
        return 'Poésie';
      default:
        return type;
    }
  }

  factory Work.fromJson(Map<String, dynamic> json) {
    final artistJson = json['artist'];
    return Work(
      id: json['id'] as String,
      type: json['type'] as String? ?? 'music',
      title: json['title'] as String? ?? 'Sans titre',
      style: json['style'] as String?,
      city: json['city'] as String?,
      sourceType: json['sourceType'] as String?,
      fileUrl: json['fileUrl'] as String?,
      externalUrl: json['externalUrl'] as String?,
      textContent: json['textContent'] as String?,
      durationSeconds: json['durationSeconds'] as int?,
      playCount: (json['playCount'] as num?)?.toInt() ?? 0,
      isFeatured: json['isFeatured'] as bool? ?? false,
      createdAt: json['createdAt'] as String?,
      artist: artistJson is Map<String, dynamic>
          ? WorkArtist.fromJson(artistJson)
          : const WorkArtist(id: '', fullName: 'Artiste'),
    );
  }

  static List<Work> listFromJson(dynamic raw) {
    if (raw is! List) return const [];
    return raw
        .whereType<Map>()
        .map((e) => Work.fromJson(Map<String, dynamic>.from(e)))
        .toList();
  }
}
