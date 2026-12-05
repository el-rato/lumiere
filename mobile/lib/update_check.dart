import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:package_info_plus/package_info_plus.dart';

import 'config.dart';
import 'router.dart';
import 'widgets/common.dart';

/// The app is installed from the website, not a store, so nothing updates it automatically.
/// Once per launch, compare with the newest GitHub Release (where /app downloads from) and offer it.
const _latestRelease = 'https://api.github.com/repos/el-rato/lumiere/releases/latest';

Future<void> checkForUpdate() async {
  // Test builds (Lumiere Dev) always carry an old version number.
  if (kDebugMode) return;
  try {
    final info = await PackageInfo.fromPlatform();
    final res = await http.get(Uri.parse(_latestRelease), headers: {'Accept': 'application/vnd.github+json'}).timeout(const Duration(seconds: 10));
    if (res.statusCode != 200) return;
    final tag = (jsonDecode(res.body) as Map)['tag_name'] as String? ?? '';
    final latest = tag.replaceFirst('android-v', '');
    if (!_newer(latest, info.version)) return;
    messengerKey.currentState?.showSnackBar(
      SnackBar(
        duration: const Duration(seconds: 10),
        content: Text('Lumiere $latest is out.'),
        action: SnackBarAction(label: 'Get it', onPressed: () => openExternal('${Config.siteUrl}/app')),
      ),
    );
  } catch (_) {
    // Offline or GitHub unavailable: try again next launch.
  }
}

bool _newer(String a, String b) {
  List<int> parts(String v) => v.split('.').map((x) => int.tryParse(x) ?? 0).toList();
  final x = parts(a), y = parts(b);
  for (var i = 0; i < 3; i++) {
    final xi = i < x.length ? x[i] : 0, yi = i < y.length ? y[i] : 0;
    if (xi != yi) return xi > yi;
  }
  return false;
}

/// Exposed for tests.
@visibleForTesting
bool isNewerVersion(String a, String b) => _newer(a, b);
