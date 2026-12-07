import 'dart:math' as math;

import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';

import '../api.dart';
import '../session.dart';
import '../theme.dart';

/// Images load straight from TMDB's CDN (never through Vercel), like the website.
String? tmdbImage(String? path, [String size = 'w342']) => path == null ? null : 'https://image.tmdb.org/t/p/$size$path';

Future<void> openExternal(String url) async {
  await launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);
}

/// Loads data, shows a spinner the first time, keeps the old data on screen while reloading,
/// and reloads whenever one of [reloadOn] changes (e.g. the user's list).
class Loader<T> extends StatefulWidget {
  const Loader({super.key, required this.load, required this.builder, this.reloadOn = const [], this.fullPage = false, this.placeholder});

  final Future<T> Function() load;
  final Widget Function(BuildContext context, T data, Future<void> Function() reload) builder;
  final List<Listenable> reloadOn;

  /// A whole pushed screen (title, profile, watchlist): while loading or after an error, show a
  /// page with a back button instead of bare content.
  final bool fullPage;

  /// Shown while loading, instead of a spinner (e.g. shimmering shapes of the page).
  final Widget? placeholder;

  @override
  State<Loader<T>> createState() => _LoaderState<T>();
}

class _LoaderState<T> extends State<Loader<T>> {
  T? _data;
  Object? _error;
  bool _hasData = false;
  int _generation = 0;
  late final Listenable _merged = Listenable.merge(widget.reloadOn);

  @override
  void initState() {
    super.initState();
    _merged.addListener(_reload);
    _reload();
  }

  @override
  void didUpdateWidget(covariant Loader<T> oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.key != widget.key) _reload();
  }

  @override
  void dispose() {
    _merged.removeListener(_reload);
    super.dispose();
  }

  Future<void> _reload() async {
    final gen = ++_generation;
    try {
      final data = await widget.load();
      if (!mounted || gen != _generation) return;
      setState(() {
        _data = data;
        _hasData = true;
        _error = null;
      });
    } catch (e) {
      if (!mounted || gen != _generation) return;
      setState(() => _error = e);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_hasData) return widget.builder(context, _data as T, _reload);
    final Widget body = _error != null
        ? ErrorView(
            error: _error!,
            onRetry: () {
              setState(() => _error = null);
              _reload();
            },
          )
        : widget.placeholder ?? const Center(child: Padding(padding: EdgeInsets.all(32), child: CircularProgressIndicator()));
    if (!widget.fullPage) return body;
    // A placeholder fills the page under a see-through bar, like the page it stands in for.
    final overlay = widget.placeholder != null && _error == null;
    return Scaffold(
      extendBodyBehindAppBar: overlay,
      appBar: AppBar(backgroundColor: overlay ? Colors.transparent : null),
      body: body,
    );
  }
}

class ErrorView extends StatelessWidget {
  const ErrorView({super.key, required this.error, required this.onRetry});
  final Object error;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final needsSignIn = error is ApiException && (error as ApiException).needsSignIn;
    return EmptyState(
      title: needsSignIn ? 'Sign in to see this' : "Couldn't load this",
      message: needsSignIn
          ? null
          : error is ApiException
          ? '$error'
          : 'Check your connection and try again.',
      action: needsSignIn
          ? FilledButton(onPressed: () => context.push('/sign-in'), child: const Text('Sign in'))
          : OutlinedButton(onPressed: onRetry, child: const Text('Try again')),
    );
  }
}

class EmptyState extends StatelessWidget {
  const EmptyState({super.key, required this.title, this.message, this.action, this.icon});
  final String title;
  final String? message;
  final Widget? action;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Center(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 40),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (icon != null)
              Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: Icon(icon, size: 40, color: p.muted),
              ),
            Text(title, textAlign: TextAlign.center, style: Theme.of(context).textTheme.titleMedium),
            if (message != null)
              Padding(
                padding: const EdgeInsets.only(top: 6),
                child: Text(
                  message!,
                  textAlign: TextAlign.center,
                  style: TextStyle(color: p.muted),
                ),
              ),
            if (action != null) Padding(padding: const EdgeInsets.only(top: 16), child: action!),
          ],
        ),
      ),
    );
  }
}

class SectionHeader extends StatelessWidget {
  const SectionHeader({super.key, required this.title, this.onMore});
  final String title;
  final VoidCallback? onMore;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Row(
        children: [
          Expanded(
            child: Semantics(
              header: true,
              child: Text(title, style: Theme.of(context).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800, letterSpacing: -0.3)),
            ),
          ),
          if (onMore != null)
            TextButton(
              onPressed: onMore,
              style: TextButton.styleFrom(foregroundColor: p.muted, minimumSize: const Size(48, 40)),
              child: const Row(mainAxisSize: MainAxisSize.min, children: [Text('See all'), Icon(Icons.chevron_right, size: 20)]),
            ),
        ],
      ),
    );
  }
}

/// A round profile picture, or the first letter on a colour picked from the name.
class Avatar extends StatelessWidget {
  const Avatar({super.key, required this.url, required this.name, this.size = 36});
  final String? url;
  final String name;
  final double size;

  @override
  Widget build(BuildContext context) {
    final letter = (RegExp(r'[\p{L}\p{N}]', unicode: true).firstMatch(name)?.group(0) ?? '?').toUpperCase();
    return ClipOval(
      child: SizedBox.square(
        dimension: size,
        child: url != null
            ? CachedNetworkImage(imageUrl: url!, fit: BoxFit.cover, errorWidget: (_, _, _) => _letter(context, letter))
            : _letter(context, letter),
      ),
    );
  }

  /// No picture: the first letter on a dark disc lit from above, the light falling a little
  /// differently per person (same as the website's default pictures).
  Widget _letter(BuildContext context, String letter) {
    final p = context.palette;
    final angle = name.codeUnits.fold<int>(0, (h, c) => (h * 31 + c) % 360) * math.pi / 180;
    return DecoratedBox(
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        border: Border.all(color: p.line, width: 1),
        gradient: RadialGradient(
          center: Alignment(0.64 * math.cos(angle), -0.56 + 0.28 * math.sin(angle)),
          radius: 1.3,
          colors: [p.surface2, p.surface, p.bg],
          stops: const [0, 0.55, 1],
        ),
      ),
      child: Center(
        child: Text(
          letter,
          style: TextStyle(
            fontFamily: 'PlayfairDisplay',
            fontSize: size * 0.46,
            height: 1,
            fontWeight: FontWeight.w700,
            color: p.text.withValues(alpha: 0.9),
          ),
        ),
      ),
    );
  }
}

/// The "Profile" spot at the top left of every tab: your picture, or a sign-in button.
class ProfileButton extends StatelessWidget {
  const ProfileButton({super.key});

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: session,
      builder: (context, _) {
        final me = session.me;
        if (!session.signedIn) {
          return IconButton(tooltip: 'Sign in', icon: const Icon(Icons.account_circle_outlined), onPressed: () => context.push('/sign-in'));
        }
        return IconButton(
          tooltip: 'Your profile',
          onPressed: () => context.push('/me'),
          icon: Avatar(url: me?.avatarUrl, name: me?.username ?? '', size: 30),
        );
      },
    );
  }
}

/// TMDB's attribution, required by its API terms. Where-to-watch also credits JustWatch where shown.
class TmdbAttribution extends StatelessWidget {
  const TmdbAttribution({super.key});

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 24, 16, 32),
      child: Text(
        'Movie and TV data from TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB. '
        'IMDb, Rotten Tomatoes, Metacritic and Letterboxd scores via MDBList.',
        style: TextStyle(color: p.muted, fontSize: 12),
      ),
    );
  }
}

/// Infinite-scroll helper: calls [onEnd] when the list nears its end.
bool nearEnd(ScrollNotification n) => n.metrics.pixels > n.metrics.maxScrollExtent - 600;

/// A tab's big title under the top bar; once it scrolls away, the name appears in the bar instead.
class LargeTitleBar extends StatelessWidget {
  const LargeTitleBar({super.key, required this.title, this.actions = const []});
  final String title;
  final List<Widget> actions;

  static const _bigHeight = 52.0;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final top = MediaQuery.paddingOf(context).top;
    return SliverAppBar(
      pinned: true,
      expandedHeight: kToolbarHeight + _bigHeight,
      backgroundColor: Colors.transparent,
      surfaceTintColor: Colors.transparent,
      leading: const ProfileButton(),
      actions: actions,
      flexibleSpace: LayoutBuilder(
        builder: (context, box) {
          // 1 with the big title showing, 0 once it has scrolled under the bar.
          final t = ((box.maxHeight - top - kToolbarHeight) / _bigHeight).clamp(0.0, 1.0);
          return Stack(
            children: [
              Positioned.fill(child: Glass(border: Border(bottom: BorderSide(color: p.line)), child: const SizedBox.expand())),
              Positioned(
                left: 72,
                right: 72,
                top: top,
                height: kToolbarHeight,
                child: Align(
                  alignment: Alignment.centerLeft,
                  child: Opacity(
                    opacity: (1 - t * 2).clamp(0.0, 1.0),
                    child: Text(title, style: Theme.of(context).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800)),
                  ),
                ),
              ),
              Positioned(
                left: 16,
                right: 16,
                bottom: 4,
                child: Opacity(
                  opacity: t,
                  child: Semantics(
                    header: true,
                    child: Text(
                      title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.headlineLarge?.copyWith(fontWeight: FontWeight.w900, letterSpacing: -1),
                    ),
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}
