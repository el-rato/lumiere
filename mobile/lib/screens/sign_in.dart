import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../config.dart';
import '../session.dart';
import '../theme.dart';
import '../widgets/common.dart';

/// Google, Discord or an email link; a password only for accounts that set one in Settings.
/// There's no password sign-up, same as the website.
///
/// Discord is hidden until it's switched on in Supabase (Authentication > Sign In / Providers),
/// like the website's SHOW_DISCORD in src/app/sign-in/page.tsx. Flip both together.
const showDiscord = false;

class SignInScreen extends StatefulWidget {
  const SignInScreen({super.key, this.reason});

  /// What the person was doing, e.g. "add Fight Club to Plan to Watch".
  final String? reason;

  @override
  State<SignInScreen> createState() => _SignInScreenState();
}

class _SignInScreenState extends State<SignInScreen> {
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _usePassword = false;
  bool _busy = false;
  String? _error;
  String? _sent;

  @override
  void initState() {
    super.initState();
    session.addListener(_closeWhenSignedIn);
  }

  /// Signing in finishes outside this screen (a browser or email link hands the app a code), so
  /// close as soon as the account has loaded. No username yet: the session sends them to /welcome.
  void _closeWhenSignedIn() {
    if (!mounted || session.me?.username == null) return;
    session.removeListener(_closeWhenSignedIn);
    if (context.canPop()) {
      context.pop();
    } else {
      context.go('/');
    }
  }

  @override
  void dispose() {
    session.removeListener(_closeWhenSignedIn);
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _run(Future<void> Function() fn) async {
    setState(() {
      _busy = true;
      _error = null;
      _sent = null;
    });
    try {
      await fn();
    } on AuthException catch (e) {
      setState(() => _error = authMessage(e));
    } catch (_) {
      setState(() => _error = "Couldn't reach the sign-in service. Check your connection and try again.");
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _provider(OAuthProvider provider) => _run(() async {
        await session.auth.signInWithOAuth(
          provider,
          redirectTo: Config.authRedirect,
          authScreenLaunchMode: LaunchMode.externalApplication,
        );
      });

  bool _validEmail(String v) => RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$').hasMatch(v);

  Future<void> _emailLink() async {
    final email = _email.text.trim().toLowerCase();
    if (!_validEmail(email)) {
      setState(() => _error = 'Enter a valid email address.');
      return;
    }
    await _run(() async {
      await session.auth.signInWithOtp(email: email, emailRedirectTo: Config.authRedirect, shouldCreateUser: true);
      setState(() => _sent = 'Check $email for your sign-in link, then open it on this phone.');
    });
  }

  Future<void> _passwordSignIn() async {
    final email = _email.text.trim().toLowerCase();
    if (!_validEmail(email)) {
      setState(() => _error = 'Enter a valid email address.');
      return;
    }
    if (_password.text.isEmpty) {
      setState(() => _error = 'Enter your password.');
      return;
    }
    await _run(() async {
      try {
        await session.auth.signInWithPassword(email: email, password: _password.text);
      } on AuthException catch (e) {
        if (e.statusCode == '429') rethrow;
        throw AuthException('Wrong email or password. No password yet? Use an email link, then set one in Settings.');
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Scaffold(
      appBar: AppBar(title: const Text('Sign in')),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(20),
          children: [
            Text('Welcome to Lumiere', style: Theme.of(context).textTheme.headlineMedium),
            const SizedBox(height: 6),
            Text(
              widget.reason != null
                  ? 'Sign in to ${widget.reason}. We’ll finish it as soon as you’re in.'
                  : 'Keep track of what you watch, rate it, and pick up where you left off.',
              style: TextStyle(color: p.muted, fontSize: 15),
            ),
            const SizedBox(height: 24),
            OutlinedButton.icon(
              onPressed: _busy ? null : () => _provider(OAuthProvider.google),
              icon: const Text('G', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 18)),
              label: const Text('Continue with Google'),
            ),
            if (showDiscord) ...[
              const SizedBox(height: 10),
              OutlinedButton.icon(
                onPressed: _busy ? null : () => _provider(OAuthProvider.discord),
                icon: const Icon(Icons.forum_outlined),
                label: const Text('Continue with Discord'),
              ),
            ],
            const SizedBox(height: 24),
            Row(children: [
              const Expanded(child: Divider()),
              Padding(padding: const EdgeInsets.symmetric(horizontal: 12), child: Text('or with email', style: TextStyle(color: p.muted))),
              const Expanded(child: Divider()),
            ]),
            const SizedBox(height: 16),
            TextField(
              controller: _email,
              keyboardType: TextInputType.emailAddress,
              autofillHints: const [AutofillHints.email],
              textInputAction: _usePassword ? TextInputAction.next : TextInputAction.send,
              onSubmitted: (_) => _usePassword ? null : _emailLink(),
              decoration: const InputDecoration(labelText: 'Email'),
            ),
            if (_usePassword) ...[
              const SizedBox(height: 12),
              TextField(
                controller: _password,
                obscureText: true,
                autofillHints: const [AutofillHints.password],
                textInputAction: TextInputAction.done,
                onSubmitted: (_) => _passwordSignIn(),
                decoration: const InputDecoration(labelText: 'Password'),
              ),
            ],
            const SizedBox(height: 12),
            FilledButton(
              onPressed: _busy ? null : (_usePassword ? _passwordSignIn : _emailLink),
              child: _busy
                  ? const SizedBox.square(dimension: 20, child: CircularProgressIndicator(strokeWidth: 2))
                  : Text(_usePassword ? 'Sign in' : 'Email me a sign-in link'),
            ),
            TextButton(
              onPressed: _busy ? null : () => setState(() => _usePassword = !_usePassword),
              child: Text(_usePassword ? 'Use an email link instead' : 'I have a password'),
            ),
            if (_error != null)
              Padding(
                padding: const EdgeInsets.only(top: 8),
                child: Text(_error!, style: TextStyle(color: p.dropped, fontWeight: FontWeight.w600)),
              ),
            if (_sent != null)
              Padding(
                padding: const EdgeInsets.only(top: 8),
                child: Text(_sent!, style: TextStyle(color: p.watching, fontWeight: FontWeight.w600)),
              ),
            const SizedBox(height: 24),
            Text.rich(
              TextSpan(children: [
                const TextSpan(text: 'By signing in you agree to the '),
                WidgetSpan(
                  alignment: PlaceholderAlignment.baseline,
                  baseline: TextBaseline.alphabetic,
                  child: GestureDetector(
                    onTap: () => openExternal('${Config.siteUrl}/terms'),
                    child: Text('Terms', style: TextStyle(color: p.muted, decoration: TextDecoration.underline, fontSize: 13)),
                  ),
                ),
                const TextSpan(text: ' and '),
                WidgetSpan(
                  alignment: PlaceholderAlignment.baseline,
                  baseline: TextBaseline.alphabetic,
                  child: GestureDetector(
                    onTap: () => openExternal('${Config.siteUrl}/privacy'),
                    child: Text('Privacy policy', style: TextStyle(color: p.muted, decoration: TextDecoration.underline, fontSize: 13)),
                  ),
                ),
                const TextSpan(text: '.'),
              ]),
              style: TextStyle(color: p.muted, fontSize: 13),
            ),
          ],
        ),
      ),
    );
  }
}
