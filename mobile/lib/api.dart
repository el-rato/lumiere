import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:http/http.dart' as http;
import 'package:supabase_flutter/supabase_flutter.dart';

import 'config.dart';
import 'models.dart';

/// A request the server turned down, with a message that's fine to show as is.
class ApiException implements Exception {
  ApiException(this.message, {this.status = 0, this.reason});
  final String message;
  final int status;
  final String? reason;

  bool get needsSignIn => status == 401 || reason == 'signin';

  @override
  String toString() => message;
}

/// Talks to the website's app API (src/app/api/v1) with the signed-in user's Supabase access token.
class Api {
  Api._();
  static final instance = Api._();

  final _client = http.Client();
  GoTrueClient get _auth => Supabase.instance.client.auth;

  Future<Map<String, String>> _headers({bool json = false}) async {
    var session = _auth.currentSession;
    // Refresh a token that's about to run out, so the server doesn't turn it down mid-request.
    if (session != null && session.isExpired) {
      try {
        session = (await _auth.refreshSession()).session;
      } on AuthRetryableFetchException {
        // No connection: fail as a connection error. Sending the expired token would get a 401,
        // and a 401 signs the user out.
        rethrow;
      } catch (_) {}
    }
    return {
      'Accept': 'application/json',
      if (json) 'Content-Type': 'application/json',
      if (session != null) 'Authorization': 'Bearer ${session.accessToken}',
    };
  }

  Uri _uri(String path, [Map<String, Object?>? query]) {
    final q = <String, String>{};
    query?.forEach((k, v) {
      if (v != null && '$v'.isNotEmpty) q[k] = '$v';
    });
    return Uri.parse('${Config.apiBase}$path').replace(queryParameters: q.isEmpty ? null : q);
  }

  Future<Json> _send(Future<http.Response> Function(Map<String, String> headers) send, {bool json = false}) async {
    http.Response res;
    try {
      res = await send(await _headers(json: json)).timeout(const Duration(seconds: 30));
    } on TimeoutException {
      throw ApiException("That's taking too long. Check your connection and try again.");
    } catch (_) {
      throw ApiException("Can't reach Lumiere. Check your connection and try again.");
    }
    Object? data;
    try {
      data = res.body.isEmpty ? null : jsonDecode(utf8.decode(res.bodyBytes));
    } catch (_) {
      data = null;
    }
    final map = data is Map ? Json.from(data) : <String, dynamic>{};
    if (res.statusCode >= 200 && res.statusCode < 300) return map;
    throw ApiException(
      (map['message'] as String?) ??
          (res.statusCode == 401 ? 'Sign in to do that.' : 'Something went wrong. Try again in a moment.'),
      status: res.statusCode,
      reason: map['reason'] as String?,
    );
  }

  Future<Json> get(String path, [Map<String, Object?>? query]) =>
      _send((h) => _client.get(_uri(path, query), headers: h));

  Future<Json> post(String path, [Json body = const {}]) =>
      _send((h) => _client.post(_uri(path), headers: h, body: jsonEncode(body)), json: true);

  Future<Json> patch(String path, Json body) =>
      _send((h) => _client.patch(_uri(path), headers: h, body: jsonEncode(body)), json: true);

  Future<Json> delete(String path, [Map<String, Object?>? query]) =>
      _send((h) => _client.delete(_uri(path, query), headers: h));

  Future<Json> upload(String path, {required Map<String, String> fields, required Uint8List bytes, required String filename}) =>
      _send((h) async {
        final req = http.MultipartRequest('POST', _uri(path))
          ..headers.addAll(h)
          ..fields.addAll(fields)
          ..files.add(http.MultipartFile.fromBytes('file', bytes, filename: filename));
        return http.Response.fromStream(await _client.send(req));
      });

  // --- List changes (src/app/api/v1/list/[action]) --------------------------------

  Future<void> setStatus(int titleId, ListStatus status) => post('/list/status', {'titleId': titleId, 'status': status.api});
  Future<void> quickStatus(MediaType type, int tmdbId, String status) =>
      post('/list/quick-status', {'mediaType': type.name, 'tmdbId': tmdbId, 'status': status});
  Future<void> setScore(int titleId, int? score) => post('/list/score', {'titleId': titleId, 'score': score});
  Future<void> addEpisode(int titleId) => post('/list/add-episode', {'titleId': titleId});
  Future<void> setEpisodesWatched(int titleId, int watched) =>
      post('/list/episodes-watched', {'titleId': titleId, 'watched': watched});
  Future<void> setEpisodeWatched(int titleId, int season, int episode, bool watched) => post(
      '/list/episode-watched', {'titleId': titleId, 'season': season, 'episode': episode, 'watched': watched});
  Future<void> markSeasonWatched(int titleId, int season) => post('/list/season-watched', {'titleId': titleId, 'season': season});
  Future<void> removeFromList(int titleId) => post('/list/remove', {'titleId': titleId});
  Future<void> setNotes(int titleId, String notes) => post('/list/notes', {'titleId': titleId, 'notes': notes});
  Future<void> setFavorite(int titleId, bool favorite) => post('/list/favorite', {'titleId': titleId, 'favorite': favorite});

  // --- Reviews and picks ---------------------------------------------------------------

  Future<void> saveReview(int titleId, String body) => post('/reviews/save', {'titleId': titleId, 'body': body});
  Future<void> deleteReview(int reviewId) => post('/reviews/delete', {'reviewId': reviewId});
  Future<void> voteHelpful(int reviewId, bool helpful) => post('/reviews/helpful', {'reviewId': reviewId, 'helpful': helpful});
  Future<Picks> picks() async => Picks(await get('/recs'));
  Future<void> recFeedback(int titleId, String action) => post('/recs/feedback', {'titleId': titleId, 'action': action});

  Future<void> toggleWatchlist(int watchlistId, int titleId) => post('/watchlists/$watchlistId/items', {'titleId': titleId});
  Future<void> createWatchlist(String name, {int? titleId}) => post('/watchlists', {'name': name, 'titleId': titleId});
  Future<void> deleteWatchlist(int id) => delete('/watchlists/$id');
}

final api = Api.instance;
