import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../api.dart';
import '../models.dart';
import '../theme.dart';
import '../widgets/actions.dart';
import '../widgets/common.dart';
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
    return Scaffold(
      appBar: AppBar(
        leading: const ProfileButton(),
        title: const Text('Rankings'),
        actions: [
          if (_ours)
            IconButton(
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
            ),
        ],
      ),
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
        headerSlivers: (context, first) => [
          SliverToBoxAdapter(
            child: FilterChips(
              options: _lists,
              selected: _list,
              onSelected: (v) => setState(() {
                _list = v ?? 'top_movies';
                _genre = null;
                _decade = null;
              }),
            ),
          ),
          if (_ours) ...[
            SliverToBoxAdapter(
              child: FilterChips(
                options: genreOptions((first?['filters'] as Map?)?['genres']),
                selected: _genre,
                allLabel: 'All genres',
                onSelected: (v) => setState(() => _genre = v),
              ),
            ),
            SliverToBoxAdapter(
              child: FilterChips(
                options: [for (final d in _decades) Option('$d', '${d}s')],
                selected: _decade,
                allLabel: 'Any year',
                onSelected: (v) => setState(() => _decade = v),
              ),
            ),
          ],
          const SliverToBoxAdapter(child: SizedBox(height: 8)),
        ],
        itemsSliver: (context, items) => SliverPadding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          sliver: SliverList.separated(
            itemCount: items.length,
            separatorBuilder: (_, _) => const SizedBox(height: 8),
            itemBuilder: (context, i) => _RankRow(item: items[i], palette: p),
          ),
        ),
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
