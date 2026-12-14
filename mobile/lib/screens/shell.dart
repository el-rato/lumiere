import 'package:flutter/material.dart';
import 'package:flutter/physics.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';

import '../theme.dart';

/// The bottom bar, a floating glass capsule: Home · Discover · Search · Rankings · My List, within thumb reach.
/// Profile is your picture at the top left of each tab (see ProfileButton).
class AppShell extends StatelessWidget {
  const AppShell({super.key, required this.shell});
  final StatefulNavigationShell shell;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      // Pages scroll on under the bar, which blurs them (the bar adds its height to their bottom padding).
      extendBody: true,
      body: shell,
      bottomNavigationBar: SafeArea(
        top: false,
        minimum: const EdgeInsets.fromLTRB(12, 0, 12, 8),
        child: Glass(
          radius: BorderRadius.circular(32),
          child: _TabBar(
            index: shell.currentIndex,
            // Tapping the tab you're on goes back to its start.
            onSelect: (i) => shell.goBranch(i, initialLocation: i == shell.currentIndex),
          ),
        ),
      ),
    );
  }
}

typedef _Tab = ({IconData icon, IconData selectedIcon, String label});

const List<_Tab> _tabs = [
  (icon: Icons.home_outlined, selectedIcon: Icons.home, label: 'Home'),
  (icon: Icons.explore_outlined, selectedIcon: Icons.explore, label: 'Discover'),
  (icon: Icons.search, selectedIcon: Icons.search, label: 'Search'),
  (icon: Icons.emoji_events_outlined, selectedIcon: Icons.emoji_events, label: 'Rankings'),
  (icon: Icons.bookmarks_outlined, selectedIcon: Icons.bookmarks, label: 'My List'),
];

/// A slightly bouncy spring, like iOS.
const _spring = SpringDescription(mass: 1, stiffness: 380, damping: 26);

/// The tabs with a pill behind the selected one. As on iOS, the pill can be pressed and slid across
/// the tabs: it lifts, follows the finger with a tick at each tab and springs onto the nearest one on release.
class _TabBar extends StatefulWidget {
  const _TabBar({required this.index, required this.onSelect});
  final int index;
  final ValueChanged<int> onSelect;

  @override
  State<_TabBar> createState() => _TabBarState();
}

class _TabBarState extends State<_TabBar> with SingleTickerProviderStateMixin {
  /// Where the pill sits, in tabs from the left (fractional while it moves).
  late final _at = AnimationController.unbounded(vsync: this, value: widget.index.toDouble());
  bool _dragging = false;

  @override
  void didUpdateWidget(_TabBar old) {
    super.didUpdateWidget(old);
    if (!_dragging && old.index != widget.index) _settle(widget.index, 0);
  }

  @override
  void dispose() {
    _at.dispose();
    super.dispose();
  }

  /// Springs to tab [i], carrying on at [velocity] (tabs per second) from a fling.
  void _settle(int i, double velocity) {
    if (MediaQuery.disableAnimationsOf(context)) {
      _at.value = i.toDouble();
      return;
    }
    _at.animateWith(SpringSimulation(_spring, _at.value, i.toDouble(), velocity));
  }

  void _select(int i, [double velocity = 0]) {
    HapticFeedback.selectionClick();
    _settle(i, velocity);
    widget.onSelect(i);
  }

  double _tabAt(double x, double width) => (x / width * _tabs.length - 0.5).clamp(0, _tabs.length - 1).toDouble();

  void _follow(double x, double width) {
    final next = _tabAt(x, width);
    if (next.round() != _at.value.round()) HapticFeedback.selectionClick();
    _at.value = next; // Also stops any spring in flight.
  }

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(builder: (context, box) {
      final width = box.maxWidth;
      final tabWidth = width / _tabs.length;
      return GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTapUp: (d) => _select(_tabAt(d.localPosition.dx, width).round()),
        onHorizontalDragStart: (d) {
          setState(() => _dragging = true);
          _follow(d.localPosition.dx, width);
        },
        onHorizontalDragUpdate: (d) => _follow(d.localPosition.dx, width),
        onHorizontalDragEnd: (d) {
          setState(() => _dragging = false);
          _select(_at.value.round(), d.velocity.pixelsPerSecond.dx / tabWidth);
        },
        onHorizontalDragCancel: () {
          setState(() => _dragging = false);
          _settle(widget.index, 0);
        },
        child: SizedBox(
          height: 64,
          child: AnimatedBuilder(
            animation: _at,
            builder: (context, _) => Stack(
              children: [
                Positioned(
                  left: _at.value * tabWidth,
                  width: tabWidth,
                  top: 4,
                  bottom: 4,
                  child: _Pill(lifted: _dragging),
                ),
                Row(
                  children: [
                    for (final (i, tab) in _tabs.indexed)
                      Expanded(
                        child: _TabItem(tab: tab, selected: i == _at.value.round(), onTap: () => _select(i)),
                      ),
                  ],
                ),
              ],
            ),
          ),
        ),
      );
    });
  }
}

/// Lifted while dragged: a little bigger and brighter, like a lens of glass.
class _Pill extends StatelessWidget {
  const _Pill({required this.lifted});
  final bool lifted;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return AnimatedScale(
      scale: lifted ? 1.14 : 1,
      duration: const Duration(milliseconds: 260),
      curve: Curves.easeOutBack,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 260),
        decoration: ShapeDecoration(
          color: lifted ? p.text.withValues(alpha: 0.2) : p.surface2,
          shape: StadiumBorder(side: lifted ? BorderSide(color: p.glassRim.withValues(alpha: 0.6)) : BorderSide.none),
        ),
      ),
    );
  }
}

class _TabItem extends StatelessWidget {
  const _TabItem({required this.tab, required this.selected, required this.onTap});
  final _Tab tab;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Semantics(
      button: true,
      selected: selected,
      label: tab.label,
      onTap: onTap,
      excludeSemantics: true,
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(selected ? tab.selectedIcon : tab.icon, color: p.text),
          const SizedBox(height: 2),
          Text(
            tab.label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: Theme.of(context).textTheme.labelSmall?.copyWith(color: p.text, fontWeight: FontWeight.w500),
          ),
        ],
      ),
    );
  }
}
