import 'dart:async';

import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';

import '../api.dart';
import '../models.dart';
import '../theme.dart';
import '../widgets/common.dart';
import '../widgets/paged.dart';
import '../widgets/poster.dart';

/// Search movies, shows and people. Results appear as you type; long-press a poster to add it.
class SearchScreen extends StatefulWidget {
  const SearchScreen({super.key});

  @override
  State<SearchScreen> createState() => _SearchScreenState();
}

class _SearchScreenState extends State<SearchScreen> {
  final _controller = TextEditingController();
  final _focus = FocusNode();
  Timer? _debounce;
  String _query = '';
  String? _type; // null = everything

  @override
  void dispose() {
    _debounce?.cancel();
    _controller.dispose();
    _focus.dispose();
    super.dispose();
  }

  void _changed(String v) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 400), () {
      if (mounted) setState(() => _query = v.trim());
    });
  }

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Scaffold(
      appBar: AppBar(
        leading: const ProfileButton(),
        titleSpacing: 0,
        title: Padding(
          padding: const EdgeInsets.only(right: 12),
          child: TextField(
            controller: _controller,
            focusNode: _focus,
            autofocus: true,
            textInputAction: TextInputAction.search,
            onChanged: _changed,
            onSubmitted: (v) => setState(() => _query = v.trim()),
            decoration: InputDecoration(
              hintText: 'Search movies, shows, people…',
              isDense: true,
              prefixIcon: const Icon(Icons.search),
              suffixIcon: _controller.text.isEmpty
                  ? null
                  : IconButton(
                      tooltip: 'Clear',
                      icon: const Icon(Icons.close),
                      onPressed: () {
                        _controller.clear();
                        setState(() => _query = '');
                        _focus.requestFocus();
                      },
                    ),
            ),
          ),
        ),
      ),
      body: _query.isEmpty
          ? const EmptyState(icon: Icons.search, title: 'What are you looking for?', message: 'Type a movie, show or actor above.')
          : PagedView<TitleCard>(
              key: ValueKey('$_query|$_type'),
              fetch: (page) async {
                final j = await api.get('/search', {'q': _query, 'page': page});
                final all = TitleCard.list(j['titles']);
                final items = _type == null ? all : all.where((t) => t.mediaType.name == _type).toList();
                return PageResult(items, (j['totalPages'] as num?)?.toInt() ?? 1, j);
              },
              headerSlivers: (context, first) {
                final people = (first?['people'] as List?)?.whereType<Map>().map((m) => Person(Json.from(m))).toList() ?? [];
                return [
                  SliverToBoxAdapter(
                    child: FilterChips(
                      options: const [Option('movie', 'Movies'), Option('tv', 'TV shows')],
                      selected: _type,
                      allLabel: 'Everything',
                      onSelected: (v) => setState(() => _type = v),
                    ),
                  ),
                  const SliverToBoxAdapter(child: SizedBox(height: 12)),
                  if (_type == null && people.isNotEmpty) ...[
                    const SliverToBoxAdapter(
                      child: Padding(padding: EdgeInsets.symmetric(horizontal: 16), child: SectionHeader(title: 'People')),
                    ),
                    SliverToBoxAdapter(
                      child: SizedBox(
                        height: 140,
                        child: ListView.separated(
                          scrollDirection: Axis.horizontal,
                          padding: const EdgeInsets.symmetric(horizontal: 16),
                          itemCount: people.length,
                          separatorBuilder: (_, _) => const SizedBox(width: 12),
                          itemBuilder: (context, i) {
                            final person = people[i];
                            final photo = tmdbImage(person.profilePath, 'w185');
                            return SizedBox(
                              width: 88,
                              child: Column(
                                children: [
                                  ClipOval(
                                    child: SizedBox.square(
                                      dimension: 72,
                                      child: photo == null
                                          ? ColoredBox(color: p.surface2, child: Icon(Icons.person, color: p.muted))
                                          : CachedNetworkImage(imageUrl: photo, fit: BoxFit.cover),
                                    ),
                                  ),
                                  const SizedBox(height: 6),
                                  Text(person.name,
                                      maxLines: 2,
                                      textAlign: TextAlign.center,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13)),
                                  if (person.department.isNotEmpty)
                                    Text(person.department, style: TextStyle(color: p.muted, fontSize: 12)),
                                ],
                              ),
                            );
                          },
                        ),
                      ),
                    ),
                    const SliverToBoxAdapter(
                      child: Padding(padding: EdgeInsets.fromLTRB(16, 8, 16, 0), child: SectionHeader(title: 'Titles')),
                    ),
                  ],
                ];
              },
              itemsSliver: (context, items) => PosterGrid(cards: items),
              empty: EmptyState(title: 'No results for “$_query”', message: 'Check the spelling or try fewer words.'),
            ),
    );
  }
}
