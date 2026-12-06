import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import 'screens/discover.dart';
import 'screens/home.dart';
import 'screens/my_list.dart';
import 'screens/profile.dart';
import 'screens/rankings.dart';
import 'screens/rate.dart';
import 'screens/search.dart';
import 'screens/settings.dart';
import 'screens/shell.dart';
import 'screens/sign_in.dart';
import 'screens/title.dart';
import 'screens/watchlist.dart';
import 'screens/welcome.dart';
import 'models.dart';

/// Five destinations (Home, Discover, Search, Rankings, My List) in a bottom bar, like the
/// website on a phone; everything else is one level below. Paths match the website's.
final rootNavigatorKey = GlobalKey<NavigatorState>();
final messengerKey = GlobalKey<ScaffoldMessengerState>();

void showMessage(String text) {
  messengerKey.currentState
    ?..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(text)));
}

final router = GoRouter(
  navigatorKey: rootNavigatorKey,
  initialLocation: '/',
  routes: [
    StatefulShellRoute.indexedStack(
      builder: (context, state, shell) => AppShell(shell: shell),
      branches: [
        StatefulShellBranch(routes: [GoRoute(path: '/', builder: (_, _) => const HomeScreen())]),
        StatefulShellBranch(routes: [GoRoute(path: '/discover', builder: (_, _) => const DiscoverScreen())]),
        StatefulShellBranch(routes: [GoRoute(path: '/search', builder: (_, _) => const SearchScreen())]),
        StatefulShellBranch(routes: [GoRoute(path: '/rankings', builder: (_, _) => const RankingsScreen())]),
        StatefulShellBranch(routes: [
          GoRoute(
            path: '/my-list',
            builder: (_, _) => const MyListScreen(),
            routes: [
              GoRoute(
                path: 'watchlists/:id',
                builder: (_, s) => WatchlistScreen(id: int.tryParse(s.pathParameters['id']!) ?? 0),
              ),
            ],
          ),
        ]),
      ],
    ),
    GoRoute(
      path: '/movie/:id',
      parentNavigatorKey: rootNavigatorKey,
      builder: (_, s) => TitleScreen(mediaType: MediaType.movie, tmdbId: int.tryParse(s.pathParameters['id']!) ?? 0),
    ),
    GoRoute(
      path: '/tv/:id',
      parentNavigatorKey: rootNavigatorKey,
      builder: (_, s) => TitleScreen(mediaType: MediaType.tv, tmdbId: int.tryParse(s.pathParameters['id']!) ?? 0),
    ),
    GoRoute(
      path: '/u/:username',
      parentNavigatorKey: rootNavigatorKey,
      builder: (_, s) => ProfileScreen(username: s.pathParameters['username']!),
    ),
    GoRoute(path: '/me', parentNavigatorKey: rootNavigatorKey, builder: (_, _) => const MyProfileScreen()),
    GoRoute(path: '/settings', parentNavigatorKey: rootNavigatorKey, builder: (_, _) => const SettingsScreen()),
    GoRoute(
      path: '/sign-in',
      parentNavigatorKey: rootNavigatorKey,
      builder: (_, s) => SignInScreen(reason: s.extra is String ? s.extra as String : null),
    ),
    GoRoute(path: '/welcome', parentNavigatorKey: rootNavigatorKey, builder: (_, _) => const WelcomeScreen()),
    GoRoute(path: '/rate', parentNavigatorKey: rootNavigatorKey, builder: (_, _) => const RateScreen()),
  ],
  errorBuilder: (context, state) => Scaffold(
    appBar: AppBar(),
    body: const Center(child: Padding(padding: EdgeInsets.all(24), child: Text("That page doesn't exist."))),
  ),
);

/// Opens the app screen for a website address (e.g. a shared link to /movie/550).
void openSitePath(String path) {
  if (path == '/welcome/rate') {
    router.push('/rate');
  } else if (RegExp(r'^/(movie|tv)/\d+$|^/u/[A-Za-z0-9_]{3,20}$|^/(settings|me)$').hasMatch(path)) {
    router.push(path);
  } else if (RegExp(r'^/(discover|search|rankings|my-list)$').hasMatch(path)) {
    router.go(path);
  } else {
    router.go('/');
  }
}
