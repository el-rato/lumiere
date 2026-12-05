import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../api.dart';
import '../models.dart';
import '../session.dart';
import '../theme.dart';
import '../widgets/common.dart';
import '../widgets/list_rows.dart';
import '../widgets/poster.dart';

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

/// Home: your shows first, then what's popular as plain ranked lists. Same as the website's home page.
class HomeScreen extends StatelessWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Scaffold(
      appBar: AppBar(
        leading: const ProfileButton(),
        title: const Text('Lumiere'),
        actions: [
          IconButton(tooltip: 'Settings', icon: const Icon(Icons.settings_outlined), onPressed: () => context.push('/settings')),
        ],
      ),
      body: Loader<_HomeData>(
        load: () async => _HomeData(await api.get('/home')),
        reloadOn: [session.listChanges],
        builder: (context, data, reload) => RefreshIndicator(
          onRefresh: reload,
          child: ListView(
            padding: const EdgeInsets.only(top: 8),
            children: [
              if (!data.signedIn)
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
                  child: Card(
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text('Keep track of what you watch, rate it, and pick up where you left off.'),
                          const SizedBox(height: 12),
                          FilledButton(onPressed: () => context.push('/sign-in'), child: const Text('Sign in to start your list')),
                        ],
                      ),
                    ),
                  ),
                ),
              if (data.continueWatching != null)
                _Section(
                  title: 'Continue watching',
                  onMore: () => context.go('/my-list'),
                  child: data.continueWatching!.isEmpty
                      ? Text('Nothing in progress. Mark a show as Watching and it shows up here with a +1 button.',
                          style: TextStyle(color: p.muted))
                      : Column(
                          children: [
                            for (final r in data.continueWatching!)
                              Padding(padding: const EdgeInsets.only(bottom: 8), child: ContinueCard(row: r)),
                          ],
                        ),
                ),
              _Section(
                title: 'Trending this week',
                onMore: () => context.go('/rankings?list=popular'),
                child: _Ranked(cards: data.trending),
              ),
              _Section(
                title: 'Popular shows',
                onMore: () => context.go('/discover?type=tv'),
                child: _Ranked(cards: data.popularShows),
              ),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: SectionHeader(title: 'In theaters', onMore: () => context.go('/discover')),
              ),
              if (data.inTheaters.isEmpty)
                Padding(padding: const EdgeInsets.all(16), child: Text("Couldn't load this right now.", style: TextStyle(color: p.muted)))
              else
                PosterRow(cards: data.inTheaters),
              const TmdbAttribution(),
            ],
          ),
        ),
      ),
    );
  }
}

class _Section extends StatelessWidget {
  const _Section({required this.title, required this.child, this.onMore});
  final String title;
  final Widget child;
  final VoidCallback? onMore;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [SectionHeader(title: title, onMore: onMore), child],
      ),
    );
  }
}

class _Ranked extends StatelessWidget {
  const _Ranked({required this.cards});
  final List<TitleCard> cards;

  @override
  Widget build(BuildContext context) {
    if (cards.isEmpty) return Text("Couldn't load this right now.", style: TextStyle(color: context.palette.muted));
    return Column(children: [for (var i = 0; i < cards.length; i++) RankedLine(rank: i + 1, card: cards[i])]);
  }
}
