import 'package:flutter/material.dart';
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
          child: NavigationBar(
            elevation: 0,
            selectedIndex: shell.currentIndex,
            onDestinationSelected: (i) {
              HapticFeedback.selectionClick();
              // Tapping the tab you're on goes back to its start.
              shell.goBranch(i, initialLocation: i == shell.currentIndex);
            },
            destinations: const [
              NavigationDestination(icon: Icon(Icons.home_outlined), selectedIcon: Icon(Icons.home), label: 'Home'),
              NavigationDestination(icon: Icon(Icons.explore_outlined), selectedIcon: Icon(Icons.explore), label: 'Discover'),
              NavigationDestination(icon: Icon(Icons.search), selectedIcon: Icon(Icons.search), label: 'Search'),
              NavigationDestination(icon: Icon(Icons.emoji_events_outlined), selectedIcon: Icon(Icons.emoji_events), label: 'Rankings'),
              NavigationDestination(icon: Icon(Icons.bookmarks_outlined), selectedIcon: Icon(Icons.bookmarks), label: 'My List'),
            ],
          ),
        ),
      ),
    );
  }
}
