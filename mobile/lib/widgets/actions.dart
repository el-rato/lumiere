import 'package:flutter/material.dart';

import '../api.dart';
import '../models.dart';
import '../router.dart';
import '../session.dart';
import '../theme.dart';
import 'status.dart';

/// Runs a list change. Signed out, it opens sign-in first and finishes the change right after,
/// like the website. Errors show as a short message. Returns true when the change was saved now.
Future<bool> listAction({
  required String todo,
  required String done,
  required Future<void> Function() run,
  bool announce = false,
}) async {
  var saved = false;
  Future<void> wrapped() async {
    await run();
    saved = true;
    session.listChanged();
  }

  try {
    await session.requireSignIn(todo: todo, done: done, action: wrapped);
    if (saved && announce) showMessage(done);
  } on ApiException catch (e) {
    if (e.needsSignIn) {
      await session.auth.signOut();
      await session.requireSignIn(todo: todo, done: done, action: wrapped);
    } else {
      showMessage(e.message);
    }
  }
  return saved;
}

/// Pick a status. Returns the status, or `remove` to take the title off the list, or null when dismissed.
class StatusChoice {
  const StatusChoice(this.status);
  const StatusChoice.remove() : status = null;
  final ListStatus? status;
  bool get remove => status == null;
}

Future<StatusChoice?> pickStatus(BuildContext context, {required MediaType mediaType, ListStatus? current, String? title}) {
  return showModalBottomSheet<StatusChoice>(
    context: context,
    builder: (context) {
      final p = context.palette;
      return SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 0, 20, 8),
              child: Text(title ?? 'Set status', style: Theme.of(context).textTheme.titleMedium, maxLines: 1, overflow: TextOverflow.ellipsis),
            ),
            for (final s in ListStatus.forType(mediaType))
              ListTile(
                leading: Icon(s.icon, color: s.color(context)),
                title: Text(s.label(mediaType), style: const TextStyle(fontWeight: FontWeight.w600)),
                trailing: s == current ? Icon(Icons.check, color: p.text) : null,
                selected: s == current,
                onTap: () => Navigator.pop(context, StatusChoice(s)),
              ),
            if (current != null) ...[
              const Divider(),
              ListTile(
                leading: Icon(Icons.delete_outline, color: p.dropped),
                title: Text('Remove from my list', style: TextStyle(color: p.dropped, fontWeight: FontWeight.w600)),
                onTap: () => Navigator.pop(context, const StatusChoice.remove()),
              ),
            ],
            const SizedBox(height: 8),
          ],
        ),
      );
    },
  );
}

/// Pick a score 1–10 with its plain-language meaning. Returns 0 for "no score", null when dismissed.
Future<int?> pickScore(BuildContext context, {int? current}) {
  return showModalBottomSheet<int>(
    context: context,
    isScrollControlled: true,
    builder: (context) {
      final p = context.palette;
      return SafeArea(
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 0, 20, 8),
                child: Text('Your score', style: Theme.of(context).textTheme.titleMedium),
              ),
              for (var s = 10; s >= 1; s--)
                ListTile(
                  dense: true,
                  leading: SizedBox(
                    width: 32,
                    child: Text('$s', style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
                  ),
                  title: Text(scoreLabels[s]!, style: const TextStyle(fontWeight: FontWeight.w600)),
                  trailing: s == current ? Icon(Icons.check, color: p.text) : null,
                  selected: s == current,
                  onTap: () => Navigator.pop(context, s),
                ),
              if (current != null) ...[
                const Divider(),
                ListTile(
                  leading: Icon(Icons.star_border, color: p.muted),
                  title: const Text('Remove my score'),
                  onTap: () => Navigator.pop(context, 0),
                ),
              ],
              const SizedBox(height: 8),
            ],
          ),
        ),
      );
    },
  );
}

/// Ask for a name, e.g. for a new watchlist.
Future<String?> askText(BuildContext context, {required String title, required String label, String action = 'Create', String initial = ''}) {
  final controller = TextEditingController(text: initial);
  return showDialog<String>(
    context: context,
    builder: (context) => AlertDialog(
      title: Text(title),
      content: TextField(
        controller: controller,
        autofocus: true,
        maxLength: 80,
        textCapitalization: TextCapitalization.sentences,
        decoration: InputDecoration(labelText: label),
        onSubmitted: (v) => Navigator.pop(context, v.trim()),
      ),
      actions: [
        TextButton(onPressed: () => Navigator.pop(context), child: const Text('Cancel')),
        FilledButton(onPressed: () => Navigator.pop(context, controller.text.trim()), child: Text(action)),
      ],
    ),
  );
}

Future<bool> confirm(BuildContext context, {required String title, String? message, String action = 'Delete'}) async {
  final ok = await showDialog<bool>(
    context: context,
    builder: (context) => AlertDialog(
      title: Text(title),
      content: message == null ? null : Text(message),
      actions: [
        TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Cancel')),
        FilledButton(onPressed: () => Navigator.pop(context, true), child: Text(action)),
      ],
    ),
  );
  return ok == true;
}

/// Quick status from a poster (long-press), which only knows the TMDB id; the server imports the
/// title first if nobody has opened it yet.
Future<void> quickStatusFromCard(BuildContext context, TitleCard card) async {
  final choice = await pickStatus(context, mediaType: card.mediaType, current: card.entry?.status, title: card.name);
  if (choice == null) return;
  final status = choice.status;
  await listAction(
    todo: status == null ? 'remove ${card.name} from your list' : 'add ${card.name} to ${status.label(card.mediaType)}',
    done: status == null ? 'Removed ${card.name} from your list' : 'Added ${card.name} to ${status.label(card.mediaType)}',
    announce: true,
    run: () => api.quickStatus(card.mediaType, card.tmdbId, status?.api ?? 'remove'),
  );
}

/// A few lines of text in a bottom sheet (notes, reviews). Returns the text, or null when dismissed.
Future<String?> askLongText(
  BuildContext context, {
  required String title,
  String? hint,
  String? help,
  String initial = '',
  int maxLength = 500,
  int minLength = 0,
  String action = 'Save',
}) {
  final controller = TextEditingController(text: initial);
  return showModalBottomSheet<String>(
    context: context,
    isScrollControlled: true,
    builder: (context) {
      final p = context.palette;
      return Padding(
        padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
        child: SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
            child: StatefulBuilder(
              builder: (context, setSheet) => Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(title, style: Theme.of(context).textTheme.titleLarge),
                  if (help != null) ...[
                    const SizedBox(height: 4),
                    Text(help, style: TextStyle(color: p.muted, fontSize: 13)),
                  ],
                  const SizedBox(height: 12),
                  TextField(
                    controller: controller,
                    autofocus: true,
                    minLines: 4,
                    maxLines: 8,
                    maxLength: maxLength,
                    textCapitalization: TextCapitalization.sentences,
                    onChanged: (_) => setSheet(() {}),
                    decoration: InputDecoration(hintText: hint, border: const OutlineInputBorder()),
                  ),
                  const SizedBox(height: 8),
                  FilledButton(
                    onPressed: controller.text.trim().length < minLength ? null : () => Navigator.pop(context, controller.text.trim()),
                    child: Text(action),
                  ),
                ],
              ),
            ),
          ),
        ),
      );
    },
  );
}
