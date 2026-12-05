import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../api.dart';
import '../models.dart';
import '../session.dart';
import '../theme.dart';
import '../widgets/actions.dart';
import '../widgets/common.dart';
import '../widgets/poster.dart';

class _WatchlistData {
  _WatchlistData(Json j)
      : id = ((j['list'] as Map?)?['id'] as num?)?.toInt() ?? 0,
        name = (j['list'] as Map?)?['name'] as String? ?? '',
        items = (j['items'] as List? ?? []).whereType<Map>().map((m) => _Item(Json.from(m))).toList();
  final int id;
  final String name;
  final List<_Item> items;
}

class _Item {
  _Item(Json j)
      : card = TitleCard.fromJson(j),
        titleId = (j['titleId'] as num?)?.toInt() ?? 0,
        episodesWatched = (j['episodesWatched'] as num?)?.toInt(),
        totalEpisodes = (j['totalEpisodes'] as num?)?.toInt() ?? 0;
  final TitleCard card;
  final int titleId;
  final int? episodesWatched;
  final int totalEpisodes;
}

/// One watchlist: its titles with your progress on each, so it doubles as a to-do list.
class WatchlistScreen extends StatelessWidget {
  const WatchlistScreen({super.key, required this.id});
  final int id;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Loader<_WatchlistData>(
      load: () async => _WatchlistData(await api.get('/watchlists/$id')),
      reloadOn: [session.listChanges],
      fullPage: true,
      builder: (context, data, reload) => Scaffold(
        appBar: AppBar(
          title: Text(data.name),
          actions: [
            IconButton(
              tooltip: 'Delete watchlist',
              icon: const Icon(Icons.delete_outline),
              onPressed: () async {
                if (!await confirm(context,
                    title: 'Delete “${data.name}”?',
                    message: 'The titles stay on your list; only this watchlist goes. This can’t be undone.')) {
                  return;
                }
                final ok = await listAction(todo: 'delete ${data.name}', done: 'Deleted ${data.name}', announce: true, run: () => api.deleteWatchlist(data.id));
                if (ok && context.mounted) context.pop();
              },
            ),
          ],
        ),
        body: RefreshIndicator(
          onRefresh: reload,
          child: data.items.isEmpty
              ? ListView(children: const [
                  EmptyState(title: 'This watchlist is empty', message: 'Open any movie or show and use the bookmark button to add it.'),
                ])
              : CustomScrollView(
                  slivers: [
                    const SliverToBoxAdapter(child: SizedBox(height: 16)),
                    PosterGrid(
                      cards: [for (final i in data.items) i.card],
                      footerFor: (card) {
                        final item = data.items.firstWhere((i) => i.card.key == card.key);
                        final progress = card.mediaType == MediaType.tv && item.totalEpisodes > 0 && (item.episodesWatched ?? 0) > 0
                            ? '${item.episodesWatched}/${item.totalEpisodes} episodes'
                            : null;
                        return Row(
                          children: [
                            if (progress != null) Expanded(child: Text(progress, style: TextStyle(color: p.muted, fontSize: 12))) else const Spacer(),
                            IconButton(
                              tooltip: 'Remove ${card.name} from ${data.name}',
                              visualDensity: VisualDensity.compact,
                              icon: Icon(Icons.remove_circle_outline, color: p.muted, size: 20),
                              onPressed: () => listAction(
                                todo: 'remove ${card.name}',
                                done: 'Removed ${card.name} from ${data.name}',
                                announce: true,
                                run: () => api.toggleWatchlist(data.id, item.titleId),
                              ),
                            ),
                          ],
                        );
                      },
                    ),
                    SliverToBoxAdapter(child: SizedBox(height: 24 + MediaQuery.paddingOf(context).bottom)),
                  ],
                ),
        ),
      ),
    );
  }
}
