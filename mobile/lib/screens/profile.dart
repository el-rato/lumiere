import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';

import '../api.dart';
import '../session.dart';
import '../models.dart';
import '../theme.dart';
import '../widgets/cinematic.dart';
import '../widgets/common.dart';
import '../widgets/poster.dart';
import '../widgets/status.dart';

/// "Profile": your own profile, or sign-in / the username step first.
class MyProfileScreen extends StatelessWidget {
  const MyProfileScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: session,
      builder: (context, _) {
        final me = session.me;
        if (!session.signedIn) {
          return Scaffold(
            appBar: AppBar(title: const Text('Profile')),
            body: EmptyState(
              title: 'Sign in to see your profile',
              action: FilledButton(onPressed: () => context.push('/sign-in'), child: const Text('Sign in')),
            ),
          );
        }
        if (me == null) return Scaffold(appBar: AppBar(), body: const Center(child: CircularProgressIndicator()));
        if (me.username == null) {
          WidgetsBinding.instance.addPostFrameCallback((_) => context.go('/welcome'));
          return const Scaffold(body: SizedBox.shrink());
        }
        return ProfileScreen(username: me.username!);
      },
    );
  }
}

const _months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key, required this.username});
  final String username;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Loader<UserProfile>(
      key: ValueKey(username),
      load: () async => UserProfile(await api.get('/users/${Uri.encodeComponent(username)}')),
      reloadOn: [session.listChanges, session],
      fullPage: true,
      builder: (context, u, reload) {
        final banner = u.bannerUrl ?? tmdbImage(u.backdropPath, 'w1280');
        final stats = u.stats;
        final joined = u.createdAt == null
            ? null
            : 'Joined ${_months[u.createdAt!.month - 1]} ${u.createdAt!.year}${u.visibility == 'private' ? ' · Private profile' : ''}';
        return Scaffold(
          body: RefreshIndicator(
            onRefresh: reload,
            child: CustomScrollView(
              slivers: [
                SliverAppBar(
                  pinned: true,
                  stretch: true,
                  expandedHeight: 210,
                  backgroundColor: p.bg,
                  foregroundColor: Colors.white,
                  systemOverlayStyle: SystemUiOverlayStyle.light,
                  actions: [
                    if (u.isOwner)
                      IconButton(tooltip: 'Settings', icon: const Icon(Icons.settings_outlined), onPressed: () => context.push('/settings')),
                  ],
                  flexibleSpace: FlexibleSpaceBar(
                    stretchModes: const [StretchMode.zoomBackground],
                    background: Stack(
                      fit: StackFit.expand,
                      children: [
                        ColoredBox(color: p.surface2),
                        if (banner != null)
                          CachedNetworkImage(
                            imageUrl: banner,
                            fit: BoxFit.cover,
                            alignment: Alignment(0, (u.bannerUrl != null ? u.bannerFocus : 30) / 50 - 1),
                          ),
                        DecoratedBox(
                          decoration: BoxDecoration(
                            gradient: LinearGradient(
                              begin: Alignment.topCenter,
                              end: Alignment.bottomCenter,
                              colors: [Colors.black.withValues(alpha: 0.5), Colors.transparent, p.bg.withValues(alpha: 0.9)],
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                SliverToBoxAdapter(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      // The picture overlaps the banner's lower edge.
                      SizedBox(
                        height: 64,
                        child: Stack(
                          clipBehavior: Clip.none,
                          children: [
                            Positioned(
                              left: 16,
                              top: -44,
                              child: Container(
                                decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: p.bg, width: 4)),
                                child: Avatar(url: u.avatarUrl, name: u.username, size: 100),
                              ),
                            ),
                            Positioned(
                              left: 132,
                              right: 16,
                              top: 6,
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(u.username,
                                      style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w900),
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis),
                                  if (joined != null) Text(joined, style: TextStyle(color: p.muted, fontSize: 13)),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 16),
                      if (u.bio != null && u.bio!.isNotEmpty)
                        Padding(padding: const EdgeInsets.symmetric(horizontal: 16), child: Text(u.bio!)),
                      if (u.isOwner)
                        Padding(
                          padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
                          child: OutlinedButton.icon(
                            onPressed: () => context.push('/settings'),
                            icon: const Icon(Icons.edit_outlined, size: 18),
                            label: const Text('Edit profile'),
                          ),
                        ),
                      const SizedBox(height: 20),
                    ],
                  ),
                ),
                if (u.isPrivate)
                  const SliverToBoxAdapter(child: EmptyState(icon: Icons.lock_outline, title: 'This profile is private'))
                else if (stats != null) ...[
                  SliverToBoxAdapter(child: _Stats(stats: stats)),
                  if (u.favorites.isNotEmpty) SliverToBoxAdapter(child: PosterRail(title: 'Favorites', cards: u.favorites))
                  else if (u.isOwner)
                    SliverToBoxAdapter(
                      child: Padding(
                        padding: const EdgeInsets.fromLTRB(16, 28, 16, 0),
                        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          const SectionHeader(title: 'Favorites'),
                          Text('Pick up to 5 all-time favorites: open a title and tap Add to favorites.', style: TextStyle(color: p.muted)),
                        ]),
                      ),
                    ),
                  if (u.scoreSpread.any((n) => n > 0)) SliverToBoxAdapter(child: _ScoreSpread(spread: u.scoreSpread)),
                  if (u.topGenres.isNotEmpty) SliverToBoxAdapter(child: _TopGenres(genres: u.topGenres)),
                  const SliverToBoxAdapter(
                    child: Padding(padding: EdgeInsets.fromLTRB(16, 24, 16, 0), child: SectionHeader(title: 'Recently updated')),
                  ),
                  if (u.recent.isEmpty)
                    SliverToBoxAdapter(
                      child: EmptyState(
                        title: 'Nothing on the list yet',
                        action: u.isOwner
                            ? FilledButton(onPressed: () => context.go('/discover'), child: const Text('Find something to watch'))
                            : null,
                      ),
                    )
                  else
                    PosterGrid(cards: u.recent),
                ],
                const SliverToBoxAdapter(child: SizedBox(height: 32)),
              ],
            ),
          ),
        );
      },
    );
  }
}

class _Stats extends StatelessWidget {
  const _Stats({required this.stats});
  final ProfileStats stats;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final tiles = [
      ('Days watched', (stats.minutes / 1440).toStringAsFixed(1)),
      ('Episodes watched', '${stats.episodes}'),
      ('Average score', stats.meanScore == null ? '–' : '★ ${stats.meanScore}'),
    ];
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Column(
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text.rich(TextSpan(children: [
                    TextSpan(text: '${stats.total}', style: const TextStyle(fontSize: 32, fontWeight: FontWeight.w900)),
                    TextSpan(text: stats.total == 1 ? '  title on the list' : '  titles on the list', style: TextStyle(color: p.muted)),
                  ])),
                  const SizedBox(height: 12),
                  ClipRRect(
                    borderRadius: BorderRadius.circular(99),
                    child: SizedBox(
                      height: 12,
                      child: stats.total == 0
                          ? ColoredBox(color: p.surface2)
                          : Row(
                              children: [
                                for (final s in ListStatus.values)
                                  if (stats.count(s) > 0) Expanded(flex: stats.count(s), child: ColoredBox(color: s.color(context))),
                              ],
                            ),
                    ),
                  ),
                  const SizedBox(height: 12),
                  Wrap(
                    spacing: 16,
                    runSpacing: 8,
                    children: [
                      for (final s in ListStatus.values)
                        Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(s.icon, size: 16, color: s.color(context)),
                            const SizedBox(width: 4),
                            Text(s.label(), style: TextStyle(color: p.muted)),
                            const SizedBox(width: 6),
                            Text('${stats.count(s)}', style: const TextStyle(fontWeight: FontWeight.w800)),
                          ],
                        ),
                    ],
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              for (final (label, value) in tiles)
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 4),
                    child: Card(
                      child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(label, style: TextStyle(color: p.muted, fontSize: 12)),
                            const SizedBox(height: 4),
                            Text(value, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900)),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ],
      ),
    );
  }
}

class _ScoreSpread extends StatelessWidget {
  const _ScoreSpread({required this.spread});
  final List<int> spread;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final most = spread.fold<int>(1, (a, b) => b > a ? b : a);
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 28, 16, 0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const SectionHeader(title: 'How they score'),
          Semantics(
            label: [for (var i = 0; i < spread.length; i++) if (spread[i] > 0) '${spread[i]} scored ${i + 1}'].join(', '),
            child: ExcludeSemantics(
              child: SizedBox(
                height: 130,
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    for (var i = 0; i < spread.length; i++)
                      Expanded(
                        child: Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 3),
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.end,
                            children: [
                              if (spread[i] > 0) Text('${spread[i]}', style: TextStyle(color: p.muted, fontSize: 11)),
                              const SizedBox(height: 2),
                              Container(
                                height: spread[i] == 0 ? 2 : 4 + 84 * spread[i] / most,
                                decoration: BoxDecoration(
                                  color: spread[i] == 0 ? p.line : p.accent.withValues(alpha: 0.85),
                                  borderRadius: const BorderRadius.vertical(top: Radius.circular(4)),
                                ),
                              ),
                              const SizedBox(height: 4),
                              Text('${i + 1}', style: TextStyle(color: p.muted, fontSize: 12)),
                            ],
                          ),
                        ),
                      ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _TopGenres extends StatelessWidget {
  const _TopGenres({required this.genres});
  final List<({String name, int count})> genres;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final most = genres.fold<int>(1, (a, g) => g.count > a ? g.count : a);
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 28, 16, 0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const SectionHeader(title: 'Top genres'),
          for (final g in genres)
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(children: [
                    Expanded(child: Text(g.name, style: const TextStyle(fontWeight: FontWeight.w700))),
                    Text('${g.count} title${g.count == 1 ? '' : 's'}', style: TextStyle(color: p.muted, fontSize: 13)),
                  ]),
                  const SizedBox(height: 4),
                  ClipRRect(
                    borderRadius: BorderRadius.circular(99),
                    child: LinearProgressIndicator(value: g.count / most, minHeight: 6, color: p.completed, backgroundColor: p.surface2),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }
}
