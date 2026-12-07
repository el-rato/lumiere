import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../api.dart';
import '../models.dart';
import '../config.dart';
import '../session.dart';
import '../theme.dart';
import '../widgets/actions.dart';
import '../widgets/cinematic.dart';
import '../widgets/motion.dart';
import '../widgets/common.dart';
import '../widgets/poster.dart';
import '../widgets/score_chips.dart';
import '../widgets/status.dart';
import 'title_community.dart';

/// A movie or show: poster, facts, scores, description, and the main actions (status, score, +1,
/// watchlists) in a bar at the bottom, always one tap away. Below: Seasons · Where to watch · Cast · More like this.
class TitleScreen extends StatelessWidget {
  const TitleScreen({super.key, required this.mediaType, required this.tmdbId});
  final MediaType mediaType;
  final int tmdbId;

  @override
  Widget build(BuildContext context) {
    return Loader<TitleDetail>(
      load: () async => TitleDetail(await api.get('/titles/${mediaType.name}/$tmdbId')),
      reloadOn: [session.listChanges],
      fullPage: true,
      placeholder: const TitleSkeleton(),
      builder: (context, detail, reload) => _TitleView(detail: detail, reload: reload),
    );
  }
}

class _TitleView extends StatefulWidget {
  const _TitleView({required this.detail, required this.reload});
  final TitleDetail detail;
  final Future<void> Function() reload;

  @override
  State<_TitleView> createState() => _TitleViewState();
}

class _TitleViewState extends State<_TitleView> {
  late String _tab = widget.detail.mediaType == MediaType.tv && widget.detail.seasons.isNotEmpty ? 'seasons' : 'watch';

  @override
  Widget build(BuildContext context) {
    final d = widget.detail;
    final p = context.palette;
    final tabs = [
      if (d.mediaType == MediaType.tv && d.seasons.isNotEmpty) const Option('seasons', 'Seasons'),
      const Option('watch', 'Where to watch'),
      const Option('cast', 'Cast'),
      Option('reviews', d.reviews.isEmpty ? 'Reviews' : 'Reviews · ${d.reviews.length}'),
      const Option('similar', 'More like this'),
    ];

    return Scaffold(
      // The page scrolls on under the glass action bar.
      extendBody: true,
      bottomNavigationBar: _ActionBar(detail: d),
      body: RefreshIndicator(
        onRefresh: widget.reload,
        child: CustomScrollView(
          slivers: [
            SliverAppBar(
              pinned: true,
              stretch: true,
              expandedHeight: 440,
              backgroundColor: Colors.transparent,
              foregroundColor: Colors.white,
              systemOverlayStyle: SystemUiOverlayStyle.light,
              actions: [
                IconButton(
                  tooltip: 'Open on the website',
                  icon: const Icon(Icons.open_in_new),
                  onPressed: () => openExternal('${Config.siteUrl}/${d.mediaType.name}/${d.tmdbId}'),
                ),
              ],
              flexibleSpace: LayoutBuilder(
                builder: (context, box) {
                  final top = MediaQuery.paddingOf(context).top;
                  final min = top + kToolbarHeight;
                  // 1 when fully open, 0 once collapsed to a top bar.
                  final open = ((box.maxHeight - min) / (440 - kToolbarHeight)).clamp(0.0, 1.0);
                  return Stack(
                    fit: StackFit.expand,
                    children: [
                      FlexibleSpaceBar(
                        collapseMode: CollapseMode.parallax,
                        stretchModes: const [StretchMode.zoomBackground],
                        background: Backdrop(path: d.backdropPath, fallbackPoster: d.posterPath, alignment: const Alignment(0, -0.5)),
                      ),
                      // Collapsed: a glass bar with the name.
                      IgnorePointer(
                        child: Opacity(
                          opacity: (1 - open * 3).clamp(0.0, 1.0),
                          child: Glass(
                            child: Container(
                              padding: EdgeInsets.fromLTRB(56, top, 56, 0),
                              alignment: Alignment.centerLeft,
                              child: Text(d.name,
                                  maxLines: 1, overflow: TextOverflow.ellipsis, style: Theme.of(context).textTheme.titleLarge),
                            ),
                          ),
                        ),
                      ),
                      // Open: poster and name sitting on the artwork.
                      Positioned(
                        left: 16,
                        right: 16,
                        bottom: 8,
                        child: Opacity(
                          opacity: ((open - 0.35) / 0.65).clamp(0.0, 1.0),
                          child: Row(
                            crossAxisAlignment: CrossAxisAlignment.end,
                            children: [
                              SizedBox(width: 116, child: PosterImage(path: d.posterPath, size: 'w500', label: '${d.name} poster')),
                              const SizedBox(width: 16),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(d.mediaType == MediaType.movie ? 'MOVIE' : 'TV SERIES',
                                        style: TextStyle(
                                            color: p.text.withValues(alpha: 0.8), fontSize: 12, fontWeight: FontWeight.w800, letterSpacing: 1.6)),
                                    const SizedBox(height: 4),
                                    Text(
                                      d.name,
                                      maxLines: 3,
                                      overflow: TextOverflow.ellipsis,
                                      style: Theme.of(context).textTheme.headlineMedium?.copyWith(
                                        fontWeight: FontWeight.w900,
                                        height: 1.1,
                                        shadows: const [Shadow(blurRadius: 12, color: Colors.black45)],
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                  );
                },
              ),
            ),
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(d.facts, style: TextStyle(color: p.muted, fontWeight: FontWeight.w600)),
                    if (d.score != null || d.rank != null || (d.breakdown?.total ?? 0) > 0) ...[
                      const SizedBox(height: 10),
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: [
                          if (d.score != null) _Pill(icon: Icons.star_rounded, text: 'Lumiere ${d.score!.toStringAsFixed(1)}'),
                          if (d.rank != null)
                            _Pill(icon: Icons.emoji_events_outlined, text: '#${d.rank} in Top ${d.mediaType == MediaType.movie ? 'Movies' : 'TV'}'),
                          if ((d.breakdown?.total ?? 0) > 0)
                            _Pill(icon: Icons.people_outline, text: '${d.breakdown!.total} on Lumiere lists'),
                        ],
                      ),
                    ],
                    const SizedBox(height: 16),
                    ScoreChips(detail: d),
                    const SizedBox(height: 16),
                    if (d.tagline != null)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 8),
                        child: Text(d.tagline!, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
                      ),
                    Text(d.overview, style: const TextStyle(height: 1.5, fontSize: 15)),
                    if (d.overviewLanguage != null)
                      Padding(
                        padding: const EdgeInsets.only(top: 6),
                        child: Text("Shown in ${d.overviewLanguage}: there's no English description on TMDB yet.",
                            style: TextStyle(color: p.muted, fontSize: 12)),
                      ),
                    if (d.trailerKey != null)
                      Padding(
                        padding: const EdgeInsets.only(top: 12),
                        child: OutlinedButton.icon(
                          onPressed: () => openExternal('https://www.youtube.com/watch?v=${d.trailerKey}'),
                          icon: const Icon(Icons.play_circle_outline),
                          label: const Text('Watch the trailer'),
                        ),
                      ),
                    if (session.signedIn) ...[
                      const SizedBox(height: 14),
                      EntryExtras(detail: d),
                    ],
                    const SizedBox(height: 16),
                  ],
                ),
              ),
            ),
            SliverPersistentHeader(
              pinned: true,
              delegate: _TabsHeader(
                line: p.line,
                child: SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  padding: const EdgeInsets.symmetric(horizontal: 12),
                  child: Row(
                    children: [
                      for (final t in tabs)
                        Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 4),
                          child: ChoiceChip(label: Text(t.label), selected: _tab == t.value, onSelected: (_) => setState(() => _tab = t.value)),
                        ),
                    ],
                  ),
                ),
              ),
            ),
            const SliverToBoxAdapter(child: SizedBox(height: 12)),
            ...switch (_tab) {
              'seasons' => [SliverToBoxAdapter(child: _Seasons(detail: d))],
              'watch' => [SliverToBoxAdapter(child: _WhereToWatch(detail: d))],
              'cast' => [_Cast(detail: d)],
              'reviews' => [SliverToBoxAdapter(child: ReviewsTab(detail: d))],
              _ => d.similar.isEmpty
                  ? [SliverToBoxAdapter(child: _Note(d.extrasLoaded ? 'No suggestions yet.' : _unavailable))]
                  : [PosterGrid(cards: d.similar)],
            },
            const SliverToBoxAdapter(child: TmdbAttribution()),
            SliverToBoxAdapter(child: SizedBox(height: MediaQuery.paddingOf(context).bottom)),
          ],
        ),
      ),
    );
  }
}

class _Pill extends StatelessWidget {
  const _Pill({required this.icon, required this.text});
  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(color: p.surface2, borderRadius: BorderRadius.circular(99)),
      child: Row(mainAxisSize: MainAxisSize.min, children: [
        Icon(icon, size: 16, color: p.text),
        const SizedBox(width: 4),
        Text(text, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13)),
      ]),
    );
  }
}

const _unavailable = "Couldn't load this right now. Try again in a moment.";

class _Note extends StatelessWidget {
  const _Note(this.text);
  final String text;

  @override
  Widget build(BuildContext context) =>
      Padding(padding: const EdgeInsets.all(16), child: Text(text, style: TextStyle(color: context.palette.muted)));
}

class _TabsHeader extends SliverPersistentHeaderDelegate {
  _TabsHeader({required this.child, required this.line});
  final Widget child;
  final Color line;

  @override
  double get minExtent => 56;
  @override
  double get maxExtent => 56;

  @override
  Widget build(BuildContext context, double shrinkOffset, bool overlapsContent) => Glass(
        border: Border(bottom: BorderSide(color: line)),
        child: Align(alignment: Alignment.centerLeft, child: child),
      );

  @override
  bool shouldRebuild(covariant _TabsHeader old) => old.child != child || old.line != line;
}

// --- Action bar --------------------------------------------------------------------

class _ActionBar extends StatelessWidget {
  const _ActionBar({required this.detail});
  final TitleDetail detail;

  @override
  Widget build(BuildContext context) {
    final d = detail;
    final p = context.palette;
    final entry = d.entry;
    final type = d.mediaType;
    final tv = type == MediaType.tv;
    final watched = entry?.episodesWatched ?? 0;
    final caughtUp = d.totalEpisodes > 0 && watched >= d.totalEpisodes;

    return Glass(
      border: Border(top: BorderSide(color: p.line)),
      child: SafeArea(
        top: false,
        child: Container(
          padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
          child: Row(
            children: [
              Expanded(
                flex: 3,
                child: _BarButton(
                  highlight: entry == null,
                  onPressed: () async {
                    final choice = await pickStatus(context, mediaType: type, current: entry?.status, title: d.name);
                    if (choice == null) return;
                    final s = choice.status;
                    await listAction(
                      todo: s == null ? 'remove ${d.name} from your list' : 'add ${d.name} to ${s.label(type)}',
                      done: s == null ? 'Removed ${d.name} from your list' : 'Added ${d.name} to ${s.label(type)}',
                      announce: true,
                      run: () => s == null ? api.removeFromList(d.id) : api.setStatus(d.id, s),
                    );
                  },
                  child: entry == null
                      ? const Row(mainAxisSize: MainAxisSize.min, children: [Icon(Icons.add, size: 20), SizedBox(width: 4), Text('Add to list')])
                      : Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(entry.status.icon, size: 18, color: entry.status.color(context)),
                            const SizedBox(width: 4),
                            Flexible(child: Text(entry.status.label(type), overflow: TextOverflow.ellipsis)),
                          ],
                        ),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                flex: 2,
                child: _BarButton(
                  onPressed: () async {
                    final score = await pickScore(context, current: entry?.score);
                    if (score == null) return;
                    await listAction(
                      todo: 'score ${d.name}',
                      done: score == 0 ? 'Removed your score' : 'Scored ${d.name} $score/10',
                      announce: true,
                      run: () => api.setScore(d.id, score == 0 ? null : score),
                    );
                  },
                  child: Text(entry?.score == null ? '☆ Rate' : '★ ${entry!.score}'),
                ),
              ),
              if (tv) ...[
                const SizedBox(width: 8),
                Expanded(
                  flex: 2,
                  child: _BarButton(
                    tooltip: 'Plus one episode',
                    onPressed: caughtUp
                        ? null
                        : () => listAction(
                              todo: 'mark the next episode of ${d.name} watched',
                              done: 'Marked episode ${watched + 1} of ${d.name} watched',
                              announce: true,
                              run: () => api.addEpisode(d.id),
                            ),
                    onLongPress: () => _editEpisodes(context, d),
                    child: Text(d.totalEpisodes > 0 ? '$watched/${d.totalEpisodes} +1' : '+1'),
                  ),
                ),
              ],
              const SizedBox(width: 8),
              IconButton.outlined(
                tooltip: 'Add to watchlist',
                style: IconButton.styleFrom(minimumSize: const Size(48, 48), side: BorderSide(color: p.line)),
                icon: Icon(d.watchlists.any((w) => w.containsTitle) ? Icons.bookmark_added : Icons.bookmark_add_outlined),
                onPressed: () => session.requireSignIn(
                  todo: 'add ${d.name} to a watchlist',
                  done: 'Signed in. Pick a watchlist for ${d.name}.',
                  action: () => _watchlistSheet(context, d),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _BarButton extends StatelessWidget {
  const _BarButton({required this.onPressed, required this.child, this.highlight = false, this.onLongPress, this.tooltip});
  final VoidCallback? onPressed;
  final VoidCallback? onLongPress;
  final Widget child;
  final bool highlight;
  final String? tooltip;

  @override
  Widget build(BuildContext context) {
    final style = const TextStyle(fontWeight: FontWeight.w700, fontSize: 14);
    final button = highlight
        ? FilledButton(onPressed: onPressed, onLongPress: onLongPress, style: FilledButton.styleFrom(padding: const EdgeInsets.symmetric(horizontal: 8)), child: DefaultTextStyle.merge(style: style, child: child))
        : OutlinedButton(onPressed: onPressed, onLongPress: onLongPress, style: OutlinedButton.styleFrom(padding: const EdgeInsets.symmetric(horizontal: 8)), child: DefaultTextStyle.merge(style: style, child: child));
    return tooltip == null ? button : Tooltip(message: tooltip!, child: button);
  }
}

/// Long-press on +1: type how many episodes you've watched.
Future<void> _editEpisodes(BuildContext context, TitleDetail d) async {
  final value = await askText(
    context,
    title: 'Episodes watched',
    label: d.totalEpisodes > 0 ? 'Out of ${d.totalEpisodes}' : 'Episodes',
    action: 'Save',
    initial: '${d.entry?.episodesWatched ?? 0}',
  );
  final n = int.tryParse(value ?? '');
  if (n == null || n < 0) return;
  await listAction(
    todo: 'update your progress on ${d.name}',
    done: 'Saved your progress',
    announce: true,
    run: () => api.setEpisodesWatched(d.id, n),
  );
}

Future<void> _watchlistSheet(BuildContext context, TitleDetail d) async {
  if (!context.mounted) return;
  final inList = {for (final w in d.watchlists) w.id: w.containsTitle};
  var lists = d.watchlists;
  await showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    builder: (context) => StatefulBuilder(
      builder: (context, setSheet) {
        final p = context.palette;
        return SafeArea(
          child: ConstrainedBox(
            constraints: BoxConstraints(maxHeight: MediaQuery.of(context).size.height * 0.7),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(20, 0, 20, 4),
                  child: Text('Add to watchlist', style: Theme.of(context).textTheme.titleMedium),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(20, 0, 20, 8),
                  child: Text(
                    session.me?.autoPlan == false
                        ? 'Your status stays as it is.'
                        : 'If it isn’t on your list yet, it’s also added as Plan to Watch.',
                    style: TextStyle(color: p.muted, fontSize: 13),
                  ),
                ),
                Flexible(
                  child: ListView(
                    shrinkWrap: true,
                    children: [
                      for (final w in lists)
                        CheckboxListTile(
                          value: inList[w.id] ?? false,
                          title: Text(w.name, style: const TextStyle(fontWeight: FontWeight.w600)),
                          subtitle: Text('${w.itemCount} title${w.itemCount == 1 ? '' : 's'}'),
                          onChanged: (v) async {
                            setSheet(() => inList[w.id] = v ?? false);
                            final ok = await listAction(
                              todo: 'update ${w.name}',
                              done: v == true ? 'Added to ${w.name}' : 'Removed from ${w.name}',
                              run: () => api.toggleWatchlist(w.id, d.id),
                            );
                            if (!ok && context.mounted) setSheet(() => inList[w.id] = !(v ?? false));
                          },
                        ),
                    ],
                  ),
                ),
                ListTile(
                  leading: const Icon(Icons.add),
                  title: const Text('New watchlist', style: TextStyle(fontWeight: FontWeight.w600)),
                  onTap: () async {
                    final name = await askText(context, title: 'New watchlist', label: 'Name, e.g. “Date night”');
                    if (name == null || name.isEmpty) return;
                    final ok = await listAction(
                      todo: 'create $name',
                      done: 'Created $name with ${d.name} in it',
                      announce: true,
                      run: () => api.createWatchlist(name, titleId: d.id),
                    );
                    if (ok) {
                      try {
                        lists = Watchlist.list((await api.get('/watchlists'))['watchlists']);
                        for (final w in lists) {
                          if (w.name == name) inList[w.id] = true;
                        }
                      } on ApiException catch (_) {}
                      if (context.mounted) setSheet(() {});
                    }
                  },
                ),
                const SizedBox(height: 8),
              ],
            ),
          ),
        );
      },
    ),
  );
}

// --- Seasons ------------------------------------------------------------------------

class _Seasons extends StatelessWidget {
  const _Seasons({required this.detail});
  final TitleDetail detail;

  @override
  Widget build(BuildContext context) {
    final d = detail;
    final p = context.palette;
    final watched = d.entry?.episodesWatched ?? 0;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            'Tick an episode to mark it and every episode before it as watched. Unticking one moves your progress back to the episode before it.',
            style: TextStyle(color: p.muted, fontSize: 13),
          ),
          const SizedBox(height: 12),
          for (final s in d.seasons)
            Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: _SeasonTile(detail: d, season: s, watchedInSeason: (watched - d.episodesBefore(s.seasonNumber)).clamp(0, s.episodeCount)),
            ),
        ],
      ),
    );
  }
}

class _SeasonTile extends StatefulWidget {
  const _SeasonTile({required this.detail, required this.season, required this.watchedInSeason});
  final TitleDetail detail;
  final Season season;
  final int watchedInSeason;

  @override
  State<_SeasonTile> createState() => _SeasonTileState();
}

class _SeasonTileState extends State<_SeasonTile> {
  List<Episode>? _episodes;
  String? _error;
  bool _loading = false;

  Future<void> _load() async {
    if (_loading || _episodes != null) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final j = await api.get('/episodes', {'titleId': widget.detail.id, 'season': widget.season.seasonNumber});
      setState(() => _episodes = Episode.list(j['episodes']));
    } on ApiException catch (e) {
      setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final s = widget.season;
    final d = widget.detail;
    final done = s.episodeCount > 0 && widget.watchedInSeason >= s.episodeCount;
    return Card(
      clipBehavior: Clip.antiAlias,
      child: ExpansionTile(
        shape: const Border(),
        onExpansionChanged: (open) {
          if (open) _load();
        },
        title: Text(s.name ?? 'Season ${s.seasonNumber}', style: const TextStyle(fontWeight: FontWeight.w700)),
        subtitle: Padding(
          padding: const EdgeInsets.only(top: 4),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                [
                  '${widget.watchedInSeason} of ${s.episodeCount} watched',
                  if (s.airDate != null) s.airDate!.substring(0, 4),
                ].join(' · '),
                style: TextStyle(color: p.muted, fontSize: 13),
              ),
              const SizedBox(height: 6),
              ClipRRect(
                borderRadius: BorderRadius.circular(99),
                child: LinearProgressIndicator(
                  value: s.episodeCount > 0 ? widget.watchedInSeason / s.episodeCount : 0,
                  minHeight: 4,
                  color: done ? p.completed : p.watching,
                ),
              ),
            ],
          ),
        ),
        children: [
          if (_loading) const Padding(padding: EdgeInsets.all(16), child: CircularProgressIndicator()),
          if (_error != null)
            ListTile(
              title: Text(_error!),
              trailing: TextButton(
                onPressed: () {
                  _episodes = null;
                  _load();
                },
                child: const Text('Try again'),
              ),
            ),
          if (_episodes != null) ...[
            if (!done && s.episodeCount > 0)
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
                child: OutlinedButton.icon(
                  icon: const Icon(Icons.done_all),
                  label: const Text('Mark season watched'),
                  onPressed: () => listAction(
                    todo: 'mark ${s.name ?? 'season ${s.seasonNumber}'} of ${d.name} watched',
                    done: 'Marked ${s.name ?? 'season ${s.seasonNumber}'} watched',
                    announce: true,
                    run: () => api.markSeasonWatched(d.id, s.seasonNumber),
                  ),
                ),
              ),
            if (_episodes!.isEmpty)
              Padding(padding: const EdgeInsets.all(16), child: Text('No episode list yet.', style: TextStyle(color: p.muted))),
            // Progress counts an episode's place in the season (1–N), not TMDB's number:
            // some seasons don't start at E1 (One Piece's Egghead season is E1089–E1155).
            for (final (i, e) in _episodes!.indexed)
              CheckboxListTile(
                value: i + 1 <= widget.watchedInSeason,
                controlAffinity: ListTileControlAffinity.leading,
                enabled: e.aired,
                title: Text('${e.episodeNumber}. ${e.name ?? 'Episode ${e.episodeNumber}'}',
                    style: const TextStyle(fontWeight: FontWeight.w600)),
                subtitle: Text(
                  [
                    if (!e.aired) 'Airs ${e.airDate}' else if (e.airDate != null) e.airDate!,
                    if (e.runtime != null) '${e.runtime}m',
                  ].join(' · '),
                  style: TextStyle(color: p.muted, fontSize: 12),
                ),
                secondary: e.rating != null && e.aired
                    ? Semantics(
                        label: 'Rated ${e.rating!.toStringAsFixed(1)} out of 10 on TMDB',
                        excludeSemantics: true,
                        child: Text(
                          '★ ${e.rating!.toStringAsFixed(1)}',
                          style: TextStyle(color: p.muted, fontSize: 14, fontFeatures: const [FontFeature.tabularFigures()]),
                        ),
                      )
                    : null,
                onChanged: (v) => listAction(
                  todo: '${v == true ? 'tick' : 'untick'} S${s.seasonNumber} E${e.episodeNumber} of ${d.name}',
                  done: v == true ? 'Watched up to S${s.seasonNumber} E${e.episodeNumber}' : 'Moved your progress back',
                  run: () => api.setEpisodeWatched(d.id, s.seasonNumber, e.episodeNumber, v == true),
                ),
              ),
          ],
        ],
      ),
    );
  }
}

// --- Where to watch -------------------------------------------------------------------

class _WhereToWatch extends StatelessWidget {
  const _WhereToWatch({required this.detail});
  final TitleDetail detail;

  @override
  Widget build(BuildContext context) {
    final d = detail;
    final p = context.palette;
    if (!d.extrasLoaded) return const _Note(_unavailable);
    if (!d.hasProviders) return _Note('Not available to stream, rent or buy in ${d.region} right now.');
    Widget group(String label, String hint, List<Provider> list) {
      if (list.isEmpty) return const SizedBox.shrink();
      return Padding(
        padding: const EdgeInsets.only(bottom: 20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text.rich(TextSpan(children: [
              TextSpan(text: label, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
              TextSpan(text: '  $hint', style: TextStyle(color: p.muted, fontSize: 13)),
            ])),
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (final pr in list)
                  Material(
                    color: p.surface,
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12), side: BorderSide(color: p.line)),
                    child: InkWell(
                      borderRadius: BorderRadius.circular(12),
                      onTap: pr.href == null ? null : () => openExternal(pr.href!),
                      child: Padding(
                        padding: const EdgeInsets.fromLTRB(6, 6, 12, 6),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            if (tmdbImage(pr.logoPath, 'w185') != null)
                              ClipRRect(
                                borderRadius: BorderRadius.circular(8),
                                child: CachedNetworkImage(imageUrl: tmdbImage(pr.logoPath, 'w185')!, width: 36, height: 36),
                              ),
                            const SizedBox(width: 8),
                            Text(pr.name, style: const TextStyle(fontWeight: FontWeight.w600)),
                            if (pr.href != null) ...[const SizedBox(width: 4), Icon(Icons.north_east, size: 14, color: p.muted)],
                          ],
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ],
        ),
      );
    }

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          group('Stream', 'Included with a subscription', d.stream),
          group('Rent', 'Pay once, watch for a few days', d.rent),
          group('Buy', 'Pay once, keep it', d.buy),
          if (d.providersLink != null)
            TextButton.icon(
              style: TextButton.styleFrom(padding: EdgeInsets.zero),
              onPressed: () => openExternal(d.providersLink!),
              icon: const Icon(Icons.north_east, size: 16),
              label: const Text('See every option with direct links'),
            ),
          Text('Availability in ${d.region} from JustWatch.', style: TextStyle(color: p.muted, fontSize: 12)),
        ],
      ),
    );
  }
}

// --- Cast -------------------------------------------------------------------------------

class _Cast extends StatelessWidget {
  const _Cast({required this.detail});
  final TitleDetail detail;

  @override
  Widget build(BuildContext context) {
    final d = detail;
    final p = context.palette;
    if (!d.extrasLoaded) return const SliverToBoxAdapter(child: _Note(_unavailable));
    if (d.cast.isEmpty) return const SliverToBoxAdapter(child: _Note('No cast listed.'));
    return SliverList.builder(
      itemCount: d.cast.length,
      itemBuilder: (context, i) {
        final c = d.cast[i];
        final photo = tmdbImage(c.profilePath, 'w185');
        return ListTile(
          leading: ClipOval(
            child: SizedBox.square(
              dimension: 52,
              child: photo == null
                  ? ColoredBox(
                      color: p.surface2,
                      child: Center(child: Text(c.name.isEmpty ? '?' : c.name[0], style: TextStyle(color: p.muted, fontWeight: FontWeight.w800))),
                    )
                  : CachedNetworkImage(imageUrl: photo, fit: BoxFit.cover),
            ),
          ),
          title: Text(c.name, style: const TextStyle(fontWeight: FontWeight.w600)),
          subtitle: c.character.isEmpty ? null : Text(c.character, maxLines: 2, overflow: TextOverflow.ellipsis),
        );
      },
    );
  }
}
