import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../api.dart';
import '../models.dart';
import '../router.dart';
import '../session.dart';
import '../theme.dart';
import '../widgets/actions.dart';
import '../widgets/common.dart';
import '../widgets/motion.dart';
import '../widgets/poster.dart';

/// Getting started: tap posters you've seen and score them, about 10, so Home has picks.
/// Same titles as the website's /welcome/rate.
class RateScreen extends StatelessWidget {
  const RateScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Loader<Json>(
      load: () => api.get('/starter'),
      fullPage: true,
      builder: (context, data, _) => _RateView(
        titles: TitleCard.list(data['titles']),
        alreadyScored: (data['scored'] as num?)?.toInt() ?? 0,
        goal: (data['goal'] as num?)?.toInt() ?? 10,
      ),
    );
  }
}

class _RateView extends StatefulWidget {
  const _RateView({required this.titles, required this.alreadyScored, required this.goal});
  final List<TitleCard> titles;
  final int alreadyScored;
  final int goal;

  @override
  State<_RateView> createState() => _RateViewState();
}

class _RateViewState extends State<_RateView> {
  final _scores = <int, int>{};

  int get _rated => widget.alreadyScored + _scores.length;

  Future<void> _rate(TitleCard t) async {
    final id = t.titleId;
    if (id == null) return;
    final score = await pickScore(context, current: _scores[id]);
    if (score == null || score == 0 || !mounted) return;
    // Show it at once and save in the background, so rating the next one never waits.
    final before = _scores[id];
    setState(() => _scores[id] = score);
    try {
      await api.setScore(id, score);
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => before == null ? _scores.remove(id) : _scores[id] = before);
      showMessage("Couldn't save your score for ${t.name}. ${e.message}");
    }
  }

  void _finish() {
    // Home reloads its picks with the new scores.
    session.listChanged();
    context.go('/');
  }

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final done = _rated >= widget.goal;
    return Scaffold(
      extendBody: true,
      appBar: AppBar(title: const Text('Rate a few you’ve seen')),
      body: CustomScrollView(
        slivers: [
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
              child: Text(
                'About 10 is plenty. Your scores shape the picks on Home, and each one goes on your list as watched. Skip any you haven’t seen.',
                style: TextStyle(color: p.muted, height: 1.4),
              ),
            ),
          ),
          if (widget.titles.isEmpty)
            SliverToBoxAdapter(child: EmptyState(title: "Nothing left to rate here. You're all set."))
          else
            SliverPadding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              sliver: SliverGrid(
                gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
                  maxCrossAxisExtent: 140,
                  mainAxisSpacing: 16,
                  crossAxisSpacing: 12,
                  childAspectRatio: 0.52,
                ),
                delegate: SliverChildBuilderDelegate(
                  (context, i) {
                    final t = widget.titles[i];
                    final score = _scores[t.titleId];
                    return Pressable(
                      onTap: () => _rate(t),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Stack(
                            children: [
                              AnimatedContainer(
                                duration: const Duration(milliseconds: 200),
                                decoration: BoxDecoration(
                                  borderRadius: BorderRadius.circular(14),
                                  border: Border.all(color: score != null ? p.accent : Colors.transparent, width: 3),
                                ),
                                child: PosterImage(path: t.posterPath, label: '${t.name} poster'),
                              ),
                              if (score != null)
                                Positioned(
                                  right: 8,
                                  bottom: 8,
                                  child: Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                    decoration: BoxDecoration(color: p.accent, borderRadius: BorderRadius.circular(99)),
                                    child: Text('★ $score', style: TextStyle(color: p.accentInk, fontWeight: FontWeight.w800)),
                                  ),
                                ),
                            ],
                          ),
                          const SizedBox(height: 6),
                          Text(t.name, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w700, height: 1.2)),
                          Text(score == null ? 'Tap to rate' : 'Rated', style: TextStyle(color: p.muted, fontSize: 12)),
                        ],
                      ),
                    );
                  },
                  childCount: widget.titles.length,
                ),
              ),
            ),
          const SliverToBoxAdapter(child: SizedBox(height: 120)),
        ],
      ),
      bottomNavigationBar: Glass(
        border: Border(top: BorderSide(color: p.line)),
        child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
          child: Row(
            children: [
              Expanded(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(done ? "Nice, that's enough to go on." : '$_rated of ${widget.goal} rated',
                        style: const TextStyle(fontWeight: FontWeight.w700)),
                    const SizedBox(height: 6),
                    ClipRRect(
                      borderRadius: BorderRadius.circular(99),
                      child: LinearProgressIndicator(value: (_rated / widget.goal).clamp(0.0, 1.0), minHeight: 6),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 16),
              done
                  ? FilledButton(onPressed: _finish, child: const Text('See my picks'))
                  : OutlinedButton(onPressed: _finish, child: const Text('Skip for now')),
            ],
          ),
        ),
        ),
      ),
    );
  }
}
