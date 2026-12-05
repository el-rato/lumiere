import 'package:flutter/material.dart';

import '../models.dart';
import '../theme.dart';

/// Each status has its own colour and icon everywhere it appears (same as the website).
extension StatusLook on ListStatus {
  Color color(BuildContext context) {
    final p = context.palette;
    return switch (this) {
      ListStatus.watching => p.watching,
      ListStatus.completed => p.completed,
      ListStatus.onHold => p.onHold,
      ListStatus.dropped => p.dropped,
      ListStatus.planToWatch => p.plan,
    };
  }

  IconData get icon => switch (this) {
        ListStatus.watching => Icons.play_arrow_rounded,
        ListStatus.completed => Icons.check_rounded,
        ListStatus.onHold => Icons.pause_rounded,
        ListStatus.dropped => Icons.close_rounded,
        ListStatus.planToWatch => Icons.bookmark_rounded,
      };
}

class StatusBadge extends StatelessWidget {
  const StatusBadge({super.key, required this.status, required this.mediaType, this.solid = false, this.compact = false});
  final ListStatus status;
  final MediaType mediaType;
  final bool solid;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final c = status.color(context);
    final ink = context.palette.statusInk;
    return Container(
      padding: EdgeInsets.symmetric(horizontal: compact ? 6 : 8, vertical: 2),
      decoration: BoxDecoration(
        color: solid ? c : c.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(999),
        border: solid ? null : Border.all(color: c.withValues(alpha: 0.3)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(status.icon, size: 14, color: solid ? ink : c),
          if (!compact) ...[
            const SizedBox(width: 3),
            Text(status.label(mediaType),
                style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: solid ? ink : c)),
          ],
        ],
      ),
    );
  }
}
