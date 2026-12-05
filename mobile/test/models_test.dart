import 'package:flutter_test/flutter_test.dart';
import 'package:lumiere/models.dart';
import 'package:lumiere/update_check.dart';

void main() {
  test('statuses read the API values and hide TV-only ones for movies', () {
    expect(ListStatus.parse('plan_to_watch'), ListStatus.planToWatch);
    expect(ListStatus.parse('nope'), isNull);
    expect(ListStatus.forType(MediaType.movie), [ListStatus.completed, ListStatus.planToWatch, ListStatus.dropped]);
    expect(ListStatus.completed.label(MediaType.movie), 'Watched');
    expect(ListStatus.completed.label(MediaType.tv), 'Completed');
  });

  test('cards take the entry from either shape', () {
    final browse = TitleCard.fromJson({
      'mediaType': 'tv',
      'tmdbId': 95396,
      'name': 'Severance',
      'entry': {'status': 'watching', 'score': 9},
    });
    expect(browse.path, '/tv/95396');
    expect(browse.entry?.status, ListStatus.watching);
    expect(browse.entry?.score, 9);

    final row = ListRow.fromJson({
      'titleId': 3,
      'mediaType': 'tv',
      'tmdbId': 1,
      'name': 'X',
      'status': 'on_hold',
      'episodesWatched': 14,
      'progressSeason': 2,
      'progressEpisode': 5,
      'totalEpisodes': 20,
    });
    expect(row.card.entry?.status, ListStatus.onHold);
    expect(row.progressLabel, 'S2 · E5');

    final none = TitleCard.fromJson({'mediaType': 'movie', 'tmdbId': 1, 'name': 'Y', 'entry': null});
    expect(none.entry, isNull);
  });

  test('episodes before a season skip specials', () {
    final d = TitleDetail({
      'mediaType': 'tv',
      'seasons': [
        {'seasonNumber': 1, 'episodeCount': 9},
        {'seasonNumber': 2, 'episodeCount': 10},
        {'seasonNumber': 3, 'episodeCount': 8},
      ],
    });
    expect(d.episodesBefore(1), 0);
    expect(d.episodesBefore(3), 19);
  });

  test('version comparison for the update notice', () {
    expect(isNewerVersion('2.0.1', '2.0.0'), isTrue);
    expect(isNewerVersion('2.1.0', '2.0.9'), isTrue);
    expect(isNewerVersion('2.0.0', '2.0.0'), isFalse);
    expect(isNewerVersion('1.9.9', '2.0.0'), isFalse);
  });
}
