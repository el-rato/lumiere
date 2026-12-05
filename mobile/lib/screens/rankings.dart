import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../api.dart';
import '../models.dart';
import '../theme.dart';
import '../widgets/actions.dart';
import '../widgets/cinematic.dart';
import '../widgets/common.dart';
import '../widgets/filters.dart';
import '../widgets/motion.dart';
import '../widgets/paged.dart';
import '../widgets/poster.dart';
import '../widgets/status.dart';

const _lists = [
  Option('top_movies', 'Top Movies'),
  Option('top_tv', 'Top TV'),
  Option('popular', 'Most Popular'),
  Option('airing', 'Airing Now'),
];
const _decades = [2020, 2010, 2000, 1990, 1980, 1970, 1960];

/// Rankings: our own Top Movies / Top TV (outside audience scores blended with our users'),
/// and TMDB's Most Popular / Airing Now. Same lists as the website.
class RankingsScreen extends StatefulWidget {
  const RankingsScreen({super.key});

  @override
  State<RankingsScreen> createState() => _RankingsScreenState();
}

class _RankingsScreenState extends State<RankingsScreen> {
  String _list = 'top_movies';
  String? _genre;
  String? _decade;
  String? _appliedQuery;

  void _applyRoute() {
    final q = GoRouterState.of(context).uri.queryParameters;
    final key = q.toString();
    if (key == _appliedQuery) return;
    _appliedQuery = key;
    _list = _lists.any((l) => l.value == q['list']) ? q['list']! : 'top_movies';
    _genre = q['genre'];
    _decade = q['decade'];
  }

  bool get _ours => _list == 'top_movies' || _list == 'top_tv';

  @override
  Widget build(BuildContext context) {
    _applyRoute();
    final p = context.palette;
    final info = IconButton(
      tooltip: "How it's ranked",
      icon: const Icon(Icons.info_outline),
      onPressed: () => showDialog<void>(
        context: context,
        builder: (context) => AlertDialog(
          title: const Text("How it's ranked"),
          content: const Text(
            'A blend of audience scores from IMDb, TMDB, Rotten Tomatoes and Letterboxd. '
            'As people here rate a title, their scores count more and more.',
          ),
          actions: [TextButton(onPressed: () => Navigator.pop(context), child: const Text('Got it'))],
        ),
      ),
    );
    return Scaffold(
      body: PagedView<RankedItem>(
        key: ValueKey('$_list|$_genre|$_decade'),
        fetch: (page) async {
          final j = await api.get('/rankings', {
            'list': _list,
            'page': page,
            if (_ours) 'genre': _genre,
            if (_ours) 'decade': _decade,
          });
          final items = (j['items'] as List? ?? []).whereType<Map>().map((m) => RankedItem(Json.from(m))).toList();
          return PageResult(items, (j['totalPages'] as num?)?.toInt() ?? 1, j);
        },
        headerSlivers: (context, first) {
          final groups = [
            FilterGroup(
              key: 'genre',
              title: 'Genre',
              options: genreOptions((first?['filters'] as Map?)?['genres']),
              value: _genre,
              anyLabel: 'All genres',
            ),
            FilterGroup(
              key: 'decade',
              title: 'Released',
              options: [for (final d in _decades) Option('$d', '${d}s')],
              value: _decade,
              anyLabel: 'Any year',
            ),
          ];
          return [
            LargeTitleBar(title: 'Rankings', actions: [if (_ours) info]),
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(12, 0, 16, 0),
                child: Row(
                  children: [
                    Expanded(
                      child: Align(
                        alignment: Alignment.centerLeft,
                        child: PickerButton(
                          title: 'Ranking',
                          options: _lists,
                          selected: _list,
                          big: true,
                          onSelected: (v) => setState(() {
                            _list = v;
                            _genre = null;
                            _decade = null;
                          }),
                        ),
                      ),
                    ),
                    // Genre and decade only apply to our own Top Movies / Top TV.
                    if (_ours)
                      FiltersButton(
                        groups: groups,
                        onApply: (v) => setState(() {
                          _genre = v['genre'];
                          _decade = v['decade'];
                        }),
                      ),
                  ],
                ),
              ),
            ),
            if (_ours)
              SliverToBoxAdapter(
                child: ActiveFilters(
                  groups: groups,
                  onClear: (k) => setState(() => k == 'genre' ? _genre = null : _decade = null),
                ),
              ),
            const SliverToBoxAdapter(child: SizedBox(height: 12)),
          ];
        },
        itemsSliver: (context, items) => SliverPadding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          sliver: SliverList.separated(
            itemCount: items.length,
            separatorBuilder: (_, _) => const SizedBox(height: 8),
            itemBuilder: (context, i) => items[i].rank <= 3 && items[i].card.backdropPath != null
                ? _TopRankCard(item: items[i])
                : _RankRow(item: items[i], palette: p),
          ),
        ),
        skeleton: const RowListSkeleton(),
        empty: const EmptyState(title: 'Nothing ranked here yet'),
      ),
    );
  }
}

class _RankRow extends StatelessWidget {
  const _RankRow({required this.item, required this.palette});
  final RankedItem item;
  final Palette palette;

  double? _rating(String source) {
    for (final r in item.ratings) {
      if (r.source == source) return r.value;
    }
    return null;
  }

  @override
  Widget build(BuildContext context) {
    final p = palette;
    final card = item.card;
    final imdb = _rating('imdb');
    final rt = _rating('tomatoes');
    final meta = _rating('metacritic');
    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () => context.push(card.path),
        onLongPress: () => quickStatusFromCard(context, card),
        child: Padding(
          padding: const EdgeInsets.all(10),
          child: Row(
            children: [
              RankNumber(rank: item.rank, large: true),
              const SizedBox(width: 8),
              SizedBox(width: 56, child: PosterImage(path: card.posterPath, size: 'w185', radius: 8)),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(card.name, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
                    const SizedBox(height: 2),
                    Text([card.year?.toString() ?? 'TBA', ...item.genres].join(' · '),
                        maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(color: p.muted, fontSize: 13)),
                    if (imdb != null || rt != null || meta != null || card.entry != null) ...[
                      const SizedBox(height: 6),
                      Wrap(
                        spacing: 6,
                        runSpacing: 4,
                        children: [
                          if (card.entry != null) StatusBadge(status: card.entry!.status, mediaType: card.mediaType, compact: true),
                          if (imdb != null) _Tag('IMDb ${imdb.toStringAsFixed(1)}', const Color(0xFFF5C518), Colors.black),
                          if (rt != null)
                            _Tag('RT ${rt.round()}%', (rt >= 60 ? const Color(0xFFFA320A) : const Color(0xFF7FB800)).withValues(alpha: 0.15),
                                rt >= 60 ? const Color(0xFFFF6A45) : const Color(0xFF9AD21A)),
                          if (meta != null) _Tag('Metascore ${meta.round()}', p.surface2, p.muted),
                        ],
                      ),
                    ],
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Text(
                    item.score == null ? 'New' : item.score!.toStringAsFixed(1),
                    style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w900, fontFeatures: [FontFeature.tabularFigures()]),
                  ),
                  Text(item.scoreNote, style: TextStyle(color: p.muted, fontSize: 11)),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Tag extends StatelessWidget {
  const _Tag(this.text, this.bg, this.fg);
  final String text;
  final Color bg, fg;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
        decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(6)),
        child: Text(text, style: TextStyle(color: fg, fontSize: 11, fontWeight: FontWeight.w800)),
      );
}

/// The top three of a ranking: wide artwork cards with a big rank number.
class _TopRankCard extends StatelessWidget {
  const _TopRankCard({required this.item});
  final RankedItem item;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final card = item.card;
    return Material(
      color: p.surface,
      clipBehavior: Clip.antiAlias,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
      child: Pressable(
        radius: 18,
        onTap: () => context.push(card.path),
        onLongPress: () => quickStatusFromCard(context, card),
        child: SizedBox(
          height: 200,
          child: Stack(
            fit: StackFit.expand,
            children: [
              Backdrop(path: card.backdropPath, size: 'w780'),
              Positioned(
                left: 16,
                right: 16,
                bottom: 14,
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Text(
                      '${item.rank}',
                      style: const TextStyle(fontSize: 64, height: 0.9, fontWeight: FontWeight.w900, shadows: [Shadow(blurRadius: 12, color: Colors.black54)]),
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(card.name,
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w900, height: 1.15, shadows: [Shadow(blurRadius: 8, color: Colors.black54)])),
                          const SizedBox(height: 2),
                          Text([card.year?.toString() ?? 'TBA', ...item.genres.take(2)].join(' · '),
                              maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(color: p.text.withValues(alpha: 0.85), fontSize: 13)),
                          if (card.entry != null) ...[
                            const SizedBox(height: 6),
                            StatusBadge(status: card.entry!.status, mediaType: card.mediaType, solid: true),
                          ],
                        ],
                      ),
                    ),
                    const SizedBox(width: 8),
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        Text(item.score == null ? 'New' : item.score!.toStringAsFixed(1),
                            style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w900, fontFeatures: [FontFeature.tabularFigures()])),
                        Text(item.scoreNote, style: TextStyle(color: p.text.withValues(alpha: 0.8), fontSize: 11)),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
