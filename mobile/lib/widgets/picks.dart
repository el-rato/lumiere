import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';

import '../api.dart';
import '../models.dart';
import '../session.dart';
import '../theme.dart';
import 'actions.dart';
import 'common.dart';
import 'poster.dart';

/// Home's personal rows (signed in only): What to watch tonight (new picks mixed with Plan to Watch
/// and watchlists) and Because you liked X.
/// Loaded on their own after the rest of Home, since working them out can take a moment.
class PicksSection extends StatefulWidget {
  const PicksSection({super.key});

  @override
  State<PicksSection> createState() => _PicksSectionState();
}

class _PicksSectionState extends State<PicksSection> {
  Picks? _picks;
  bool _failed = false;
  int _gen = 0;

  @override
  void initState() {
    super.initState();
    session.listChanges.addListener(_load);
    _load();
  }

  @override
  void dispose() {
    session.listChanges.removeListener(_load);
    super.dispose();
  }

  Future<void> _load() async {
    if (!session.signedIn) return;
    final gen = ++_gen;
    try {
      final picks = await api.picks();
      if (mounted && gen == _gen) setState(() => (_picks = picks, _failed = false));
    } catch (_) {
      if (mounted && gen == _gen) setState(() => _failed = true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final picks = _picks;
    if (!session.signedIn || _failed) return const SizedBox.shrink();
    if (picks == null) return const _PicksLoading();
    if (picks.needsRatings) return const _RateCard();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (picks.watchTonight.isNotEmpty)
          PickRail(title: 'What to watch tonight', picks: picks.watchTonight)
        else ...[
          if (picks.tonight.isNotEmpty) PickRail(title: 'What to watch tonight', picks: picks.tonight, feedback: false),
          PickRail(title: 'For you', picks: picks.forYou),
        ],
        for (final b in picks.because)
          PickRail(title: 'Because you liked ${b.seed.name}', picks: b.items, showReason: false, onTitle: () => context.push(b.seed.path)),
      ],
    );
  }
}

class _PicksLoading extends StatelessWidget {
  const _PicksLoading();

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 28, 16, 0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('What to watch tonight', style: Theme.of(context).textTheme.titleLarge),
          const SizedBox(height: 12),
          Text('Picking titles for you…', style: TextStyle(color: context.palette.muted)),
        ],
      ),
    );
  }
}

/// No picks yet: ask for a few ratings.
class _RateCard extends StatelessWidget {
  const _RateCard();

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 24, 16, 0),
      child: Container(
        padding: const EdgeInsets.all(18),
        decoration: BoxDecoration(color: p.surface, borderRadius: BorderRadius.circular(18), border: Border.all(color: p.line)),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Get picks made for you', style: Theme.of(context).textTheme.titleMedium),
            const SizedBox(height: 4),
            Text(
              "Score a few movies and shows you've watched and liked. Pick from our quick list, or search for your own "
              "favorites and score them on their page. Picks show up here as soon as you've liked one.",
              style: TextStyle(color: p.muted, height: 1.4),
            ),
            const SizedBox(height: 14),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                FilledButton(onPressed: () => context.push('/rate'), child: const Text('Rate a few titles')),
                OutlinedButton(onPressed: () => context.go('/search'), child: const Text('Search')),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

/// A row of picks, each with its reason under the poster and a ⋯ for feedback.
class PickRail extends StatelessWidget {
  const PickRail({super.key, required this.title, required this.picks, this.feedback = true, this.showReason = true, this.onTitle});
  final String title;
  final List<Pick> picks;
  final bool feedback;
  final bool showReason;
  final VoidCallback? onTitle;

  @override
  Widget build(BuildContext context) {
    if (picks.isEmpty) return const SizedBox.shrink();
    final p = context.palette;
    const width = 124.0;
    final scale = MediaQuery.textScalerOf(context).scale(1).clamp(1.0, 1.6);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 28, 8, 0),
          child: onTitle == null
              ? SectionHeader(title: title)
              : InkWell(onTap: onTitle, borderRadius: BorderRadius.circular(8), child: SectionHeader(title: title)),
        ),
        SizedBox(
          height: width * 1.5 + 12 + (showReason ? 112 : 76) * scale,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            itemCount: picks.length,
            separatorBuilder: (_, _) => const SizedBox(width: 12),
            itemBuilder: (context, i) {
              final pick = picks[i];
              return SizedBox(
                width: width,
                child: PosterCard(
                  card: pick.card,
                  footer: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(
                        child: showReason
                            ? Padding(
                                padding: const EdgeInsets.only(top: 4),
                                child: Text(pick.reason, maxLines: 2, overflow: TextOverflow.ellipsis, style: TextStyle(color: p.muted, fontSize: 12, height: 1.25)),
                              )
                            : const SizedBox.shrink(),
                      ),
                      if (feedback && pick.fresh)
                        SizedBox(
                          width: 32,
                          height: 32,
                          child: IconButton(
                            padding: EdgeInsets.zero,
                            iconSize: 20,
                            tooltip: 'More options for ${pick.card.name}',
                            icon: Icon(Icons.more_horiz, color: p.muted),
                            onPressed: () => _feedbackSheet(context, pick),
                          ),
                        ),
                    ],
                  ),
                ),
              );
            },
          ),
        ),
      ],
    );
  }
}

Future<void> _feedbackSheet(BuildContext context, Pick pick) async {
  HapticFeedback.selectionClick();
  final action = await showModalBottomSheet<String>(
    context: context,
    builder: (context) => SafeArea(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(24, 0, 24, 4),
            child: Text(pick.card.name, style: Theme.of(context).textTheme.titleLarge, maxLines: 2, overflow: TextOverflow.ellipsis),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(24, 0, 24, 8),
            child: Text(pick.reason, style: TextStyle(color: context.palette.muted)),
          ),
          ListTile(
            leading: const Icon(Icons.thumb_up_outlined),
            title: const Text('More like this'),
            onTap: () => Navigator.pop(context, 'more_like_this'),
          ),
          ListTile(
            leading: const Icon(Icons.visibility_outlined),
            title: const Text('Already seen it'),
            onTap: () => Navigator.pop(context, 'already_seen'),
          ),
          ListTile(
            leading: const Icon(Icons.block),
            title: const Text('Not interested'),
            onTap: () => Navigator.pop(context, 'not_interested'),
          ),
          const SizedBox(height: 8),
        ],
      ),
    ),
  );
  if (action == null) return;
  await listAction(
    todo: 'update your picks',
    done: switch (action) {
      'more_like_this' => "Got it. You'll see more like ${pick.card.name}.",
      'already_seen' => "Got it. We won't suggest ${pick.card.name} again.",
      _ => "Got it. We won't suggest ${pick.card.name} again.",
    },
    announce: true,
    run: () => api.recFeedback(pick.titleId, action),
  );
}
