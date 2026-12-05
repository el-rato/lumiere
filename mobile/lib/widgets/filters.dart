import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../models.dart';
import '../theme.dart';

/// Compact filtering for browse screens: one row with a picker or two and a Filters button, the
/// rest in a bottom sheet. Replaces stacked rows of chips, which crowded the screen on a phone.

/// A pill showing the current choice ("Most popular ▾"); tapping opens a list to pick from.
class PickerButton extends StatelessWidget {
  const PickerButton({
    super.key,
    required this.title,
    required this.options,
    required this.selected,
    required this.onSelected,
    this.big = false,
  });
  final String title;
  final List<Option> options;
  final String selected;
  final ValueChanged<String> onSelected;

  /// A larger, bolder style, for the screen's main choice (which list in Rankings).
  final bool big;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final label = options.firstWhere((o) => o.value == selected, orElse: () => options.first).label;
    return Semantics(
      button: true,
      label: '$title: $label',
      excludeSemantics: true,
      child: Material(
        color: big ? Colors.transparent : p.surface2,
        shape: const StadiumBorder(),
        child: InkWell(
          customBorder: const StadiumBorder(),
          onTap: () async {
            HapticFeedback.selectionClick();
            final v = await showOptionSheet(context, title: title, options: options, selected: selected);
            if (v != null && v != selected) onSelected(v);
          },
          child: Padding(
            padding: EdgeInsets.symmetric(horizontal: big ? 4 : 14, vertical: 10),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Flexible(
                  child: Text(
                    label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: big
                        ? Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w900, letterSpacing: -0.5)
                        : const TextStyle(fontWeight: FontWeight.w700),
                  ),
                ),
                const SizedBox(width: 2),
                Icon(Icons.keyboard_arrow_down_rounded, size: big ? 28 : 20, color: big ? p.text : p.muted),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// A list of choices in a bottom sheet, the current one ticked. Returns the picked value, or null.
Future<String?> showOptionSheet(BuildContext context, {required String title, required List<Option> options, required String? selected}) {
  return showModalBottomSheet<String>(
    context: context,
    isScrollControlled: true,
    builder: (context) {
      final p = context.palette;
      return SafeArea(
        child: ConstrainedBox(
          constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * 0.7),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(24, 0, 24, 8),
                child: Text(title, style: Theme.of(context).textTheme.titleLarge),
              ),
              Flexible(
                child: ListView(
                  shrinkWrap: true,
                  padding: const EdgeInsets.only(bottom: 12),
                  children: [
                    for (final o in options)
                      ListTile(
                        contentPadding: const EdgeInsets.symmetric(horizontal: 24),
                        title: Text(
                          o.label,
                          style: TextStyle(fontWeight: o.value == selected ? FontWeight.w800 : FontWeight.w500, fontSize: 16),
                        ),
                        trailing: o.value == selected ? Icon(Icons.check_rounded, color: p.text) : null,
                        selected: o.value == selected,
                        onTap: () => Navigator.pop(context, o.value),
                      ),
                  ],
                ),
              ),
            ],
          ),
        ),
      );
    },
  );
}

/// One group in the Filters sheet, e.g. Genre. A null value means "any".
class FilterGroup {
  const FilterGroup({required this.key, required this.title, required this.options, this.value, this.anyLabel = 'Any'});
  final String key;
  final String title;
  final List<Option> options;
  final String? value;
  final String anyLabel;

  String? get valueLabel {
    for (final o in options) {
      if (o.value == value) return o.label;
    }
    return null;
  }
}

/// "Filters" with a count of the ones in use. Opens [showFilterSheet] and reports the new values.
class FiltersButton extends StatelessWidget {
  const FiltersButton({super.key, required this.groups, required this.onApply});
  final List<FilterGroup> groups;
  final ValueChanged<Map<String, String?>> onApply;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final active = groups.where((g) => g.value != null).length;
    return Badge(
      isLabelVisible: active > 0,
      label: Text('$active'),
      backgroundColor: p.text,
      textColor: p.bg,
      child: IconButton.filledTonal(
        tooltip: active > 0 ? 'Filters, $active on' : 'Filters',
        style: IconButton.styleFrom(backgroundColor: p.surface2, foregroundColor: p.text, minimumSize: const Size(44, 44)),
        icon: const Icon(Icons.tune_rounded),
        onPressed: () async {
          HapticFeedback.selectionClick();
          final result = await showFilterSheet(context, groups);
          if (result != null) onApply(result);
        },
      ),
    );
  }
}

/// All filter groups in one sheet. Nothing changes until "Show results"; returns null when dismissed.
Future<Map<String, String?>?> showFilterSheet(BuildContext context, List<FilterGroup> groups) {
  final values = {for (final g in groups) g.key: g.value};
  return showModalBottomSheet<Map<String, String?>>(
    context: context,
    isScrollControlled: true,
    builder: (context) => StatefulBuilder(
      builder: (context, setSheet) {
        Widget chip(FilterGroup g, String? value, String label) {
          final on = values[g.key] == value;
          return ChoiceChip(
            label: Text(label),
            selected: on,
            showCheckmark: false,
            onSelected: (_) {
              HapticFeedback.selectionClick();
              setSheet(() => values[g.key] = value);
            },
          );
        }

        return SafeArea(
          child: ConstrainedBox(
            constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * 0.85),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(24, 0, 12, 4),
                  child: Row(
                    children: [
                      Expanded(child: Text('Filters', style: Theme.of(context).textTheme.titleLarge)),
                      TextButton(onPressed: () => setSheet(() => values.updateAll((_, _) => null)), child: const Text('Clear all')),
                    ],
                  ),
                ),
                Flexible(
                  child: ListView(
                    shrinkWrap: true,
                    padding: const EdgeInsets.fromLTRB(24, 0, 24, 8),
                    children: [
                      for (final g in groups) ...[
                        Padding(
                          padding: const EdgeInsets.only(top: 16, bottom: 10),
                          child: Text(g.title, style: Theme.of(context).textTheme.titleMedium),
                        ),
                        Wrap(
                          spacing: 8,
                          runSpacing: 8,
                          children: [chip(g, null, g.anyLabel), for (final o in g.options) chip(g, o.value, o.label)],
                        ),
                      ],
                    ],
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(24, 12, 24, 16),
                  child: FilledButton(onPressed: () => Navigator.pop(context, values), child: const Text('Show results')),
                ),
              ],
            ),
          ),
        );
      },
    ),
  );
}

/// The filters in use as small tags with an ×, so they can be dropped without opening the sheet.
class ActiveFilters extends StatelessWidget {
  const ActiveFilters({super.key, required this.groups, required this.onClear});
  final List<FilterGroup> groups;
  final ValueChanged<String> onClear;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final active = groups.where((g) => g.valueLabel != null).toList();
    if (active.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 0),
      child: Wrap(
        spacing: 8,
        runSpacing: 8,
        children: [
          for (final g in active)
            InputChip(
              label: Text(g.valueLabel!),
              onDeleted: () => onClear(g.key),
              deleteIcon: const Icon(Icons.close_rounded, size: 18),
              deleteButtonTooltipMessage: 'Remove ${g.valueLabel}',
              backgroundColor: p.surface2,
              side: BorderSide.none,
              onPressed: () => onClear(g.key),
            ),
        ],
      ),
    );
  }
}

/// Movies / TV as a small two-part switch.
class TypeToggle extends StatelessWidget {
  const TypeToggle({super.key, required this.value, required this.onChanged});
  final String value;
  final ValueChanged<String> onChanged;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    Widget part(String v, String label) {
      final on = value == v;
      return Semantics(
        selected: on,
        button: true,
        child: GestureDetector(
          onTap: () {
            if (on) return;
            HapticFeedback.selectionClick();
            onChanged(v);
          },
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 200),
            curve: Curves.easeOut,
            constraints: const BoxConstraints(minHeight: 40),
            padding: const EdgeInsets.symmetric(horizontal: 14),
            alignment: Alignment.center,
            decoration: BoxDecoration(color: on ? p.accent : Colors.transparent, borderRadius: BorderRadius.circular(99)),
            child: Text(
              label,
              style: TextStyle(fontWeight: FontWeight.w700, color: on ? p.accentInk : p.muted),
            ),
          ),
        ),
      );
    }

    return Container(
      padding: const EdgeInsets.all(3),
      decoration: BoxDecoration(color: p.surface2, borderRadius: BorderRadius.circular(99)),
      child: Row(mainAxisSize: MainAxisSize.min, children: [part('movie', 'Movies'), part('tv', 'TV')]),
    );
  }
}
