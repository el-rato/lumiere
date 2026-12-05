import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../api.dart';
import '../models.dart';
import '../widgets/common.dart';
import '../widgets/paged.dart';
import '../widgets/poster.dart';

/// Discover: browse by type, genre, decade and sort, like the website's /discover.
class DiscoverScreen extends StatefulWidget {
  const DiscoverScreen({super.key});

  @override
  State<DiscoverScreen> createState() => _DiscoverScreenState();
}

const _sorts = [Option('popular', 'Most popular'), Option('top', 'Highest rated'), Option('new', 'Newest')];
const _decades = [2020, 2010, 2000, 1990, 1980, 1970, 1960];

class _DiscoverScreenState extends State<DiscoverScreen> {
  String _type = 'movie';
  String? _genre;
  String? _decade;
  String _sort = 'popular';
  String? _appliedQuery;

  void _applyRoute() {
    final q = GoRouterState.of(context).uri.queryParameters;
    final key = q.toString();
    if (key == _appliedQuery) return;
    _appliedQuery = key;
    _type = q['type'] == 'tv' ? 'tv' : 'movie';
    _genre = q['genre'];
    _decade = q['decade'];
    _sort = _sorts.any((s) => s.value == q['sort']) ? q['sort']! : 'popular';
  }

  @override
  Widget build(BuildContext context) {
    _applyRoute();
    final filters = '$_type|$_genre|$_decade|$_sort';
    return Scaffold(
      appBar: AppBar(leading: const ProfileButton(), title: const Text('Discover')),
      body: PagedView<TitleCard>(
        key: ValueKey(filters),
        fetch: (page) async {
          final j = await api.get('/discover', {'type': _type, 'genre': _genre, 'decade': _decade, 'sort': _sort, 'page': page});
          return PageResult(TitleCard.list(j['items']), (j['totalPages'] as num?)?.toInt() ?? 1, j);
        },
        headerSlivers: (context, first) => [
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
              child: SegmentedButton<String>(
                segments: const [
                  ButtonSegment(value: 'movie', label: Text('Movies'), icon: Icon(Icons.movie_outlined)),
                  ButtonSegment(value: 'tv', label: Text('TV shows'), icon: Icon(Icons.tv)),
                ],
                selected: {_type},
                showSelectedIcon: false,
                onSelectionChanged: (s) => setState(() {
                  _type = s.first;
                  _genre = null;
                }),
              ),
            ),
          ),
          SliverToBoxAdapter(
            child: FilterChips(options: _sorts, selected: _sort, onSelected: (v) => setState(() => _sort = v ?? 'popular')),
          ),
          SliverToBoxAdapter(
            child: FilterChips(
              options: genreOptions(first?['genres']),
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
          const SliverToBoxAdapter(child: SizedBox(height: 12)),
        ],
        itemsSliver: (context, items) => PosterGrid(cards: items),
        empty: const EmptyState(title: 'Nothing matches those filters', message: 'Try a different genre or decade.'),
      ),
    );
  }
}
