import 'dart:async';

import 'package:app_links/app_links.dart';
import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'api.dart';
import 'config.dart';
import 'models.dart';
import 'nudges.dart';
import 'router.dart';

/// Something a signed-out person tapped (Add, Rate, +1…), finished as soon as they've signed in.
class PendingAction {
  PendingAction({required this.done, required this.run});

  /// What we did, e.g. "Added Fight Club to Plan to Watch".
  final String done;
  final Future<void> Function() run;
}

/// Who is signed in, their profile, and a counter that ticks whenever their list changes
/// (screens listen to it to reload).
class AppSession extends ChangeNotifier {
  AppSession._();
  static final instance = AppSession._();

  GoTrueClient get auth => Supabase.instance.client.auth;
  bool get signedIn => auth.currentSession != null;

  Me? me;
  bool loadingMe = false;
  PendingAction? _pending;

  /// Ticks after every list or watchlist change.
  final listChanges = ValueNotifier<int>(0);

  StreamSubscription<AuthState>? _authSub;
  StreamSubscription<Uri>? _linkSub;

  void start() {
    _authSub = auth.onAuthStateChange.listen((state) {
      switch (state.event) {
        case AuthChangeEvent.initialSession:
        case AuthChangeEvent.signedIn:
        case AuthChangeEvent.userUpdated:
          if (state.session != null) {
            loadMe(afterSignIn: state.event == AuthChangeEvent.signedIn);
            unawaited(nudgesSignedIn().catchError((_) {}));
          } else {
            notifyListeners();
          }
        case AuthChangeEvent.signedOut:
          unawaited(nudgesSignedOut());
          me = null;
          _pending = null;
          listChanged();
          notifyListeners();
        default:
          break;
      }
    }, onError: (Object e) {
      showMessage(e is AuthException ? _authMessage(e) : "Couldn't sign you in. Try again.");
    });
    // Links into the app: sign-in links (Supabase handles ?code= itself; we handle ?token_hash=)
    // and website addresses like /movie/550, which open the same screen here.
    _linkSub = AppLinks().uriLinkStream.listen(_handleLink, onError: (_) {});
  }

  @override
  void dispose() {
    _authSub?.cancel();
    _linkSub?.cancel();
    super.dispose();
  }

  void listChanged() => listChanges.value++;

  Future<void> loadMe({bool afterSignIn = false}) async {
    if (!signedIn) {
      me = null;
      notifyListeners();
      return;
    }
    loadingMe = true;
    notifyListeners();
    try {
      me = Me(await api.get('/me'));
    } on ApiException catch (e) {
      if (e.needsSignIn) {
        await auth.signOut();
        me = null;
      }
    } finally {
      loadingMe = false;
      notifyListeners();
    }
    if (afterSignIn) listChanged();
    _continueAfterSignIn();
  }

  /// Runs `action` now when signed in; otherwise opens sign-in and runs it right after.
  Future<void> requireSignIn({required String todo, required String done, required Future<void> Function() action}) async {
    if (signedIn && me == null && !loadingMe) await loadMe();
    if (signedIn && me?.username != null) {
      await action();
      return;
    }
    _pending = PendingAction(done: done, run: action);
    if (signedIn && me != null) {
      router.go('/welcome'); // Signed in but no username yet: that comes first.
    } else {
      router.push('/sign-in', extra: todo);
    }
  }

  void _continueAfterSignIn() {
    final profile = me;
    if (profile == null) return;
    final here = router.routerDelegate.currentConfiguration.uri.path;
    if (profile.username == null) {
      if (here != '/welcome') router.go('/welcome');
      return;
    }
    // The sign-in screen closes itself (it listens to this session); welcome is a top-level page.
    // A brand-new account goes on to rate a few titles, unless it was signing in to save something.
    if (here == '/welcome') router.go(_pending == null ? '/rate' : '/');
    final pending = _pending;
    _pending = null;
    if (pending != null) {
      pending.run().then((_) => showMessage(pending.done), onError: (Object e) => showMessage('$e'));
    }
  }

  Future<void> _handleLink(Uri uri) async {
    final q = uri.queryParameters;
    if (q['error_description'] != null) {
      showMessage(q['error_description']!.replaceAll('+', ' '));
      return;
    }
    final tokenHash = q['token_hash'];
    if (tokenHash != null) {
      try {
        await auth.verifyOTP(tokenHash: tokenHash, type: _otpType(q['type']));
      } on AuthException catch (e) {
        showMessage(_authMessage(e));
      }
      return;
    }
    if (q.containsKey('code')) return; // Supabase finishes these itself.
    final site = Uri.parse(Config.siteUrl);
    if (uri.host == site.host) openSitePath(uri.path);
  }

  OtpType _otpType(String? t) => switch (t) {
        'magiclink' => OtpType.magiclink,
        'signup' => OtpType.signup,
        'invite' => OtpType.invite,
        'recovery' => OtpType.recovery,
        'email_change' => OtpType.emailChange,
        _ => OtpType.email,
      };

  Future<void> signOut({bool everywhere = false}) async {
    await auth.signOut(scope: everywhere ? SignOutScope.global : SignOutScope.local);
    router.go('/');
  }
}

String _authMessage(AuthException e) {
  if (e.statusCode == '429') return 'Too many tries. Wait a minute and try again.';
  return e.message.isNotEmpty ? e.message : "Couldn't sign you in. Try again.";
}

String authMessage(AuthException e) => _authMessage(e);

final session = AppSession.instance;
