import 'dart:async';

import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../models.dart';
import '../theme.dart';
import 'actions.dart';
import 'common.dart';
import 'list_rows.dart';
import 'motion.dart';
import 'poster.dart';
import 'status.dart';

/// The app's "cinematic" pieces: artwork first, on the black base. App only; the website keeps its own look.

/// A full-colour backdrop that fades into the page at the bottom (and darkens under the status bar).
class Backdrop extends StatelessWidget {
  const Backdrop({super.key, required this.path, this.size = 'w1280', this.alignment = const Alignment(0, -0.3), this.fallbackPoster});
  final String? path;
  final String size;
  final Alignment alignment;

  /// Shown, cropped, when there's no backdrop.
  final String? fallbackPoster;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final url = tmdbImage(path, size) ?? tmdbImage(fallbackPoster, 'w780');
    return Stack(
      fit: StackFit.expand,
      children: [
        ColoredBox(color: p.surface2),
        if (url != null)
          CachedNetworkImage(
            imageUrl: url,
            fit: BoxFit.cover,
            alignment: path == null ? const Alignment(0, -0.6) : alignment,
            fadeInDuration: const Duration(milliseconds: 250),
            errorWidget: (_, _, _) => const SizedBox.shrink(),
          ),
        // Always dark at the top (status bar, top buttons) and the page colour at the bottom.
        DecoratedBox(
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter,
              stops: const [0, 0.25, 0.55, 1],
              colors: [Colors.black.withValues(alpha: 0.55), Colors.transparent, p.bg.withValues(alpha: 0.35), p.bg],
            ),
          ),
        ),
      ],
    );
  }
}

/// Home's rotating banner: big artwork for a few titles, moving on by itself every few seconds.
/// Stops while touched, when the tab isn't showing, and when the phone asks for less motion.
class HeroCarousel extends StatefulWidget {
  const HeroCarousel({super.key, required this.cards, required this.height, this.label = 'Trending'});
  final List<TitleCard> cards;
  final double height;
  final String label;

  @override
  State<HeroCarousel> createState() => _HeroCarouselState();
}

class _HeroCarouselState extends State<HeroCarousel> {
  static const _interval = Duration(seconds: 6);
  // Starts in the middle of a long run of pages, so swiping back from the first one wraps around.
  late final int _start = widget.cards.length * 500;
  late final PageController _controller = PageController(initialPage: _start);
  Timer? _timer;
  int _page = 0;
  bool _held = false;
  bool _canMove = true;

  @override
  void initState() {
    super.initState();
    _restart();
  }

  @override
  void dispose() {
    _timer?.cancel();
    _controller.dispose();
    super.dispose();
  }

  void _restart() {
    _timer?.cancel();
    if (widget.cards.length < 2) return;
    _timer = Timer.periodic(_interval, (_) {
      if (!mounted || _held || !_canMove || !_controller.hasClients) return;
      _controller.nextPage(duration: const Duration(milliseconds: 700), curve: Curves.easeInOutCubic);
    });
  }

  @override
  Widget build(BuildContext context) {
    // Re-read every build: TickerMode is off when another tab or screen covers Home.
    _canMove = TickerMode.valuesOf(context).enabled && !MediaQuery.disableAnimationsOf(context);
    final n = widget.cards.length;
    return SizedBox(
      height: widget.height,
      child: Stack(
        children: [
          Listener(
            onPointerDown: (_) => _held = true,
            onPointerUp: (_) {
              _held = false;
              _restart();
            },
            onPointerCancel: (_) {
              _held = false;
              _restart();
            },
            child: PageView.builder(
              controller: _controller,
              itemCount: n == 1 ? 1 : null,
              onPageChanged: (i) => setState(() => _page = (i - _start) % n),
              itemBuilder: (context, i) {
                final index = n == 1 ? 0 : (i - _start) % n;
                return _HeroPage(card: widget.cards[index], label: '${widget.label} · #${index + 1}');
              },
            ),
          ),
          if (n > 1)
            Positioned(
              left: 0,
              right: 0,
              bottom: 4,
              child: ExcludeSemantics(
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    for (var i = 0; i < n; i++)
                      AnimatedContainer(
                        duration: const Duration(milliseconds: 250),
                        margin: const EdgeInsets.symmetric(horizontal: 3),
                        width: i == _page ? 18 : 6,
                        height: 6,
                        decoration: BoxDecoration(
                          color: i == _page ? context.palette.text : context.palette.muted.withValues(alpha: 0.5),
                          borderRadius: BorderRadius.circular(99),
                        ),
                      ),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _HeroPage extends StatelessWidget {
  const _HeroPage({required this.card, required this.label});
  final TitleCard card;
  final String label;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final vote = card.voteAverage;
    final entry = card.entry;
    return GestureDetector(
      onTap: () => context.push(card.path),
      child: Stack(
        fit: StackFit.expand,
        children: [
          Backdrop(path: card.backdropPath, fallbackPoster: card.posterPath),
          Positioned(
            left: 20,
            right: 20,
            bottom: 28,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  label.toUpperCase(),
                  style: TextStyle(color: p.text.withValues(alpha: 0.85), fontSize: 12, fontWeight: FontWeight.w800, letterSpacing: 1.6),
                ),
                const SizedBox(height: 6),
                Text(
                  card.name,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: Theme.of(context).textTheme.headlineLarge?.copyWith(
                    fontWeight: FontWeight.w900,
                    height: 1.05,
                    letterSpacing: -0.8,
                    shadows: const [Shadow(blurRadius: 16, color: Colors.black54)],
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  [
                    card.year?.toString() ?? 'TBA',
                    card.mediaType == MediaType.movie ? 'Movie' : 'TV series',
                    if (vote != null && vote > 0) '★ ${vote.toStringAsFixed(1)}',
                  ].join('  ·  '),
                  style: TextStyle(color: p.text.withValues(alpha: 0.85), fontWeight: FontWeight.w600),
                ),
                const SizedBox(height: 14),
                Row(
                  children: [
                    FilledButton.icon(
                      onPressed: () => context.push(card.path),
                      icon: const Icon(Icons.info_outline, size: 20),
                      label: const Text('Details'),
                    ),
                    const SizedBox(width: 10),
                    entry == null
                        ? _GlassButton(icon: Icons.add, label: 'My List', onPressed: () => quickStatusFromCard(context, card))
                        : _GlassButton(
                            icon: entry.status.icon,
                            label: entry.status.label(card.mediaType),
                            color: entry.status.color(context),
                            onPressed: () => quickStatusFromCard(context, card),
                          ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// A see-through button for use over artwork.
class _GlassButton extends StatelessWidget {
  const _GlassButton({required this.icon, required this.label, required this.onPressed, this.color});
  final IconData icon;
  final String label;
  final VoidCallback onPressed;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    return OutlinedButton.icon(
      onPressed: onPressed,
      style: OutlinedButton.styleFrom(
        backgroundColor: Colors.black.withValues(alpha: 0.35),
        foregroundColor: Colors.white,
        side: BorderSide(color: Colors.white.withValues(alpha: 0.35)),
      ),
      icon: Icon(icon, size: 20, color: color),
      label: Text(label),
    );
  }
}

/// A sideways-scrolling row of posters under a section title.
class PosterRail extends StatelessWidget {
  const PosterRail({super.key, required this.title, required this.cards, this.onMore, this.ranked = false});
  final String title;
  final List<TitleCard> cards;
  final VoidCallback? onMore;

  /// Big rank numbers beside each poster (a Top 10).
  final bool ranked;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    const width = 124.0;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 28, 8, 0),
          child: SectionHeader(title: title, onMore: onMore),
        ),
        if (cards.isEmpty)
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: Text("Couldn't load this right now.", style: TextStyle(color: p.muted)),
          )
        else
          SizedBox(
            // Poster, then up to two lines of name and the year, allowing for larger text settings.
            height: width * 1.5 + 12 + 70 * MediaQuery.textScalerOf(context).scale(1).clamp(1.0, 1.6),
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              itemCount: cards.length,
              separatorBuilder: (_, _) => SizedBox(width: ranked ? 4 : 12),
              itemBuilder: (context, i) => ranked
                  ? _RankedPoster(rank: i + 1, card: cards[i], width: width)
                  : SizedBox(
                      width: width,
                      child: PosterCard(card: cards[i]),
                    ),
            ),
          ),
      ],
    );
  }
}

class _RankedPoster extends StatelessWidget {
  const _RankedPoster({required this.rank, required this.card, required this.width});
  final int rank;
  final TitleCard card;
  final double width;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return SizedBox(
      width: width + 44,
      child: Stack(
        children: [
          // The number sits behind the poster's lower left corner, outlined so the art shows through.
          Positioned(
            left: 0,
            top: width * 1.5 - 92,
            child: ExcludeSemantics(
              child: Text(
                '$rank',
                style: TextStyle(
                  fontSize: 110,
                  height: 1,
                  fontWeight: FontWeight.w900,
                  letterSpacing: -8,
                  foreground: Paint()
                    ..style = PaintingStyle.stroke
                    ..strokeWidth = 3
                    ..color = p.muted,
                ),
              ),
            ),
          ),
          Positioned(
            left: 44,
            top: 0,
            width: width,
            child: Semantics(
              label: 'Number $rank',
              child: PosterCard(card: card),
            ),
          ),
        ],
      ),
    );
  }
}

/// "Continue watching": wide artwork cards with progress and a +1 button, side by side.
class ContinueRail extends StatelessWidget {
  const ContinueRail({super.key, required this.rows, this.onMore});
  final List<ListRow> rows;
  final VoidCallback? onMore;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 28, 8, 0),
          child: SectionHeader(title: 'Continue watching', onMore: onMore),
        ),
        if (rows.isEmpty)
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: Text(
              'Nothing in progress. Mark a show as Watching and it shows up here with a +1 button.',
              style: TextStyle(color: p.muted),
            ),
          )
        else
          SizedBox(
            height: 176,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              itemCount: rows.length,
              separatorBuilder: (_, _) => const SizedBox(width: 12),
              itemBuilder: (context, i) => _ContinueTile(row: rows[i]),
            ),
          ),
      ],
    );
  }
}

class _ContinueTile extends StatelessWidget {
  const _ContinueTile({required this.row});
  final ListRow row;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final total = row.totalEpisodes;
    final done = total > 0 && row.episodesWatched >= total;
    return SizedBox(
      width: 290,
      child: Material(
        color: p.surface,
        clipBehavior: Clip.antiAlias,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        child: Pressable(
          radius: 16,
          onTap: () => context.push(row.card.path),
          child: Stack(
            fit: StackFit.expand,
            children: [
              Backdrop(path: row.card.backdropPath, size: 'w780', fallbackPoster: row.card.posterPath),
              Positioned(
                left: 14,
                right: 14,
                bottom: 12,
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            row.card.name,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              fontWeight: FontWeight.w800,
                              fontSize: 17,
                              shadows: [Shadow(blurRadius: 8, color: Colors.black54)],
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            total > 0 ? '${row.progressLabel} · ${row.episodesWatched} of $total' : row.progressLabel,
                            style: TextStyle(color: p.text.withValues(alpha: 0.85), fontSize: 13, fontWeight: FontWeight.w600),
                          ),
                          const SizedBox(height: 8),
                          ClipRRect(
                            borderRadius: BorderRadius.circular(99),
                            child: LinearProgressIndicator(
                              value: total > 0 ? (row.episodesWatched / total).clamp(0, 1).toDouble() : 0,
                              minHeight: 4,
                              color: p.watching,
                              backgroundColor: Colors.white.withValues(alpha: 0.2),
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 12),
                    PlusOneButton(titleId: row.titleId, name: row.card.name, disabled: done),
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
