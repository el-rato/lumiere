import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../api.dart';
import '../models.dart';
import '../session.dart';
import '../theme.dart';
import '../widgets/actions.dart';
import '../widgets/common.dart';
import '../widgets/list_rows.dart';
import '../widgets/status.dart';

const _emptyHint = {
  ListStatus.watching: 'Shows you start will show up here with a +1 button for each episode.',
  ListStatus.completed: "Movies and shows you've finished will land here.",
  ListStatus.onHold: "Shows you've paused go here.",
  ListStatus.dropped: 'Things you gave up on. No judgment.',
  ListStatus.planToWatch: 'Save things you want to watch later.',
};

/// My List: Watching · Completed · On Hold · Dropped · Plan to Watch · Watchlists.
class MyListScreen extends StatelessWidget {
  const MyListScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: session,
      builder: (context, _) {
        if (!session.signedIn) {
          return Scaffold(
            appBar: AppBar(leading: const ProfileButton(), title: const Text('My List')),
            body: EmptyState(
              icon: Icons.bookmarks_outlined,
              title: 'Sign in to start your list',
              message: 'Track what you watch, rate it, and pick up where you left off.',
              action: FilledButton(onPressed: () => context.push('/sign-in'), child: const Text('Sign in')),
            ),
          );
        }
        return const _MyListTabs();
      },
    );
  }
}

class _MyListTabs extends StatefulWidget {
  const _MyListTabs();

  @override
  State<_MyListTabs> createState() => _MyListTabsState();
}

class _MyListTabsState extends State<_MyListTabs> {
  Map<String, int> _counts = const {};

  void _setCounts(Object? raw) {
    if (raw is! Map) return;
    final next = {for (final e in raw.entries) '${e.key}': (e.value as num?)?.toInt() ?? 0};
    if (next.toString() == _counts.toString()) return;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) setState(() => _counts = next);
    });
  }

  @override
  Widget build(BuildContext context) {
    return DefaultTabController(
      length: ListStatus.values.length + 1,
      child: Scaffold(
        appBar: AppBar(
          leading: const ProfileButton(),
          title: const Text('My List'),
          bottom: TabBar(
            isScrollable: true,
            tabs: [
              for (final s in ListStatus.values)
                Tab(
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(s.icon, size: 16, color: s.color(context)),
                      const SizedBox(width: 6),
                      Text(_counts[s.api] == null ? s.label() : '${s.label()} ${_counts[s.api]}'),
                    ],
                  ),
                ),
              const Tab(text: 'Watchlists'),
            ],
          ),
        ),
        body: TabBarView(
          children: [
            for (final s in ListStatus.values) _StatusTab(status: s, onCounts: _setCounts),
            const _WatchlistsTab(),
          ],
        ),
      ),
    );
  }
}

class _StatusTab extends StatelessWidget {
  const _StatusTab({required this.status, required this.onCounts});
  final ListStatus status;
  final void Function(Object?) onCounts;

  @override
  Widget build(BuildContext context) {
    return Loader<List<ListRow>>(
      load: () async {
        final j = await api.get('/list', {'status': status.api});
        onCounts(j['counts']);
        return (j['rows'] as List? ?? []).whereType<Map>().map((r) => ListRow.fromJson(Json.from(r))).toList();
      },
      reloadOn: [session.listChanges],
      builder: (context, rows, reload) => RefreshIndicator(
        onRefresh: reload,
        child: rows.isEmpty
            ? ListView(children: [
                EmptyState(
                  title: 'Nothing in ${status.label()} yet',
                  message: _emptyHint[status],
                  action: FilledButton(onPressed: () => context.go('/discover'), child: const Text('Find something to watch')),
                ),
              ])
            : ListView.separated(
                // The bottom bar is see-through, so leave room to scroll past it.
                padding: EdgeInsets.fromLTRB(16, 16, 16, 16 + MediaQuery.paddingOf(context).bottom),
                itemCount: rows.length,
                separatorBuilder: (_, _) => const SizedBox(height: 10),
                itemBuilder: (context, i) => ListRowTile(row: rows[i]),
              ),
      ),
    );
  }
}

class _WatchlistsTab extends StatelessWidget {
  const _WatchlistsTab();

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Loader<List<Watchlist>>(
      load: () async => Watchlist.list((await api.get('/watchlists'))['watchlists']),
      reloadOn: [session.listChanges],
      builder: (context, lists, reload) => RefreshIndicator(
        onRefresh: reload,
        child: CustomScrollView(
          slivers: [
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
                child: OutlinedButton.icon(
                  icon: const Icon(Icons.add),
                  label: const Text('New watchlist'),
                  onPressed: () async {
                    final name = await askText(context, title: 'New watchlist', label: 'Name, e.g. “Date night”');
                    if (name == null || name.isEmpty) return;
                    await listAction(todo: 'create $name', done: 'Created $name', announce: true, run: () => api.createWatchlist(name));
                  },
                ),
              ),
            ),
            if (lists.isEmpty)
              const SliverToBoxAdapter(
                child: EmptyState(
                  title: 'No watchlists yet',
                  message: 'Make lists like “Date night” or “Watch with Dad”. You can add titles from any movie or show.',
                ),
              )
            else
              SliverPadding(
                padding: EdgeInsets.fromLTRB(16, 16, 16, 16 + MediaQuery.paddingOf(context).bottom),
                sliver: SliverGrid(
                  gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
                    maxCrossAxisExtent: 220,
                    mainAxisSpacing: 16,
                    crossAxisSpacing: 16,
                    childAspectRatio: 0.78,
                  ),
                  delegate: SliverChildBuilderDelegate(
                    childCount: lists.length,
                    (context, i) {
                      final l = lists[i];
                      return Card(
                        clipBehavior: Clip.antiAlias,
                        child: InkWell(
                          onTap: () => context.push('/my-list/watchlists/${l.id}'),
                          child: Padding(
                            padding: const EdgeInsets.all(10),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Expanded(
                                  child: ClipRRect(
                                    borderRadius: BorderRadius.circular(10),
                                    child: GridView.count(
                                      crossAxisCount: 2,
                                      mainAxisSpacing: 2,
                                      crossAxisSpacing: 2,
                                      childAspectRatio: 1,
                                      physics: const NeverScrollableScrollPhysics(),
                                      children: [
                                        for (var k = 0; k < 4; k++)
                                          ColoredBox(
                                            color: p.surface2,
                                            child: k < l.posters.length && l.posters[k] != null
                                                ? CachedNetworkImage(imageUrl: tmdbImage(l.posters[k], 'w185')!, fit: BoxFit.cover)
                                                : null,
                                          ),
                                      ],
                                    ),
                                  ),
                                ),
                                const SizedBox(height: 8),
                                Text(l.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w800)),
                                Text('${l.itemCount} title${l.itemCount == 1 ? '' : 's'}', style: TextStyle(color: p.muted, fontSize: 13)),
                              ],
                            ),
                          ),
                        ),
                      );
                    },
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
