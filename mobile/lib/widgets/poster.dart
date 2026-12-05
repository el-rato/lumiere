import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../models.dart';
import '../theme.dart';
import 'actions.dart';
import 'common.dart';
import 'motion.dart';
import 'status.dart';

class PosterImage extends StatelessWidget {
  const PosterImage({super.key, required this.path, this.size = 'w342', this.radius = 12, this.label});
  final String? path;
  final String size;
  final double radius;
  final String? label;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final url = tmdbImage(path, size);
    return Semantics(
      label: label,
      image: label != null,
      child: DecoratedBox(
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(radius),
          boxShadow: radius >= 10 ? const [BoxShadow(color: Color(0x66000000), blurRadius: 12, offset: Offset(0, 6))] : null,
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(radius),
          child: AspectRatio(
            aspectRatio: 2 / 3,
            child: DecoratedBox(
              decoration: BoxDecoration(color: p.surface2),
              child: url == null
                  ? Center(child: Icon(Icons.movie_outlined, color: p.muted))
                  : CachedNetworkImage(
                      imageUrl: url,
                      fit: BoxFit.cover,
                      fadeInDuration: const Duration(milliseconds: 150),
                      errorWidget: (_, _, _) => Center(child: Icon(Icons.movie_outlined, color: p.muted)),
                    ),
            ),
          ),
        ),
      ),
    );
  }
}

/// A poster with your status and score as a badge. Tap opens the title; long-press sets a status.
class PosterCard extends StatelessWidget {
  const PosterCard({super.key, required this.card, this.footer, this.showEntry = true});
  final TitleCard card;
  final Widget? footer;
  final bool showEntry;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final entry = card.entry;
    return Pressable(
      onTap: () => context.push(card.path),
      onLongPress: () => quickStatusFromCard(context, card),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Stack(
            children: [
              PosterImage(path: card.posterPath, label: '${card.name} poster'),
              if (showEntry && entry != null)
                Positioned(
                  left: 6,
                  bottom: 6,
                  child: Row(
                    children: [
                      StatusBadge(status: entry.status, mediaType: card.mediaType, solid: true, compact: true),
                      if (entry.score != null) ...[
                        const SizedBox(width: 4),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                          decoration: BoxDecoration(color: Colors.black.withValues(alpha: 0.8), borderRadius: BorderRadius.circular(999)),
                          child: Text(
                            '★ ${entry.score}',
                            style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w700),
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            card.name,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(fontWeight: FontWeight.w700, height: 1.2),
          ),
          const SizedBox(height: 2),
          Text([card.year?.toString() ?? 'TBA', card.mediaType.label].join(' · '), style: TextStyle(color: p.muted, fontSize: 13)),
          ?footer,
        ],
      ),
    );
  }
}

/// Poster grid as a sliver: 3 across on a phone, more on wider screens.
class PosterGrid extends StatelessWidget {
  const PosterGrid({super.key, required this.cards, this.footerFor});
  final List<TitleCard> cards;
  final Widget? Function(TitleCard)? footerFor;

  @override
  Widget build(BuildContext context) {
    return SliverPadding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      sliver: SliverGrid(
        gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
          maxCrossAxisExtent: 160,
          mainAxisSpacing: 16,
          crossAxisSpacing: 12,
          childAspectRatio: 0.48,
        ),
        delegate: SliverChildBuilderDelegate(
          (context, i) => PosterCard(card: cards[i], footer: footerFor?.call(cards[i])),
          childCount: cards.length,
        ),
      ),
    );
  }
}

/// A sideways-scrolling row of posters.
class PosterRow extends StatelessWidget {
  const PosterRow({super.key, required this.cards});
  final List<TitleCard> cards;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 250,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 16),
        itemCount: cards.length,
        separatorBuilder: (_, _) => const SizedBox(width: 12),
        itemBuilder: (context, i) => SizedBox(width: 120, child: PosterCard(card: cards[i])),
      ),
    );
  }
}

class RankNumber extends StatelessWidget {
  const RankNumber({super.key, required this.rank, this.large = false});
  final int rank;
  final bool large;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return SizedBox(
      width: large ? 40 : 28,
      child: Text(
        '$rank',
        textAlign: TextAlign.center,
        style: TextStyle(
          fontSize: large ? 22 : 16,
          fontWeight: FontWeight.w900,
          color: rank <= 3 ? p.text : p.muted,
          fontFeatures: const [FontFeature.tabularFigures()],
        ),
      ),
    );
  }
}

/// One line of a short ranked list (Home): rank, small poster, name, year and score.
class RankedLine extends StatelessWidget {
  const RankedLine({super.key, required this.rank, required this.card});
  final int rank;
  final TitleCard card;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final vote = card.voteAverage;
    return InkWell(
      borderRadius: BorderRadius.circular(10),
      onTap: () => context.push(card.path),
      onLongPress: () => quickStatusFromCard(context, card),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 4),
        child: Row(
          children: [
            RankNumber(rank: rank),
            const SizedBox(width: 8),
            SizedBox(
              width: 40,
              child: PosterImage(path: card.posterPath, size: 'w185', radius: 6),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    card.name,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                  Text('${card.year ?? 'TBA'} · ${card.mediaType.label}', style: TextStyle(color: p.muted, fontSize: 13)),
                ],
              ),
            ),
            if (card.entry != null) ...[
              StatusBadge(status: card.entry!.status, mediaType: card.mediaType, compact: true),
              const SizedBox(width: 8),
            ],
            if (vote != null && vote > 0)
              Text(
                '★ ${vote.toStringAsFixed(1)}',
                style: TextStyle(color: p.muted, fontSize: 13, fontFeatures: const [FontFeature.tabularFigures()]),
              ),
          ],
        ),
      ),
    );
  }
}
