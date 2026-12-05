import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../theme.dart';

/// Small touches that make the app feel native: cards that press in, a soft tick on tap, and
/// shimmering placeholder shapes while content loads (instead of a spinner on an empty page).

/// Shrinks its child a little while pressed, and gives a light tick on tap.
class Pressable extends StatefulWidget {
  const Pressable({super.key, required this.child, required this.onTap, this.onLongPress, this.radius = 14});
  final Widget child;
  final VoidCallback onTap;
  final VoidCallback? onLongPress;
  final double radius;

  @override
  State<Pressable> createState() => _PressableState();
}

class _PressableState extends State<Pressable> {
  bool _down = false;

  void _set(bool v) {
    if (_down != v) setState(() => _down = v);
  }

  @override
  Widget build(BuildContext context) {
    final still = MediaQuery.disableAnimationsOf(context);
    return Listener(
      onPointerDown: (_) => _set(true),
      onPointerUp: (_) => _set(false),
      onPointerCancel: (_) => _set(false),
      child: AnimatedScale(
        scale: _down && !still ? 0.96 : 1,
        duration: const Duration(milliseconds: 120),
        curve: Curves.easeOut,
        child: InkWell(
          borderRadius: BorderRadius.circular(widget.radius),
          // Scrolling cancels the press, so a swipe never shrinks or opens a card.
          onTapCancel: () => _set(false),
          onTap: () {
            HapticFeedback.selectionClick();
            widget.onTap();
          },
          onLongPress: widget.onLongPress == null
              ? null
              : () {
                  HapticFeedback.mediumImpact();
                  widget.onLongPress!();
                },
          child: widget.child,
        ),
      ),
    );
  }
}

/// Paints its [SkeletonBox] children with a soft light sweeping across, until the content arrives.
class Shimmer extends StatefulWidget {
  const Shimmer({super.key, required this.child});
  final Widget child;

  @override
  State<Shimmer> createState() => _ShimmerState();
}

class _ShimmerState extends State<Shimmer> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 1400))..repeat();

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    if (MediaQuery.disableAnimationsOf(context)) return widget.child;
    return Semantics(
      label: 'Loading',
      child: AnimatedBuilder(
        animation: _c,
        child: widget.child,
        builder: (context, child) => ShaderMask(
          blendMode: BlendMode.srcATop,
          shaderCallback: (rect) {
            final x = _c.value * 3 - 1; // Sweeps from off the left edge to off the right.
            return LinearGradient(
              begin: Alignment(x - 1, -0.3),
              end: Alignment(x + 1, 0.3),
              colors: [p.surface2, p.line, p.surface2],
              stops: const [0.35, 0.5, 0.65],
            ).createShader(rect);
          },
          child: child,
        ),
      ),
    );
  }
}

class SkeletonBox extends StatelessWidget {
  const SkeletonBox({super.key, this.width, this.height, this.radius = 10, this.aspectRatio});
  final double? width, height, aspectRatio;
  final double radius;

  @override
  Widget build(BuildContext context) {
    final box = Container(
      width: width,
      height: height,
      decoration: BoxDecoration(color: context.palette.surface2, borderRadius: BorderRadius.circular(radius)),
    );
    return aspectRatio == null ? box : AspectRatio(aspectRatio: aspectRatio!, child: box);
  }
}

/// Placeholder poster grid, matching [PosterGrid]'s layout.
class PosterGridSkeleton extends StatelessWidget {
  const PosterGridSkeleton({super.key});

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
          (context, i) => const Shimmer(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                SkeletonBox(aspectRatio: 2 / 3, radius: 12),
                SizedBox(height: 10),
                SkeletonBox(height: 14, width: 110, radius: 6),
                SizedBox(height: 6),
                SkeletonBox(height: 12, width: 70, radius: 6),
              ],
            ),
          ),
          childCount: 9,
        ),
      ),
    );
  }
}

/// Placeholder rows, for lists like Rankings.
class RowListSkeleton extends StatelessWidget {
  const RowListSkeleton({super.key});

  @override
  Widget build(BuildContext context) {
    return SliverPadding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      sliver: SliverList.separated(
        itemCount: 6,
        separatorBuilder: (_, _) => const SizedBox(height: 12),
        itemBuilder: (context, i) => const Shimmer(
          child: Row(
            children: [
              SizedBox(width: 64, child: SkeletonBox(aspectRatio: 2 / 3, radius: 8)),
              SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    SkeletonBox(height: 16, width: 180, radius: 6),
                    SizedBox(height: 8),
                    SkeletonBox(height: 12, width: 120, radius: 6),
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

/// Home while it loads: the banner's shape, then two rows of posters.
class HomeSkeleton extends StatelessWidget {
  const HomeSkeleton({super.key, required this.heroHeight});
  final double heroHeight;

  @override
  Widget build(BuildContext context) {
    Widget rail() => Padding(
          padding: const EdgeInsets.fromLTRB(16, 28, 0, 0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const SkeletonBox(height: 22, width: 170, radius: 6),
              const SizedBox(height: 14),
              SizedBox(
                height: 186,
                child: ListView(
                  scrollDirection: Axis.horizontal,
                  physics: const NeverScrollableScrollPhysics(),
                  children: [
                    for (var i = 0; i < 4; i++)
                      const Padding(padding: EdgeInsets.only(right: 12), child: SkeletonBox(width: 124, height: 186, radius: 12)),
                  ],
                ),
              ),
            ],
          ),
        );
    return Shimmer(
      child: ListView(
        physics: const NeverScrollableScrollPhysics(),
        padding: EdgeInsets.zero,
        children: [
          SkeletonBox(height: heroHeight, radius: 0),
          rail(),
          rail(),
        ],
      ),
    );
  }
}

/// A title page while it loads: artwork, poster and lines of text.
class TitleSkeleton extends StatelessWidget {
  const TitleSkeleton({super.key});

  @override
  Widget build(BuildContext context) {
    return Shimmer(
      child: ListView(
        physics: const NeverScrollableScrollPhysics(),
        padding: EdgeInsets.zero,
        children: [
          const SkeletonBox(height: 300, radius: 0),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const SkeletonBox(height: 30, width: 240, radius: 8),
                const SizedBox(height: 12),
                const SkeletonBox(height: 14, width: 200, radius: 6),
                const SizedBox(height: 24),
                for (var i = 0; i < 4; i++) ...[
                  SkeletonBox(height: 14, width: i == 3 ? 160 : double.infinity, radius: 6),
                  const SizedBox(height: 10),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}
