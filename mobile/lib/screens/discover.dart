import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../api.dart';
import '../models.dart';
import '../widgets/common.dart';
import '../widgets/filters.dart';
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

  List<FilterGroup> _groups(Json? first) => [
        FilterGroup(key: 'genre', title: 'Genre', options: genreOptions(first?['genres']), value: _genre, anyLabel: 'All genres'),
        FilterGroup(
          key: 'decade',
          title: 'Released',
          options: [for (final d in _decades) Option('$d', '${d}s')],
          value: _decade,
          anyLabel: 'Any year',
        ),
      ];

  void _set(String key, String? value) => setState(() => key == 'genre' ? _genre = value : _decade = value);

  @override
  Widget build(BuildContext context) {
    _applyRoute();
    final filters = '$_type|$_genre|$_decade|$_sort';
    return Scaffold(
      body: PagedView<TitleCard>(
        key: ValueKey(filters),
        fetch: (page) async {
          final j = await api.get('/discover', {'type': _type, 'genre': _genre, 'decade': _decade, 'sort': _sort, 'page': page});
          return PageResult(TitleCard.list(j['items']), (j['totalPages'] as num?)?.toInt() ?? 1, j);
        },
        headerSlivers: (context, first) {
          final groups = _groups(first);
          return [
            const LargeTitleBar(title: 'Discover'),
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 4, 16, 0),
                child: Row(
                  children: [
                    TypeToggle(
                      value: _type,
                      onChanged: (v) => setState(() {
                        _type = v;
                        _genre = null; // Movie and TV genres differ.
                      }),
                    ),
                    const SizedBox(width: 8),
                    Flexible(
                      child: Align(
                        alignment: Alignment.centerRight,
                        child: PickerButton(title: 'Sort by', options: _sorts, selected: _sort, onSelected: (v) => setState(() => _sort = v)),
                      ),
                    ),
                    const SizedBox(width: 8),
                    FiltersButton(groups: groups, onApply: (v) => setState(() {
                      _genre = v['genre'];
                      _decade = v['decade'];
                    })),
                  ],
                ),
              ),
            ),
            SliverToBoxAdapter(child: ActiveFilters(groups: groups, onClear: (k) => _set(k, null))),
            const SliverToBoxAdapter(child: SizedBox(height: 16)),
          ];
        },
        itemsSliver: (context, items) => PosterGrid(cards: items),
        empty: const EmptyState(title: 'Nothing matches those filters', message: 'Try a different genre or decade.'),
      ),
    );
  }
}
