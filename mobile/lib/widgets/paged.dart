import 'package:flutter/material.dart';

import '../models.dart';
import '../session.dart';
import 'common.dart';
import 'motion.dart';

class PageResult<T> {
  const PageResult(this.items, this.totalPages, this.raw);
  final List<T> items;
  final int totalPages;
  final Json raw;
}

/// An endless list: loads page 1, then the next page as you near the end. Change [key] to start
/// over (e.g. new filters). When the user's list changes, the loaded pages are fetched again
/// quietly so badges stay right without losing your place.
class PagedView<T> extends StatefulWidget {
  const PagedView({
    super.key,
    required this.fetch,
    required this.itemsSliver,
    this.headerSlivers,
    this.empty,
    this.skeleton,
  });

  final Future<PageResult<T>> Function(int page) fetch;
  final Widget Function(BuildContext context, List<T> items) itemsSliver;
  final List<Widget> Function(BuildContext context, Json? firstPage)? headerSlivers;
  final Widget? empty;

  /// Placeholder sliver while the first page loads; a shimmering poster grid by default.
  final Widget? skeleton;

  @override
  State<PagedView<T>> createState() => _PagedViewState<T>();
}

class _PagedViewState<T> extends State<PagedView<T>> {
  final _items = <T>[];
  Json? _first;
  int _page = 0;
  int _total = 1;
  bool _loading = false;
  Object? _error;
  int _generation = 0;

  @override
  void initState() {
    super.initState();
    session.listChanges.addListener(_refreshLoaded);
    _next();
  }

  @override
  void dispose() {
    session.listChanges.removeListener(_refreshLoaded);
    super.dispose();
  }

  Future<void> _next() async {
    if (_loading || _page >= _total) return;
    final gen = _generation;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await widget.fetch(_page + 1);
      if (!mounted || gen != _generation) return;
      setState(() {
        _page++;
        _total = res.totalPages;
        _first ??= res.raw;
        _items.addAll(res.items);
      });
    } catch (e) {
      if (mounted && gen == _generation) setState(() => _error = e);
    } finally {
      if (mounted && gen == _generation) setState(() => _loading = false);
    }
  }

  Future<void> _refreshLoaded() async {
    if (_page == 0) return;
    final gen = ++_generation;
    try {
      final pages = await Future.wait([for (var p = 1; p <= _page; p++) widget.fetch(p)]);
      if (!mounted || gen != _generation) return;
      setState(() {
        _items
          ..clear()
          ..addAll(pages.expand((r) => r.items));
        _first = pages.first.raw;
        _total = pages.first.totalPages;
        _loading = false;
      });
    } catch (_) {
      if (mounted && gen == _generation) setState(() => _loading = false);
    }
  }

  Future<void> _restart() async {
    _generation++;
    setState(() {
      _items.clear();
      _first = null;
      _page = 0;
      _total = 1;
      _loading = false;
      _error = null;
    });
    await _next();
  }

  @override
  Widget build(BuildContext context) {
    return RefreshIndicator(
      onRefresh: _restart,
      child: NotificationListener<ScrollNotification>(
        onNotification: (n) {
          if (nearEnd(n)) _next();
          return false;
        },
        child: CustomScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          slivers: [
            ...?widget.headerSlivers?.call(context, _first),
            if (_items.isNotEmpty) widget.itemsSliver(context, _items),
            if (_items.isEmpty && _error != null)
              SliverToBoxAdapter(child: ErrorView(error: _error!, onRetry: _next))
            else if (_items.isEmpty && !_loading && _page > 0)
              SliverToBoxAdapter(child: widget.empty ?? const EmptyState(title: 'Nothing here yet'))
            else if (_loading && _items.isEmpty)
              widget.skeleton ?? const PosterGridSkeleton()
            else if (_loading)
              const SliverToBoxAdapter(child: Padding(padding: EdgeInsets.all(32), child: Center(child: CircularProgressIndicator())))
            else if (_error != null)
              SliverToBoxAdapter(child: Center(child: TextButton(onPressed: _next, child: const Text("Couldn't load more. Try again")))),
            // Room for the see-through bottom bar.
            SliverToBoxAdapter(child: SizedBox(height: 24 + MediaQuery.paddingOf(context).bottom)),
          ],
        ),
      ),
    );
  }
}

/// A horizontal row of choice chips for one filter.
class FilterChips extends StatelessWidget {
  const FilterChips({super.key, required this.options, required this.selected, required this.onSelected, this.allLabel});
  final List<Option> options;
  final String? selected;
  final ValueChanged<String?> onSelected;

  /// When set, a first chip that clears the filter.
  final String? allLabel;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 48,
      child: ListView(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 16),
        children: [
          if (allLabel != null)
            Padding(
              padding: const EdgeInsets.only(right: 8),
              child: ChoiceChip(
                label: Text(allLabel!),
                selected: selected == null,
                onSelected: (_) => onSelected(null),
              ),
            ),
          for (final o in options)
            Padding(
              padding: const EdgeInsets.only(right: 8),
              child: ChoiceChip(
                label: Text(o.label),
                selected: selected == o.value,
                onSelected: (_) => onSelected(o.value),
              ),
            ),
        ],
      ),
    );
  }
}
