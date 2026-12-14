import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../api.dart';
import '../config.dart';
import '../models.dart';
import '../nudges.dart';
import '../router.dart';
import '../session.dart';
import '../theme.dart';
import '../widgets/actions.dart';
import '../widgets/common.dart';

/// Settings: Profile · Account · Preferences · About. Same settings as the website's /settings.
class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key});

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  @override
  void initState() {
    super.initState();
    if (session.signedIn) session.loadMe();
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: session,
      builder: (context, _) {
        final me = session.me;
        if (!session.signedIn) {
          return Scaffold(
            appBar: AppBar(title: const Text('Settings')),
            body: ListView(children: [
              EmptyState(
                title: 'Sign in to change your settings',
                action: FilledButton(onPressed: () => context.push('/sign-in'), child: const Text('Sign in')),
              ),
              const _About(),
            ]),
          );
        }
        if (me == null) return Scaffold(appBar: AppBar(title: const Text('Settings')), body: const Center(child: CircularProgressIndicator()));
        return DefaultTabController(
          length: 4,
          child: Scaffold(
            appBar: AppBar(
              title: const Text('Settings'),
              bottom: const TabBar(
                isScrollable: true,
                tabs: [Tab(text: 'Profile'), Tab(text: 'Account'), Tab(text: 'Preferences'), Tab(text: 'About')],
              ),
            ),
            body: TabBarView(
              children: [
                _ProfileTab(me: me),
                _AccountTab(me: me),
                _PreferencesTab(me: me),
                ListView(children: const [_About()]),
              ],
            ),
          ),
        );
      },
    );
  }
}

class _Section extends StatelessWidget {
  const _Section({required this.title, required this.children});
  final String title;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(title, style: Theme.of(context).textTheme.titleMedium),
              const SizedBox(height: 12),
              ...children,
            ],
          ),
        ),
      ),
    );
  }
}

/// Saves a settings form and shows the server's message.
Future<bool> _save(Future<Json> Function() send) async {
  try {
    final r = await send();
    showMessage((r['message'] as String?) ?? 'Saved.');
    await session.loadMe();
    return true;
  } on ApiException catch (e) {
    showMessage(e.message);
    return false;
  }
}

// --- Profile --------------------------------------------------------------------------

class _ProfileTab extends StatefulWidget {
  const _ProfileTab({required this.me});
  final Me me;

  @override
  State<_ProfileTab> createState() => _ProfileTabState();
}

class _ProfileTabState extends State<_ProfileTab> {
  late final _username = TextEditingController(text: widget.me.username);
  late final _bio = TextEditingController(text: widget.me.bio ?? '');
  late double _focus = widget.me.bannerFocus.toDouble();
  bool _busy = false;

  @override
  void dispose() {
    _username.dispose();
    _bio.dispose();
    super.dispose();
  }

  Future<void> _pick(String kind) async {
    final picked = await ImagePicker().pickImage(
      source: ImageSource.gallery,
      // Resized on the phone first, like the website does in the browser.
      maxWidth: kind == 'avatar' ? 512 : 1600,
      maxHeight: kind == 'avatar' ? 512 : 900,
      imageQuality: 85,
    );
    if (picked == null) return;
    setState(() => _busy = true);
    final bytes = await picked.readAsBytes();
    await _save(() => api.upload('/me/images',
        fields: {'kind': kind, 'focus': '${_focus.round()}'}, bytes: bytes, filename: picked.name));
    if (mounted) setState(() => _busy = false);
  }

  Future<void> _remove(String kind) async {
    if (!await confirm(context, title: kind == 'avatar' ? 'Remove your picture?' : 'Remove your banner?', action: 'Remove')) return;
    setState(() => _busy = true);
    await _save(() => api.delete('/me/images', {'kind': kind}));
    if (mounted) setState(() => _busy = false);
  }

  @override
  Widget build(BuildContext context) {
    final me = widget.me;
    final p = context.palette;
    return ListView(
      padding: const EdgeInsets.only(bottom: 32),
      children: [
        _Section(title: 'Picture and banner', children: [
          Row(
            children: [
              Avatar(url: me.avatarUrl, name: me.username ?? '', size: 72),
              const SizedBox(width: 16),
              Expanded(
                child: Wrap(spacing: 8, runSpacing: 8, children: [
                  OutlinedButton(onPressed: _busy ? null : () => _pick('avatar'), child: const Text('Change picture')),
                  if (me.avatarUrl != null) TextButton(onPressed: _busy ? null : () => _remove('avatar'), child: const Text('Remove')),
                ]),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Container(
            height: 110,
            clipBehavior: Clip.antiAlias,
            decoration: BoxDecoration(color: p.surface2, borderRadius: BorderRadius.circular(14), border: Border.all(color: p.line)),
            child: me.bannerUrl == null
                ? Center(child: Text('No banner: your profile shows a backdrop from your list.', style: TextStyle(color: p.muted, fontSize: 13), textAlign: TextAlign.center))
                : CachedNetworkImage(imageUrl: me.bannerUrl!, fit: BoxFit.cover, width: double.infinity, alignment: Alignment(0, _focus / 50 - 1)),
          ),
          if (me.bannerUrl != null) ...[
            const SizedBox(height: 8),
            Text('Which part stays in view', style: TextStyle(color: p.muted, fontSize: 13)),
            Slider(
              value: _focus,
              max: 100,
              divisions: 20,
              label: _focus.round() <= 25 ? 'Top' : _focus.round() >= 75 ? 'Bottom' : 'Middle',
              onChanged: (v) => setState(() => _focus = v),
              onChangeEnd: (v) => _save(() => api.patch('/me/banner-focus', {'focus': v.round()})),
            ),
          ],
          const SizedBox(height: 8),
          Wrap(spacing: 8, children: [
            OutlinedButton(onPressed: _busy ? null : () => _pick('banner'), child: const Text('Change banner')),
            if (me.bannerUrl != null) TextButton(onPressed: _busy ? null : () => _remove('banner'), child: const Text('Remove')),
          ]),
          if (_busy) const Padding(padding: EdgeInsets.only(top: 12), child: LinearProgressIndicator()),
        ]),
        _Section(title: 'About you', children: [
          TextField(
            controller: _username,
            maxLength: 20,
            autocorrect: false,
            decoration: InputDecoration(
              labelText: 'Username',
              helperText: 'Your profile lives at /u/${_username.text.isEmpty ? 'your-name' : _username.text}. Old links to it stop working.',
              helperMaxLines: 2,
            ),
            onChanged: (_) => setState(() {}),
          ),
          const SizedBox(height: 8),
          TextField(
            controller: _bio,
            maxLength: 200,
            maxLines: 4,
            minLines: 2,
            decoration: const InputDecoration(labelText: 'Bio', helperText: 'A line or two about what you like to watch.'),
          ),
          const SizedBox(height: 8),
          FilledButton(
            onPressed: () => _save(() => api.patch('/me', {'username': _username.text.trim(), 'bio': _bio.text.trim()})),
            child: const Text('Save profile'),
          ),
        ]),
      ],
    );
  }
}

// --- Account ------------------------------------------------------------------------------

class _AccountTab extends StatefulWidget {
  const _AccountTab({required this.me});
  final Me me;

  @override
  State<_AccountTab> createState() => _AccountTabState();
}

class _AccountTabState extends State<_AccountTab> {
  final _email = TextEditingController();
  final _password = TextEditingController();
  final _confirm = TextEditingController();

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    _confirm.dispose();
    super.dispose();
  }

  Future<void> _changeEmail() async {
    final email = _email.text.trim().toLowerCase();
    if (!RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$').hasMatch(email)) return showMessage('Enter a valid email address.');
    if (email == widget.me.email?.toLowerCase()) return showMessage("That's already your email.");
    try {
      await session.auth.updateUser(
        UserAttributes(email: email),
        emailRedirectTo: '${Config.siteUrl}/auth/callback?next=${Uri.encodeComponent('/settings?updated=email#account')}',
      );
      _email.clear();
      showMessage('Almost done: open the confirmation link sent to $email${widget.me.email != null ? ' (and the one sent to ${widget.me.email})' : ''}.');
    } on AuthException catch (e) {
      showMessage(e.code == 'email_exists' ? 'Another account already uses that email.' : authMessage(e));
    }
  }

  Future<void> _setPassword() async {
    final pw = _password.text;
    if (pw.length < 8) return showMessage('Use at least 8 characters.');
    if (pw.length > 72) return showMessage('Use at most 72 characters.');
    if (pw != _confirm.text) return showMessage("The two passwords don't match.");
    try {
      await session.auth.updateUser(UserAttributes(password: pw));
      _password.clear();
      _confirm.clear();
      showMessage('Password saved. You can now sign in with your email and this password.');
      await session.loadMe();
    } on AuthException catch (e) {
      showMessage(switch (e.code) {
        'same_password' => "That's already your password.",
        'weak_password' => 'That password is too easy to guess. Try a longer one.',
        'reauthentication_needed' => 'For safety, sign out and back in, then set your password within a few minutes.',
        _ => authMessage(e),
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final me = widget.me;
    final p = context.palette;
    const names = {'google': 'Google', 'discord': 'Discord', 'email': 'Email'};
    return ListView(
      padding: const EdgeInsets.only(bottom: 32),
      children: [
        _Section(title: 'Email', children: [
          Text(me.email == null ? 'No email on this account.' : 'Now: ${me.email}', style: TextStyle(color: p.muted)),
          const SizedBox(height: 12),
          TextField(controller: _email, keyboardType: TextInputType.emailAddress, decoration: const InputDecoration(labelText: 'New email')),
          const SizedBox(height: 12),
          FilledButton(onPressed: _changeEmail, child: const Text('Change email')),
        ]),
        _Section(title: 'Password', children: [
          Text(
            me.hasPassword
                ? 'You can sign in with your email and password. Set a new one here.'
                : 'Optional. Set one to sign in with your email and a password instead of a link.',
            style: TextStyle(color: p.muted),
          ),
          const SizedBox(height: 12),
          TextField(controller: _password, obscureText: true, decoration: const InputDecoration(labelText: 'New password', helperText: 'At least 8 characters.')),
          const SizedBox(height: 12),
          TextField(controller: _confirm, obscureText: true, decoration: const InputDecoration(labelText: 'Type it again')),
          const SizedBox(height: 12),
          FilledButton(onPressed: _setPassword, child: Text(me.hasPassword ? 'Change password' : 'Set password')),
        ]),
        _Section(title: 'Ways you sign in', children: [
          Wrap(spacing: 8, runSpacing: 8, children: [
            for (final pr in me.providers) Chip(label: Text(names[pr] ?? pr)),
            if (me.hasPassword) const Chip(label: Text('Password')),
          ]),
          const SizedBox(height: 8),
          Text('Signing in with Google using the same email as this account lands you here too.', style: TextStyle(color: p.muted, fontSize: 13)),
        ]),
        _Section(title: 'Sessions', children: [
          OutlinedButton(onPressed: () => session.signOut(), child: const Text('Sign out')),
          const SizedBox(height: 8),
          OutlinedButton(
            onPressed: () async {
              if (await confirm(context, title: 'Sign out on every device?', message: 'You’ll need to sign in again everywhere, including the website.', action: 'Sign out')) {
                await session.signOut(everywhere: true);
              }
            },
            child: const Text('Sign out on every device'),
          ),
        ]),
        _Section(title: 'Your data', children: [
          Text('A file with everything we keep about you: your list, scores, notes, watchlists, reviews and profile. It opens in your browser to save.',
              style: TextStyle(color: p.muted)),
          const SizedBox(height: 12),
          OutlinedButton.icon(
            icon: const Icon(Icons.download_outlined),
            onPressed: () async {
              try {
                final url = (await api.post('/me/export-link'))['url'] as String?;
                if (url != null) await openExternal(url);
              } on ApiException catch (e) {
                showMessage(e.message);
              }
            },
            label: const Text('Download your data'),
          ),
        ]),
        _Section(title: 'Delete account', children: [
          Text(
            "This removes your profile, list, scores, notes, watchlists, reviews and pictures right away. It can't be undone.",
            style: TextStyle(color: p.muted),
          ),
          const SizedBox(height: 12),
          OutlinedButton(
            style: OutlinedButton.styleFrom(foregroundColor: p.accent, side: BorderSide(color: p.accent)),
            onPressed: () => _deleteAccount(context, me),
            child: const Text('Delete my account'),
          ),
        ]),
      ],
    );
  }
}

/// Asks for the username, then deletes the account for good and signs out.
Future<void> _deleteAccount(BuildContext context, Me me) async {
  final username = me.username ?? 'delete';
  final controller = TextEditingController();
  final ok = await showDialog<bool>(
    context: context,
    builder: (context) => StatefulBuilder(
      builder: (context, setDialog) => AlertDialog(
        title: const Text('Delete your account?'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text("Everything goes right away and can't be brought back. Download your data first if you want a copy."),
            const SizedBox(height: 16),
            TextField(
              controller: controller,
              autocorrect: false,
              onChanged: (_) => setDialog(() {}),
              decoration: InputDecoration(labelText: 'Type $username to confirm'),
            ),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Cancel')),
          FilledButton(
            onPressed: controller.text.trim().toLowerCase() == username.toLowerCase() ? () => Navigator.pop(context, true) : null,
            child: const Text('Delete'),
          ),
        ],
      ),
    ),
  );
  if (ok != true) return;
  try {
    await api.post('/me/delete', {'confirm': controller.text.trim()});
    await session.signOut();
    if (context.mounted) context.go('/');
    showMessage('Your account and everything on it has been deleted.');
  } on ApiException catch (e) {
    showMessage(e.message);
  }
}

// --- Preferences --------------------------------------------------------------------------

class _PreferencesTab extends StatefulWidget {
  const _PreferencesTab({required this.me});
  final Me me;

  @override
  State<_PreferencesTab> createState() => _PreferencesTabState();
}

class _PreferencesTabState extends State<_PreferencesTab> {
  late bool _public = widget.me.visibility != 'private';
  late String _region = widget.me.region;
  late bool _autoPlan = widget.me.autoPlan;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final regions = widget.me.regions;
    return ListView(
      padding: const EdgeInsets.only(bottom: 32),
      children: [
        _Section(title: 'Preferences', children: [
          SwitchListTile(
            contentPadding: EdgeInsets.zero,
            value: _public,
            onChanged: (v) => setState(() => _public = v),
            title: const Text('Public profile', style: TextStyle(fontWeight: FontWeight.w600)),
            subtitle: Text(_public ? 'Anyone can see your profile and list.' : 'Only you can see your profile and list.'),
          ),
          const SizedBox(height: 8),
          DropdownButtonFormField<String>(
            initialValue: regions.any((r) => r.value == _region) ? _region : null,
            isExpanded: true,
            decoration: const InputDecoration(labelText: 'Your country', helperText: 'Used for where-to-watch.'),
            items: [for (final r in regions) DropdownMenuItem(value: r.value, child: Text(r.label))],
            onChanged: (v) => setState(() => _region = v ?? _region),
          ),
          const SizedBox(height: 8),
          SwitchListTile(
            contentPadding: EdgeInsets.zero,
            value: _autoPlan,
            onChanged: (v) => setState(() => _autoPlan = v),
            title: const Text('Add to Plan to Watch with watchlists', style: TextStyle(fontWeight: FontWeight.w600)),
            subtitle: Text('Adding a title to a watchlist also adds it to your list as Plan to Watch, if it isn’t there yet.',
                style: TextStyle(color: p.muted)),
          ),
          const SizedBox(height: 12),
          FilledButton(
            onPressed: () => _save(() => api.patch('/me/preferences', {
                  'visibility': _public ? 'public' : 'private',
                  'region': _region,
                  'autoPlan': _autoPlan,
                })),
            child: const Text('Save preferences'),
          ),
        ]),
        const _Section(title: 'Notifications', children: [_NudgeSwitch()]),
      ],
    );
  }
}

/// Evening reminders: kept on this phone only, so it applies right away, no Save.
class _NudgeSwitch extends StatefulWidget {
  const _NudgeSwitch();

  @override
  State<_NudgeSwitch> createState() => _NudgeSwitchState();
}

class _NudgeSwitchState extends State<_NudgeSwitch> {
  bool? _on;

  @override
  void initState() {
    super.initState();
    nudgesOn().then((on) => mounted ? setState(() => _on = on) : null);
  }

  @override
  Widget build(BuildContext context) {
    return SwitchListTile(
      contentPadding: EdgeInsets.zero,
      value: _on ?? true,
      onChanged: _on == null
          ? null
          : (v) {
              setState(() => _on = v);
              setNudgesOn(v);
            },
      title: const Text('Evening reminders', style: TextStyle(fontWeight: FontWeight.w600)),
      subtitle: Text('Up to 3 a week: new episodes, shows you paused, and picks from your Plan to Watch.',
          style: TextStyle(color: context.palette.muted)),
    );
  }
}

// --- About -------------------------------------------------------------------------------------

class _About extends StatelessWidget {
  const _About();

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _Section(title: 'About Lumiere', children: [
          FutureBuilder<PackageInfo>(
            future: PackageInfo.fromPlatform(),
            builder: (context, snap) => Text(
              snap.hasData ? 'Version ${snap.data!.version} (${snap.data!.buildNumber})' : ' ',
              style: TextStyle(color: p.muted),
            ),
          ),
          const SizedBox(height: 8),
          ListTile(
            contentPadding: EdgeInsets.zero,
            leading: const Icon(Icons.public),
            title: const Text('Open the website'),
            onTap: () => openExternal(Config.siteUrl),
          ),
          ListTile(
            contentPadding: EdgeInsets.zero,
            leading: const Icon(Icons.privacy_tip_outlined),
            title: const Text('Privacy policy'),
            onTap: () => openExternal('${Config.siteUrl}/privacy'),
          ),
          ListTile(
            contentPadding: EdgeInsets.zero,
            leading: const Icon(Icons.description_outlined),
            title: const Text('Terms'),
            onTap: () => openExternal('${Config.siteUrl}/terms'),
          ),
        ]),
        const TmdbAttribution(),
      ],
    );
  }
}
