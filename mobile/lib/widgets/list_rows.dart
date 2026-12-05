import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';

import '../api.dart';
import '../models.dart';
import '../theme.dart';
import 'actions.dart';
import 'poster.dart';
import 'status.dart';

/// "Continue watching": a show in progress with a big +1 button.
class ContinueCard extends StatelessWidget {
  const ContinueCard({super.key, required this.row});
  final ListRow row;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final total = row.totalEpisodes;
    final done = total > 0 && row.episodesWatched >= total;
    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () => context.push(row.card.path),
        child: Padding(
          padding: const EdgeInsets.all(10),
          child: Row(
            children: [
              SizedBox(width: 48, child: PosterImage(path: row.card.posterPath, size: 'w185', radius: 6)),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(row.card.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w700)),
                    const SizedBox(height: 2),
                    Text(
                      total > 0 ? '${row.progressLabel} · ${row.episodesWatched} of $total' : row.progressLabel,
                      style: TextStyle(color: p.muted, fontSize: 13),
                    ),
                    const SizedBox(height: 6),
                    ClipRRect(
                      borderRadius: BorderRadius.circular(99),
                      child: LinearProgressIndicator(
                        value: total > 0 ? (row.episodesWatched / total).clamp(0, 1).toDouble() : 0,
                        minHeight: 4,
                        color: p.watching,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              PlusOneButton(titleId: row.titleId, name: row.card.name, disabled: done),
            ],
          ),
        ),
      ),
    );
  }
}

class PlusOneButton extends StatefulWidget {
  const PlusOneButton({super.key, required this.titleId, required this.name, this.disabled = false});
  final int titleId;
  final String name;
  final bool disabled;

  @override
  State<PlusOneButton> createState() => _PlusOneButtonState();
}

class _PlusOneButtonState extends State<PlusOneButton> {
  bool _busy = false;

  @override
  Widget build(BuildContext context) {
    return FilledButton(
      style: FilledButton.styleFrom(minimumSize: const Size(56, 48), padding: const EdgeInsets.symmetric(horizontal: 14)),
      onPressed: widget.disabled || _busy
          ? null
          : () async {
              HapticFeedback.lightImpact();
              setState(() => _busy = true);
              await listAction(
                todo: 'mark the next episode of ${widget.name} watched',
                done: 'Marked the next episode of ${widget.name} watched',
                run: () => api.addEpisode(widget.titleId),
              );
              if (mounted) setState(() => _busy = false);
            },
      child: _busy
          ? const SizedBox.square(dimension: 18, child: CircularProgressIndicator(strokeWidth: 2))
          : Semantics(label: 'Plus one episode', child: const Text('+1', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800))),
    );
  }
}

/// A row in My List: poster, name, status, score and progress, all editable in place.
class ListRowTile extends StatelessWidget {
  const ListRowTile({super.key, required this.row});
  final ListRow row;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final type = row.card.mediaType;
    final total = row.totalEpisodes;
    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () => context.push(row.card.path),
        child: Padding(
          padding: const EdgeInsets.all(10),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              SizedBox(width: 64, child: PosterImage(path: row.card.posterPath, size: 'w185', radius: 8)),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(row.card.name, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
                    Text('${row.card.year ?? 'TBA'} · ${type.label}', style: TextStyle(color: p.muted, fontSize: 13)),
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        _SmallButton(
                          onPressed: () async {
                            final choice = await pickStatus(context, mediaType: type, current: row.status, title: row.card.name);
                            if (choice == null) return;
                            final s = choice.status;
                            await listAction(
                              todo: 'update ${row.card.name}',
                              done: s == null ? 'Removed ${row.card.name}' : 'Moved ${row.card.name} to ${s.label(type)}',
                              announce: true,
                              run: () => s == null ? api.removeFromList(row.titleId) : api.setStatus(row.titleId, s),
                            );
                          },
                          child: StatusBadge(status: row.status, mediaType: type),
                        ),
                        _SmallButton(
                          onPressed: () async {
                            final score = await pickScore(context, current: row.score);
                            if (score == null) return;
                            await listAction(
                              todo: 'score ${row.card.name}',
                              done: 'Saved your score',
                              run: () => api.setScore(row.titleId, score == 0 ? null : score),
                            );
                          },
                          child: Text(row.score == null ? '☆ Score' : '★ ${row.score}',
                              style: TextStyle(fontWeight: FontWeight.w700, color: row.score == null ? p.muted : p.text)),
                        ),
                      ],
                    ),
                    if (type == MediaType.tv) ...[
                      const SizedBox(height: 8),
                      Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(total > 0 ? '${row.progressLabel} · ${row.episodesWatched}/$total' : row.progressLabel,
                                    style: TextStyle(color: p.muted, fontSize: 13)),
                                const SizedBox(height: 4),
                                ClipRRect(
                                  borderRadius: BorderRadius.circular(99),
                                  child: LinearProgressIndicator(
                                    value: total > 0 ? (row.episodesWatched / total).clamp(0, 1).toDouble() : 0,
                                    minHeight: 4,
                                    color: row.status.color(context),
                                  ),
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(width: 8),
                          PlusOneButton(
                            titleId: row.titleId,
                            name: row.card.name,
                            disabled: total > 0 && row.episodesWatched >= total,
                          ),
                        ],
                      ),
                    ],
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

class _SmallButton extends StatelessWidget {
  const _SmallButton({required this.onPressed, required this.child});
  final VoidCallback onPressed;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Material(
      color: p.surface2,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
      child: InkWell(
        borderRadius: BorderRadius.circular(10),
        onTap: onPressed,
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 40),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
            child: Row(mainAxisSize: MainAxisSize.min, children: [child, const SizedBox(width: 2), Icon(Icons.expand_more, size: 18, color: p.muted)]),
          ),
        ),
      ),
    );
  }
}
