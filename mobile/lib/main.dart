import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'config.dart';
import 'nudges.dart';
import 'router.dart';
import 'session.dart';
import 'theme.dart';
import 'update_check.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Supabase.initialize(
    url: Config.supabaseUrl,
    publishableKey: Config.supabaseKey,
    authOptions: const FlutterAuthClientOptions(authFlowType: AuthFlowType.pkce),
  );
  session.start();
  SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge);
  // The bundled fonts' licences, for the app's licences page.
  LicenseRegistry.addLicense(() async* {
    for (final font in ['PlusJakartaSans', 'PlayfairDisplay']) {
      yield LicenseEntryWithLineBreaks([font], await rootBundle.loadString('assets/fonts/OFL-$font.txt'));
    }
  });
  runApp(const LumiereApp());
  // After runApp, and never fatal: reminders must not keep the app from opening.
  unawaited(startNudges().catchError((Object _) {}));
  Future.delayed(const Duration(seconds: 4), checkForUpdate);
}

class LumiereApp extends StatelessWidget {
  const LumiereApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp.router(
      title: 'Lumiere',
      debugShowCheckedModeBanner: false,
      theme: buildTheme(Brightness.light),
      darkTheme: buildTheme(Brightness.dark),
      themeMode: ThemeMode.system,
      routerConfig: router,
      scaffoldMessengerKey: messengerKey,
    );
  }
}
