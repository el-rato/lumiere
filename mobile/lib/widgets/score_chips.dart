import 'package:flutter/material.dart';

import '../models.dart';
import '../theme.dart';
import 'common.dart';

/// Scores from other sites, each opening that site. Plain coloured badges rather than the
/// sites' logos (we don't have the right to use those), like the website.
String compactNumber(int n) {
  if (n >= 1000000) return '${(n / 1000000).toStringAsFixed(n >= 10000000 ? 0 : 1)}M';
  if (n >= 1000) return '${(n / 1000).toStringAsFixed(n >= 10000 ? 0 : 1)}K';
  return '$n';
}

class ScoreChips extends StatelessWidget {
  const ScoreChips({super.key, required this.detail});
  final TitleDetail detail;

  String _search(String base) => '$base${Uri.encodeComponent(detail.name)}';

  @override
  Widget build(BuildContext context) {
    final chips = <Widget>[];
    for (final r in detail.ratings) {
      final votes = r.votes != null && r.votes! > 0 ? compactNumber(r.votes!) : null;
      switch (r.source) {
        case 'imdb':
          chips.add(_Chip(
            href: detail.imdbId != null ? 'https://www.imdb.com/title/${detail.imdbId}/' : _search('https://www.imdb.com/find/?q='),
            badge: const _Box(text: 'IMDb', bg: Color(0xFFF5C518), fg: Colors.black),
            value: r.value.toStringAsFixed(1),
            scale: '/10',
            label: votes == null ? 'IMDb' : 'IMDb · $votes',
          ));
        case 'tomatoes':
          chips.add(_Chip(
            href: r.url ?? _search('https://www.rottentomatoes.com/search?search='),
            badge: _Box(text: '🍅', bg: (r.value >= 60 ? const Color(0xFFFA320A) : const Color(0xFF7FB800)).withValues(alpha: 0.15)),
            value: '${r.value.round()}%',
            label: 'RT critics',
          ));
        case 'popcorn':
          chips.add(_Chip(
            href: r.url ?? _search('https://www.rottentomatoes.com/search?search='),
            badge: _Box(text: '🍿', bg: (r.value >= 60 ? const Color(0xFFFA320A) : Colors.grey).withValues(alpha: 0.15)),
            value: '${r.value.round()}%',
            label: 'RT audience',
          ));
        case 'metacritic':
          final v = r.value.round();
          chips.add(_Chip(
            href: r.url ?? _search('https://www.metacritic.com/search/'),
            badge: _Box(
              text: '$v',
              bg: v >= 61 ? const Color(0xFF4CAF50) : v >= 40 ? const Color(0xFFFFCC33) : const Color(0xFFF44336),
              fg: v >= 40 ? Colors.black : Colors.white,
            ),
            label: 'Metascore',
          ));
        case 'letterboxd':
          chips.add(_Chip(
            href: detail.mediaType == MediaType.movie
                ? 'https://letterboxd.com/tmdb/${detail.tmdbId}/'
                : _search('https://letterboxd.com/search/'),
            badge: const _Box(text: '●●●', bg: Color(0xFF14181C), fg: Color(0xFF00E054)),
            value: r.value.toStringAsFixed(1),
            scale: '/5',
            label: votes == null ? 'Letterboxd' : 'Letterboxd · $votes',
          ));
      }
    }
    final avg = detail.tmdbAverage;
    final tmdbVotes = detail.tmdbVotes ?? 0;
    if (avg != null && tmdbVotes >= 20) {
      chips.add(_Chip(
        href: 'https://www.themoviedb.org/${detail.mediaType.name}/${detail.tmdbId}',
        badge: const _Box(text: 'TMDB', bg: Color(0xFF0D253F), fg: Color(0xFF90CEA1)),
        value: avg.toStringAsFixed(1),
        scale: '/10',
        label: 'TMDB · ${compactNumber(tmdbVotes)}',
      ));
    }
    if (chips.isEmpty) return const SizedBox.shrink();
    return Wrap(spacing: 8, runSpacing: 8, children: chips);
  }
}

class _Box extends StatelessWidget {
  const _Box({required this.text, required this.bg, this.fg});
  final String text;
  final Color bg;
  final Color? fg;

  @override
  Widget build(BuildContext context) => Container(
        constraints: const BoxConstraints(minWidth: 32, minHeight: 32),
        padding: const EdgeInsets.symmetric(horizontal: 4),
        alignment: Alignment.center,
        decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(8)),
        child: Text(text, style: TextStyle(fontSize: 11, fontWeight: FontWeight.w900, color: fg)),
      );
}

class _Chip extends StatelessWidget {
  const _Chip({required this.href, required this.badge, required this.label, this.value, this.scale});
  final String href;
  final Widget badge;
  final String label;
  final String? value;
  final String? scale;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Semantics(
      link: true,
      label: '$label ${value ?? ''}${scale ?? ''}, opens the site',
      excludeSemantics: true,
      child: Material(
        color: p.surface.withValues(alpha: 0.8),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12), side: BorderSide(color: p.line)),
        child: InkWell(
          borderRadius: BorderRadius.circular(12),
          onTap: () => openExternal(href),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(6, 6, 12, 6),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                badge,
                const SizedBox(width: 8),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (value != null)
                      Text.rich(TextSpan(children: [
                        TextSpan(text: value, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
                        if (scale != null) TextSpan(text: scale, style: TextStyle(fontSize: 12, color: p.muted, fontWeight: FontWeight.w600)),
                      ])),
                    Text(label, style: TextStyle(fontSize: 11, color: p.muted, fontWeight: FontWeight.w600)),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
