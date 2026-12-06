// Data shapes returned by the website's app API (src/app/api/v1). Kept loose: unknown fields are ignored.

typedef Json = Map<String, dynamic>;

int? _int(Object? v) => v is num ? v.toInt() : (v is String ? int.tryParse(v) : null);
double? _double(Object? v) => v is num ? v.toDouble() : (v is String ? double.tryParse(v) : null);
String? _str(Object? v) => v is String ? v : null;
List<Json> _list(Object? v) => v is List ? v.whereType<Map>().map((m) => Json.from(m)).toList() : const [];
List<String> _strings(Object? v) => v is List ? v.whereType<String>().toList() : const [];

enum MediaType {
  movie,
  tv;

  static MediaType parse(Object? v) => v == 'tv' ? MediaType.tv : MediaType.movie;
  String get label => this == MediaType.movie ? 'Movie' : 'TV';
}

enum ListStatus {
  watching('watching'),
  completed('completed'),
  onHold('on_hold'),
  dropped('dropped'),
  planToWatch('plan_to_watch');

  const ListStatus(this.api);
  final String api;

  static ListStatus? parse(Object? v) {
    for (final s in values) {
      if (s.api == v) return s;
    }
    return null;
  }

  /// Movies are watched in one go, so they skip Watching and On Hold.
  static List<ListStatus> forType(MediaType t) =>
      t == MediaType.movie ? const [completed, planToWatch, dropped] : values;

  String label([MediaType type = MediaType.tv]) => switch (this) {
        watching => 'Watching',
        completed => type == MediaType.movie ? 'Watched' : 'Completed',
        onHold => 'On Hold',
        dropped => 'Dropped',
        planToWatch => 'Plan to Watch',
      };
}

/// Plain-language meaning of each score, MyAnimeList style.
const scoreLabels = {
  10: 'Masterpiece',
  9: 'Great',
  8: 'Very good',
  7: 'Good',
  6: 'Fine',
  5: 'Average',
  4: 'Bad',
  3: 'Very bad',
  2: 'Horrible',
  1: 'Appalling',
};

class EntrySummary {
  const EntrySummary({required this.status, this.score, this.episodesWatched = 0, this.favorite = false, this.notes});
  final ListStatus status;
  final int? score;
  final int episodesWatched;
  final bool favorite;

  /// Private notes; only sent for the viewer's own entry on a title page.
  final String? notes;

  static EntrySummary? fromJson(Object? j) {
    if (j is! Map) return null;
    final status = ListStatus.parse(j['status']);
    if (status == null) return null;
    return EntrySummary(
      status: status,
      score: _int(j['score']),
      episodesWatched: _int(j['episodesWatched']) ?? 0,
      favorite: j['favorite'] == true,
      notes: _str(j['notes']),
    );
  }
}

/// Any poster in a grid or row: search results, discover, rankings, list rows, watchlist items.
class TitleCard {
  const TitleCard({
    required this.mediaType,
    required this.tmdbId,
    required this.name,
    this.titleId,
    this.year,
    this.posterPath,
    this.backdropPath,
    this.overview,
    this.voteAverage,
    this.voteCount,
    this.entry,
  });

  final MediaType mediaType;
  final int tmdbId;
  final int? titleId;
  final String name;
  final int? year;
  final String? posterPath;
  final String? backdropPath;
  final String? overview;
  final double? voteAverage;
  final int? voteCount;
  final EntrySummary? entry;

  String get key => '${mediaType.name}:$tmdbId';
  String get path => '/${mediaType.name}/$tmdbId';

  factory TitleCard.fromJson(Json j) => TitleCard(
        mediaType: MediaType.parse(j['mediaType']),
        tmdbId: _int(j['tmdbId']) ?? 0,
        titleId: _int(j['titleId']),
        name: _str(j['name']) ?? 'Untitled',
        year: _int(j['year']),
        posterPath: _str(j['posterPath']),
        backdropPath: _str(j['backdropPath']),
        overview: _str(j['overview']),
        voteAverage: _double(j['voteAverage']),
        voteCount: _int(j['voteCount']),
        // Either `entry: {status, score}` (browse lists) or the fields inline (list rows, activity).
        entry: EntrySummary.fromJson(j['entry']) ?? EntrySummary.fromJson(j),
      );

  static List<TitleCard> list(Object? v) => _list(v).map(TitleCard.fromJson).toList();
}

class ListRow {
  const ListRow({
    required this.card,
    required this.titleId,
    required this.status,
    this.score,
    this.episodesWatched = 0,
    this.progressSeason,
    this.progressEpisode,
    this.totalEpisodes = 0,
  });

  final TitleCard card;
  final int titleId;
  final ListStatus status;
  final int? score;
  final int episodesWatched;
  final int? progressSeason;
  final int? progressEpisode;
  final int totalEpisodes;

  factory ListRow.fromJson(Json j) => ListRow(
        card: TitleCard.fromJson(j),
        titleId: _int(j['titleId']) ?? 0,
        status: ListStatus.parse(j['status']) ?? ListStatus.planToWatch,
        score: _int(j['score']),
        episodesWatched: _int(j['episodesWatched']) ?? 0,
        progressSeason: _int(j['progressSeason']),
        progressEpisode: _int(j['progressEpisode']),
        totalEpisodes: _int(j['totalEpisodes']) ?? 0,
      );

  String get progressLabel =>
      progressSeason == null ? 'Not started' : 'S$progressSeason · E$progressEpisode';
}

class Watchlist {
  const Watchlist({required this.id, required this.name, this.itemCount = 0, this.containsTitle = false, this.posters = const []});
  final int id;
  final String name;
  final int itemCount;
  final bool containsTitle;
  final List<String?> posters;

  factory Watchlist.fromJson(Json j) => Watchlist(
        id: _int(j['id']) ?? 0,
        name: _str(j['name']) ?? '',
        itemCount: _int(j['itemCount']) ?? 0,
        containsTitle: j['containsTitle'] == true,
        posters: j['posters'] is List ? (j['posters'] as List).map((p) => p is String ? p : null).toList() : const [],
      );

  static List<Watchlist> list(Object? v) => _list(v).map(Watchlist.fromJson).toList();
}

class ExtRating {
  const ExtRating({required this.source, required this.value, this.votes, this.url});
  final String source;
  final double value;
  final int? votes;
  final String? url;

  static List<ExtRating> list(Object? v) => _list(v)
      .map((j) => ExtRating(source: _str(j['source']) ?? '', value: _double(j['value']) ?? 0, votes: _int(j['votes']), url: _str(j['url'])))
      .toList();
}

class Provider {
  const Provider({required this.id, required this.name, this.logoPath, this.href});
  final int id;
  final String name;
  final String? logoPath;
  final String? href;

  static List<Provider> list(Object? v) => _list(v)
      .map((j) => Provider(id: _int(j['id']) ?? 0, name: _str(j['name']) ?? '', logoPath: _str(j['logoPath']), href: _str(j['href'])))
      .toList();
}

class CastMember {
  const CastMember({required this.id, required this.name, this.character = '', this.profilePath});
  final int id;
  final String name;
  final String character;
  final String? profilePath;
}

class Season {
  const Season({required this.seasonNumber, this.name, required this.episodeCount, this.airDate});
  final int seasonNumber;
  final String? name;
  final int episodeCount;
  final String? airDate;
}

class Episode {
  const Episode({required this.episodeNumber, this.name, this.airDate, this.runtime, this.rating, this.ratingVotes});
  final int episodeNumber;
  final String? name;
  final String? airDate;
  final int? runtime;

  /// TMDB's average out of 10; null when too few votes (the server decides).
  final double? rating;
  final int? ratingVotes;

  static List<Episode> list(Object? v) => _list(v)
      .map((j) => Episode(
            episodeNumber: _int(j['episodeNumber']) ?? 0,
            name: _str(j['name']),
            airDate: _str(j['airDate']),
            runtime: _int(j['runtime']),
            rating: _double(j['rating']),
            ratingVotes: _int(j['ratingVotes']),
          ))
      .toList();

  /// Episodes with no date count as aired, like the website.
  bool get aired {
    final d = airDate;
    if (d == null) return true;
    return d.compareTo(DateTime.now().toIso8601String().substring(0, 10)) <= 0;
  }
}

class TitleDetail {
  TitleDetail(this.j)
      : id = _int(j['id']) ?? 0,
        mediaType = MediaType.parse(j['mediaType']),
        tmdbId = _int(j['tmdbId']) ?? 0,
        name = _str(j['name']) ?? 'Untitled',
        year = _int(j['year']),
        posterPath = _str(j['posterPath']),
        backdropPath = _str(j['backdropPath']),
        genres = _strings(j['genres']),
        runtime = _int(j['runtime']),
        tvStatus = _str(j['tvStatus']),
        numberOfSeasons = _int(j['numberOfSeasons']),
        totalEpisodes = _int(j['totalEpisodes']) ?? 0,
        imdbId = _str(j['imdbId']),
        overview = _str((j['overview'] as Map?)?['text']) ?? '',
        overviewLanguage = _str((j['overview'] as Map?)?['language']),
        tagline = _str(j['tagline']),
        trailerKey = _str(j['trailerKey']),
        ratings = ExtRating.list(j['ratings']),
        tmdbAverage = _double((j['tmdbRating'] as Map?)?['average']),
        tmdbVotes = _int((j['tmdbRating'] as Map?)?['votes']),
        rank = _int(j['rank']),
        score = _double(j['score']),
        region = _str(j['region']) ?? 'US',
        extrasLoaded = j['extrasLoaded'] == true,
        providersLink = _str((j['providers'] as Map?)?['link']),
        stream = Provider.list((j['providers'] as Map?)?['stream']),
        rent = Provider.list((j['providers'] as Map?)?['rent']),
        buy = Provider.list((j['providers'] as Map?)?['buy']),
        cast = _list(j['cast'])
            .map((c) => CastMember(id: _int(c['id']) ?? 0, name: _str(c['name']) ?? '', character: _str(c['character']) ?? '', profilePath: _str(c['profilePath'])))
            .toList(),
        seasons = _list(j['seasons'])
            .map((s) => Season(seasonNumber: _int(s['seasonNumber']) ?? 0, name: _str(s['name']), episodeCount: _int(s['episodeCount']) ?? 0, airDate: _str(s['airDate'])))
            .toList(),
        similar = TitleCard.list(j['similar']),
        entry = EntrySummary.fromJson(j['entry']),
        breakdown = j['breakdown'] is Map ? StatusBreakdown(Json.from(j['breakdown'] as Map)) : null,
        reviews = _list(j['reviews']).map(Review.new).toList(),
        watchlists = Watchlist.list(j['watchlists']);

  final Json j;
  final int id;
  final MediaType mediaType;
  final int tmdbId;
  final String name;
  final int? year;
  final String? posterPath;
  final String? backdropPath;
  final List<String> genres;
  final int? runtime;
  final String? tvStatus;
  final int? numberOfSeasons;
  final int totalEpisodes;
  final String? imdbId;
  final String overview;
  final String? overviewLanguage;
  final String? tagline;
  final String? trailerKey;
  final List<ExtRating> ratings;
  final double? tmdbAverage;
  final int? tmdbVotes;
  final int? rank;
  final double? score;
  final String region;
  final bool extrasLoaded;
  final String? providersLink;
  final List<Provider> stream, rent, buy;
  final List<CastMember> cast;
  final List<Season> seasons;
  final List<TitleCard> similar;
  final EntrySummary? entry;
  final StatusBreakdown? breakdown;
  final List<Review> reviews;
  final List<Watchlist> watchlists;

  bool get hasProviders => stream.isNotEmpty || rent.isNotEmpty || buy.isNotEmpty;

  String get facts {
    final parts = <String>[
      year?.toString() ?? 'TBA',
      if (mediaType == MediaType.movie && runtime != null && runtime! > 0) formatRuntime(runtime!),
      if (mediaType == MediaType.tv && (numberOfSeasons ?? 0) > 0)
        '$numberOfSeasons season${numberOfSeasons == 1 ? '' : 's'} · $totalEpisodes episodes',
      if (mediaType == MediaType.tv) tvStatus == 'airing' ? 'Still airing' : 'Ended',
      ...genres.take(3),
    ];
    return parts.join(' · ');
  }

  /// Episodes before the given season starts (season 0, specials, never counts).
  int episodesBefore(int seasonNumber) =>
      seasons.where((s) => s.seasonNumber > 0 && s.seasonNumber < seasonNumber).fold(0, (n, s) => n + s.episodeCount);
}

String formatRuntime(int minutes) {
  final h = minutes ~/ 60;
  final m = minutes % 60;
  return h > 0 ? '${h}h ${m}m' : '${m}m';
}

class Me {
  Me(Json j)
      : id = _str(j['id']) ?? '',
        username = _str(j['username']),
        avatarUrl = _str(j['avatarUrl']),
        bannerUrl = _str(j['bannerUrl']),
        bannerFocus = _int(j['bannerFocus']) ?? 50,
        bio = _str(j['bio']),
        visibility = _str(j['visibility']) ?? 'public',
        region = _str(j['region']) ?? 'US',
        autoPlan = j['autoPlan'] != false,
        email = _str(j['email']),
        hasPassword = j['hasPassword'] == true,
        providers = _strings(j['providers']),
        regions = _list(j['regions']).map((r) => (value: _str(r['value']) ?? '', label: _str(r['label']) ?? '')).toList();

  final String id;
  final String? username;
  final String? avatarUrl;
  final String? bannerUrl;
  final int bannerFocus;
  final String? bio;
  final String visibility;
  final String region;
  final bool autoPlan;
  final String? email;
  final bool hasPassword;
  final List<String> providers;
  final List<({String value, String label})> regions;
}

class ProfileStats {
  ProfileStats(Json j)
      : total = _int(j['total']) ?? 0,
        completed = _int(j['completed']) ?? 0,
        watching = _int(j['watching']) ?? 0,
        planned = _int(j['planned']) ?? 0,
        onHold = _int(j['onHold']) ?? 0,
        dropped = _int(j['dropped']) ?? 0,
        episodes = _int(j['episodes']) ?? 0,
        minutes = _int(j['minutes']) ?? 0,
        meanScore = _double(j['meanScore']);

  final int total, completed, watching, planned, onHold, dropped, episodes, minutes;
  final double? meanScore;

  int count(ListStatus s) => switch (s) {
        ListStatus.watching => watching,
        ListStatus.completed => completed,
        ListStatus.onHold => onHold,
        ListStatus.dropped => dropped,
        ListStatus.planToWatch => planned,
      };
}

class UserProfile {
  UserProfile(Json j)
      : username = _str((j['profile'] as Map?)?['username']) ?? '',
        avatarUrl = _str((j['profile'] as Map?)?['avatarUrl']),
        bannerUrl = _str((j['profile'] as Map?)?['bannerUrl']),
        bannerFocus = _int((j['profile'] as Map?)?['bannerFocus']) ?? 50,
        bio = _str((j['profile'] as Map?)?['bio']),
        visibility = _str((j['profile'] as Map?)?['visibility']) ?? 'public',
        createdAt = DateTime.tryParse(_str((j['profile'] as Map?)?['createdAt']) ?? ''),
        isOwner = j['isOwner'] == true,
        isPrivate = j['isPrivate'] == true,
        stats = j['stats'] is Map ? ProfileStats(Json.from(j['stats'] as Map)) : null,
        recent = TitleCard.list(j['recent']),
        backdropPath = _str(j['backdropPath']),
        favorites = TitleCard.list(j['favorites']),
        scoreSpread = j['scoreSpread'] is List ? intList(j['scoreSpread']) : const [],
        topGenres = _list(j['topGenres']).map((g) => (name: _str(g['name']) ?? '', count: _int(g['count']) ?? 0)).toList();

  final String username;
  final String? avatarUrl;
  final String? bannerUrl;
  final int bannerFocus;
  final String? bio;
  final String visibility;
  final DateTime? createdAt;
  final bool isOwner;
  final bool isPrivate;
  final ProfileStats? stats;
  final List<TitleCard> recent;
  final String? backdropPath;
  final List<TitleCard> favorites;

  /// Titles given each score; index 0 is score 1. Empty for private profiles.
  final List<int> scoreSpread;
  final List<({String name, int count})> topGenres;
}

class RankedItem {
  RankedItem(Json j)
      : rank = _int(j['rank']) ?? 0,
        card = TitleCard.fromJson(j),
        genres = _strings(j['genres']),
        overview = _str(j['overview']),
        score = _double(j['score']),
        scoreNote = _str(j['scoreNote']) ?? '',
        ratings = ExtRating.list(j['ratings']);

  final int rank;
  final TitleCard card;
  final List<String> genres;
  final String? overview;
  final double? score;
  final String scoreNote;
  final List<ExtRating> ratings;
}

class Person {
  Person(Json j)
      : id = _int(j['id']) ?? 0,
        name = _str(j['name']) ?? '',
        department = _str(j['department']) ?? '',
        profilePath = _str(j['profilePath']);
  final int id;
  final String name;
  final String department;
  final String? profilePath;
}

class Option {
  const Option(this.value, this.label);
  final String value;
  final String label;
}

List<Option> genreOptions(Object? v) =>
    _list(v).map((g) => Option('${_int(g['id']) ?? 0}', _str(g['name']) ?? '')).toList();

List<int> intList(Object? v) => v is List ? v.map(_int).whereType<int>().toList() : const [];

List<Option> sortOptions(Object? v) =>
    _list(v).map((s) => Option(_str(s['value']) ?? '', _str(s['label']) ?? '')).toList();

/// How many people have a title on their list, by status.
class StatusBreakdown {
  StatusBreakdown(Json j)
      : counts = {for (final s in ListStatus.values) s: _int(j[s.api]) ?? 0},
        total = _int(j['total']) ?? 0,
        scored = _int(j['scored']) ?? 0,
        meanScore = _double(j['meanScore']);
  final Map<ListStatus, int> counts;
  final int total, scored;
  final double? meanScore;
}

class Review {
  Review(Json j)
      : id = _int(j['id']) ?? 0,
        body = _str(j['body']) ?? '',
        createdAt = DateTime.tryParse(_str(j['createdAt']) ?? ''),
        edited = j['edited'] == true,
        username = _str((j['author'] as Map?)?['username']) ?? '',
        avatarUrl = _str((j['author'] as Map?)?['avatarUrl']),
        score = _int(j['score']),
        status = ListStatus.parse(j['status']),
        helpfulCount = _int(j['helpfulCount']) ?? 0,
        votedHelpful = j['votedHelpful'] == true,
        mine = j['mine'] == true;
  final int id;
  final String body;
  final DateTime? createdAt;
  final bool edited;
  final String username;
  final String? avatarUrl;
  final int? score;
  final ListStatus? status;
  final int helpfulCount;
  final bool votedHelpful;
  final bool mine;
}

/// A personal pick with its one-line reason.
class Pick {
  Pick(Json j)
      : card = TitleCard.fromJson(j),
        titleId = _int(j['titleId']) ?? 0,
        reason = _str(j['reason']) ?? '',
        fresh = j['fresh'] != false;
  final TitleCard card;
  final int titleId;
  final String reason;

  /// False for a saved title in What to watch tonight (it gets no feedback button).
  final bool fresh;
}

class Picks {
  Picks(Json j)
      : forYou = _list(j['forYou']).map(Pick.new).toList(),
        tonight = _list(j['tonight']).map(Pick.new).toList(),
        watchTonight = _list(j['watchTonight']).map(Pick.new).toList(),
        because = _list(j['because'])
            .map((b) => (
                  seed: TitleCard.fromJson(Json.from((b['seed'] as Map?) ?? const {})),
                  items: _list(b['items']).map(Pick.new).toList(),
                ))
            .toList(),
        needsRatings = j['needsRatings'] == true;
  final List<Pick> forYou, tonight;

  /// What to watch tonight: new picks with saved titles mixed in. Empty from older servers.
  final List<Pick> watchTonight;
  final List<({TitleCard seed, List<Pick> items})> because;
  final bool needsRatings;
}
