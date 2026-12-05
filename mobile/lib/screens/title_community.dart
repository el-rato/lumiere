import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../api.dart';
import '../models.dart';
import '../router.dart';
import '../session.dart';
import '../theme.dart';
import '../widgets/actions.dart';
import '../widgets/common.dart';
import '../widgets/status.dart';

/// Title page extras that are about you or other people: favorite, private notes,
/// how many people have it on their list, and short reviews. Same rules as the website.

/// Favorite and notes, under the description. Notes only once the title is on your list.
class EntryExtras extends StatelessWidget {
  const EntryExtras({super.key, required this.detail});
  final TitleDetail detail;

  @override
  Widget build(BuildContext context) {
    final d = detail;
    final p = context.palette;
    final entry = d.entry;
    final favorite = entry?.favorite ?? false;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            FilterChip(
              avatar: Icon(favorite ? Icons.favorite : Icons.favorite_border, size: 18, color: favorite ? p.accent : p.muted),
              label: Text(favorite ? 'Favorite' : 'Add to favorites'),
              selected: favorite,
              showCheckmark: false,
              onSelected: (on) => listAction(
                todo: 'add ${d.name} to your favorites',
                done: on ? 'Added ${d.name} to your favorites' : 'Removed ${d.name} from your favorites',
                announce: true,
                run: () => api.setFavorite(d.id, on),
              ),
            ),
          ],
        ),
        if (entry != null) ...[
          const SizedBox(height: 10),
          Material(
            color: Colors.transparent,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14), side: BorderSide(color: p.line)),
            child: InkWell(
              borderRadius: BorderRadius.circular(14),
              onTap: () => _editNotes(context, d),
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Icon(Icons.edit_note, color: p.muted),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        entry.notes ?? 'Add a private note',
                        maxLines: 3,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(color: entry.notes == null ? p.muted : p.text, height: 1.4),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ],
    );
  }
}

Future<void> _editNotes(BuildContext context, TitleDetail d) async {
  final text = await askLongText(
    context,
    title: 'Your notes',
    help: 'Only you can see these.',
    initial: d.entry?.notes ?? '',
    maxLength: 2000,
    action: 'Save note',
  );
  if (text == null) return;
  await listAction(todo: 'save a note on ${d.name}', done: 'Note saved', announce: true, run: () => api.setNotes(d.id, text));
}

/// The Reviews tab: who has it on their list, then reviews.
class ReviewsTab extends StatelessWidget {
  const ReviewsTab({super.key, required this.detail});
  final TitleDetail detail;

  @override
  Widget build(BuildContext context) {
    final d = detail;
    final p = context.palette;
    final mine = d.reviews.where((r) => r.mine).firstOrNull;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (d.breakdown != null) _Breakdown(breakdown: d.breakdown!, mediaType: d.mediaType),
          const SizedBox(height: 20),
          Text('Reviews', style: Theme.of(context).textTheme.titleLarge),
          const SizedBox(height: 10),
          Align(
            alignment: Alignment.centerLeft,
            child: FilledButton.tonalIcon(
              icon: Icon(mine == null ? Icons.rate_review_outlined : Icons.edit_outlined),
              label: Text(mine == null ? 'Write a review' : 'Edit your review'),
              onPressed: () => _writeReview(context, d, mine),
            ),
          ),
          const SizedBox(height: 12),
          if (d.reviews.isEmpty)
            Text('No reviews yet. Say a few words about it.', style: TextStyle(color: p.muted))
          else
            for (final r in d.reviews) _ReviewCard(review: r, mediaType: d.mediaType),
        ],
      ),
    );
  }
}

Future<void> _writeReview(BuildContext context, TitleDetail d, Review? mine) async {
  if (session.signedIn && session.me?.username == null) {
    showMessage('Pick a username first (Settings).');
    return;
  }
  final text = await askLongText(
    context,
    title: mine == null ? 'What did you think of ${d.name}?' : 'Your review',
    hint: 'A few sentences, no spoilers please.',
    help: 'Shown under your username, unless your profile is private.',
    initial: mine?.body ?? '',
    maxLength: 500,
    minLength: 10,
    action: mine == null ? 'Post review' : 'Save review',
  );
  if (text == null) return;
  await listAction(
    todo: 'post your review of ${d.name}',
    done: mine == null ? 'Review posted' : 'Review saved',
    announce: true,
    run: () => api.saveReview(d.id, text),
  );
}

class _Breakdown extends StatelessWidget {
  const _Breakdown({required this.breakdown, required this.mediaType});
  final StatusBreakdown breakdown;
  final MediaType mediaType;

  @override
  Widget build(BuildContext context) {
    final b = breakdown;
    final p = context.palette;
    final statuses = ListStatus.forType(mediaType);
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(color: p.surface, borderRadius: BorderRadius.circular(18), border: Border.all(color: p.line)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text.rich(TextSpan(children: [
            TextSpan(text: '${b.total} ', style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w900)),
            TextSpan(
              text: b.total == 1 ? 'person has this on their list' : 'people have this on their list',
              style: TextStyle(color: p.muted),
            ),
          ])),
          if (b.total > 0) ...[
            const SizedBox(height: 10),
            ClipRRect(
              borderRadius: BorderRadius.circular(99),
              child: SizedBox(
                height: 10,
                child: Row(children: [
                  for (final s in statuses)
                    if ((b.counts[s] ?? 0) > 0) Expanded(flex: b.counts[s]!, child: ColoredBox(color: s.color(context))),
                ]),
              ),
            ),
            const SizedBox(height: 10),
            Wrap(
              spacing: 14,
              runSpacing: 6,
              children: [
                for (final s in statuses)
                  Row(mainAxisSize: MainAxisSize.min, children: [
                    Icon(s.icon, size: 14, color: s.color(context)),
                    const SizedBox(width: 4),
                    Text('${s.label(mediaType)} ', style: TextStyle(color: p.muted, fontSize: 13)),
                    Text('${b.counts[s] ?? 0}', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13)),
                  ]),
              ],
            ),
            if (b.meanScore != null) ...[
              const SizedBox(height: 10),
              Text('Average score here: ★ ${b.meanScore} from ${b.scored} rating${b.scored == 1 ? '' : 's'}',
                  style: TextStyle(color: p.muted, fontSize: 13)),
            ],
          ],
        ],
      ),
    );
  }
}

class _ReviewCard extends StatelessWidget {
  const _ReviewCard({required this.review, required this.mediaType});
  final Review review;
  final MediaType mediaType;

  @override
  Widget build(BuildContext context) {
    final r = review;
    final p = context.palette;
    final date = r.createdAt == null ? '' : MaterialLocalizations.of(context).formatMediumDate(r.createdAt!.toLocal());
    return Card(
      margin: const EdgeInsets.only(bottom: 10),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(14, 12, 8, 6),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                InkWell(
                  borderRadius: BorderRadius.circular(99),
                  onTap: () => context.push('/u/${r.username}'),
                  child: Row(mainAxisSize: MainAxisSize.min, children: [
                    Avatar(url: r.avatarUrl, name: r.username, size: 32),
                    const SizedBox(width: 8),
                    Text(r.username, style: const TextStyle(fontWeight: FontWeight.w700)),
                  ]),
                ),
                if (r.status != null) ...[
                  const SizedBox(width: 8),
                  Icon(r.status!.icon, size: 13, color: r.status!.color(context)),
                ],
                const Spacer(),
                if (r.score != null)
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: Text('★ ${r.score}', style: const TextStyle(fontWeight: FontWeight.w800)),
                  ),
              ],
            ),
            const SizedBox(height: 8),
            Padding(
              padding: const EdgeInsets.only(right: 6),
              child: Text(r.body, style: const TextStyle(height: 1.45)),
            ),
            Row(
              children: [
                Text([date, if (r.edited) 'edited'].join(' · '), style: TextStyle(color: p.muted, fontSize: 12)),
                const Spacer(),
                if (r.mine)
                  TextButton(
                    onPressed: () async {
                      if (!await confirm(context, title: 'Delete your review?')) return;
                      await listAction(todo: 'delete your review', done: 'Review deleted', announce: true, run: () => api.deleteReview(r.id));
                    },
                    child: const Text('Delete'),
                  )
                else
                  TextButton.icon(
                    style: TextButton.styleFrom(foregroundColor: r.votedHelpful ? p.accent : p.muted),
                    icon: Icon(r.votedHelpful ? Icons.thumb_up : Icons.thumb_up_outlined, size: 16),
                    label: Text(r.helpfulCount > 0 ? 'Helpful · ${r.helpfulCount}' : 'Helpful'),
                    onPressed: () => listAction(
                      todo: 'mark a review helpful',
                      done: 'Thanks',
                      run: () => api.voteHelpful(r.id, !r.votedHelpful),
                    ),
                  ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
