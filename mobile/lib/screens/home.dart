import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';

import '../api.dart';
import '../models.dart';
import '../session.dart';
import '../theme.dart';
import '../widgets/cinematic.dart';
import '../widgets/common.dart';
import '../widgets/motion.dart';
import '../widgets/picks.dart';

class _HomeData {
  _HomeData(Json j)
      : signedIn = j['signedIn'] == true,
        continueWatching = (j['continueWatching'] as List?)?.whereType<Map>().map((r) => ListRow.fromJson(Json.from(r))).toList(),
        trending = TitleCard.list(j['trending']),
        popularShows = TitleCard.list(j['popularShows']),
        inTheaters = TitleCard.list(j['inTheaters']);

  final bool signedIn;
  final List<ListRow>? continueWatching;
  final List<TitleCard> trending, popularShows, inTheaters;
}

/// Home: a rotating banner of what's trending, then your shows in progress, then rows of posters.
/// Same data as the website's home page, laid out for a phone.
class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  final _scroll = ScrollController();

  /// 0 while the top bar floats over the banner, 1 once the page has scrolled under it.
  final _solid = ValueNotifier<double>(0);

  @override
  void initState() {
    super.initState();
    _scroll.addListener(() {
      final t = ((_scroll.offset - 220) / 120).clamp(0.0, 1.0);
      if ((t - _solid.value).abs() > 0.02 || t == 0 || t == 1) _solid.value = t;
    });
  }

  @override
  void dispose() {
    _scroll.dispose();
    _solid.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final top = MediaQuery.paddingOf(context).top;
    final heroHeight = (MediaQuery.sizeOf(context).height * 0.6).clamp(420.0, 580.0);
    return Scaffold(
      body: Stack(
        children: [
          Loader<_HomeData>(
            load: () async => _HomeData(await api.get('/home')),
            reloadOn: [session.listChanges],
            placeholder: HomeSkeleton(heroHeight: heroHeight + top),
            builder: (context, data, reload) {
              final heroes = data.trending.where((c) => c.backdropPath != null).take(6).toList();
              return RefreshIndicator(
                onRefresh: reload,
                edgeOffset: top + kToolbarHeight,
                child: ListView(
                  controller: _scroll,
                  padding: EdgeInsets.only(top: heroes.isEmpty ? top + kToolbarHeight : 0, bottom: 8 + MediaQuery.paddingOf(context).bottom),
                  children: [
                    if (heroes.isNotEmpty) HeroCarousel(cards: heroes, height: heroHeight + top),
                    if (!data.signedIn) const _SignInCard(),
                    if (data.continueWatching != null)
                      ContinueRail(rows: data.continueWatching!, onMore: () => context.go('/my-list')),
                    if (data.signedIn) const PicksSection(),
                    PosterRail(
                      title: 'Top 10 this week',
                      cards: data.trending,
                      ranked: true,
                      onMore: () => context.go('/rankings?list=popular'),
                    ),
                    PosterRail(title: 'Popular shows', cards: data.popularShows, onMore: () => context.go('/discover?type=tv')),
                    PosterRail(title: 'In theaters', cards: data.inTheaters, onMore: () => context.go('/discover')),
                    const TmdbAttribution(),
                  ],
                ),
              );
            },
          ),
          // The top bar floats over the banner and turns to glass as the page scrolls under it.
          ValueListenableBuilder<double>(
            valueListenable: _solid,
            builder: (context, t, _) {
              final light = Theme.of(context).brightness == Brightness.light && t > 0.5;
              return AnnotatedRegion<SystemUiOverlayStyle>(
                value: light ? SystemUiOverlayStyle.dark : SystemUiOverlayStyle.light,
                child: Stack(children: [
                  // Glass fades in behind the bar as the page scrolls under it.
                  Positioned.fill(child: Opacity(opacity: t, child: const Glass(child: SizedBox.expand()))),
                  Container(
                  height: top + kToolbarHeight,
                  padding: EdgeInsets.only(top: top),
                  decoration: BoxDecoration(border: Border(bottom: BorderSide(color: p.line.withValues(alpha: t)))),
                  child: IconTheme(
                    data: IconThemeData(color: Color.lerp(Colors.white, p.text, t)),
                    child: Row(
                      children: [
                        const SizedBox(width: 4),
                        const ProfileButton(),
                        const SizedBox(width: 4),
                        Expanded(
                          child: Text(
                            'Lumiere',
                            style: Theme.of(context).textTheme.titleLarge?.copyWith(
                              fontWeight: FontWeight.w900,
                              letterSpacing: -0.5,
                              color: Color.lerp(Colors.white, p.text, t),
                              shadows: t < 0.5 ? const [Shadow(blurRadius: 12, color: Colors.black54)] : null,
                            ),
                          ),
                        ),
                        IconButton(tooltip: 'Search', icon: const Icon(Icons.search), onPressed: () => context.go('/search')),
                        IconButton(tooltip: 'Settings', icon: const Icon(Icons.settings_outlined), onPressed: () => context.push('/settings')),
                        const SizedBox(width: 4),
                      ],
                    ),
                  ),
                ),
                ]),
              );
            },
          ),
        ],
      ),
    );
  }
}

class _SignInCard extends StatelessWidget {
  const _SignInCard();

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 20, 16, 0),
      child: Container(
        padding: const EdgeInsets.all(18),
        decoration: BoxDecoration(
          color: p.surface,
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: p.line),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Your watchlist, everywhere', style: Theme.of(context).textTheme.titleMedium),
            const SizedBox(height: 4),
            Text('Keep track of what you watch, rate it, and pick up where you left off.', style: TextStyle(color: p.muted)),
            const SizedBox(height: 14),
            FilledButton(onPressed: () => context.push('/sign-in'), child: const Text('Sign in to start your list')),
          ],
        ),
      ),
    );
  }
}
