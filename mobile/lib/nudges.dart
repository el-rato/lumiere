import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter/widgets.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import 'package:workmanager/workmanager.dart';

import 'api.dart';
import 'config.dart';
import 'router.dart';

/// Evening nudges about the user's list ("Popcorn's not going to pop itself 🍿").
///
/// Everything happens on the phone, no push service: WorkManager wakes the app about once an hour,
/// and between 7 and 9 pm it asks /api/v1/nudge what to say and shows it. At most 3 a week and
/// never two days in a row. The server picks the title and the words (src/lib/nudges), so the
/// copy can change without an app update. The background check uses a narrow nudge token rather
/// than the Supabase session: refreshing the session there would race the app's own refresh.

const _task = 'lumiere-nudge';
const _kToken = 'nudge.token';
const _kOn = 'nudge.on';
const _kShown = 'nudge.shown'; // days a nudge was shown, yyyy-mm-dd
const _kKeys = 'nudge.keys'; // recent nudge keys, newest first, so the same one doesn't come back
const _kAsked = 'nudge.asked';

final _plugin = FlutterLocalNotificationsPlugin();
const _settings = InitializationSettings(android: AndroidInitializationSettings('@drawable/ic_notification'));

/// At app start: opens the title when a nudge is tapped, and keeps the evening check scheduled.
Future<void> startNudges() async {
  await _plugin.initialize(settings: _settings, onDidReceiveNotificationResponse: (r) => _open(r.payload));
  final launch = await _plugin.getNotificationAppLaunchDetails();
  if (launch?.didNotificationLaunchApp ?? false) {
    WidgetsBinding.instance.addPostFrameCallback((_) => _open(launch?.notificationResponse?.payload));
  }
  await Workmanager().initialize(nudgeDispatcher);
  if (await nudgesOn()) await _schedule();
}

void _open(String? path) {
  if (path != null) openSitePath(path);
}

/// After sign-in (and each start while signed in): fresh nudge token; asks for permission once.
Future<void> nudgesSignedIn() async {
  final prefs = await SharedPreferences.getInstance();
  final token = (await Api.instance.get('/nudge/token'))['token'];
  if (token is String) await prefs.setString(_kToken, token);
  if (prefs.getBool(_kAsked) ?? false) return;
  await prefs.setBool(_kAsked, true);
  await _android()?.requestNotificationsPermission();
}

Future<void> nudgesSignedOut() async => (await SharedPreferences.getInstance()).remove(_kToken);

Future<bool> nudgesOn() async => (await SharedPreferences.getInstance()).getBool(_kOn) ?? true;

Future<void> setNudgesOn(bool on) async {
  await (await SharedPreferences.getInstance()).setBool(_kOn, on);
  if (!on) return Workmanager().cancelByUniqueName(_task);
  await _android()?.requestNotificationsPermission();
  await _schedule();
}

AndroidFlutterLocalNotificationsPlugin? _android() =>
    _plugin.resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>();

Future<void> _schedule() => Workmanager().registerPeriodicTask(
      _task,
      _task,
      frequency: const Duration(hours: 1),
      constraints: Constraints(networkType: NetworkType.connected),
      existingWorkPolicy: ExistingPeriodicWorkPolicy.keep,
    );

/// Runs in the background, in its own isolate.
@pragma('vm:entry-point')
void nudgeDispatcher() {
  Workmanager().executeTask((_, _) async {
    try {
      await _maybeNudge(DateTime.now());
    } catch (_) {
      // No connection, server down…: try again next hour.
    }
    return true;
  });
}

Future<void> _maybeNudge(DateTime now) async {
  final prefs = await SharedPreferences.getInstance();
  final token = prefs.getString(_kToken);
  final shown = prefs.getStringList(_kShown) ?? [];
  if (token == null || !(prefs.getBool(_kOn) ?? true) || now.hour < 19 || now.hour >= 21) return;
  if (!_mayShow(shown, now)) return;
  final keys = prefs.getStringList(_kKeys) ?? [];
  final res = await http
      .get(Uri.parse('${Config.apiBase}/nudge').replace(queryParameters: {'skip': keys.join(',')}),
          headers: {'X-Nudge-Token': token})
      .timeout(const Duration(seconds: 20));
  if (res.statusCode == 401) await prefs.remove(_kToken);
  if (res.statusCode != 200) return;
  final nudge = (jsonDecode(utf8.decode(res.bodyBytes)) as Map)['nudge'];
  if (nudge is! Map) return;
  await _show(nudge);
  await prefs.setStringList(_kShown, [...shown.where((d) => _daysAgo(d, now) < 7), _day(now)]);
  await prefs.setStringList(_kKeys, [nudge['key'] as String, ...keys].take(30).toList());
}

/// Fewer than 3 in the last 7 days, and none today or yesterday.
bool _mayShow(List<String> shown, DateTime now) =>
    shown.where((d) => _daysAgo(d, now) < 7).length < 3 && shown.every((d) => _daysAgo(d, now) >= 2);

String _day(DateTime d) => d.toIso8601String().substring(0, 10);

int _daysAgo(String day, DateTime now) => DateTime.parse(_day(now)).difference(DateTime.parse(day)).inDays;

Future<void> _show(Map<dynamic, dynamic> nudge) async {
  final title = nudge['title'] as String;
  final body = nudge['body'] as String;
  final picture = await _picture(nudge['image']);
  await _plugin.initialize(settings: _settings);
  await _plugin.show(
    id: 1,
    title: title,
    body: body,
    payload: nudge['path'] as String,
    notificationDetails: NotificationDetails(
      android: AndroidNotificationDetails(
        'nudges',
        'Evening reminders',
        channelDescription: 'A few nudges a week about what’s on your list.',
        styleInformation: picture == null
            ? BigTextStyleInformation(body)
            : BigPictureStyleInformation(ByteArrayAndroidBitmap(picture), contentTitle: title, summaryText: body),
      ),
    ),
  );
}

/// The title's backdrop for the expanded notification; none if it doesn't load quickly.
Future<Uint8List?> _picture(Object? url) async {
  if (url is! String) return null;
  try {
    final res = await http.get(Uri.parse(url)).timeout(const Duration(seconds: 10));
    return res.statusCode == 200 ? res.bodyBytes : null;
  } catch (_) {
    return null;
  }
}
