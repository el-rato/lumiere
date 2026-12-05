/// Build settings, passed with `--dart-define-from-file=config/app.json` (see mobile/README.md).
/// The Supabase publishable key is public by design: Row Level Security keeps every table closed to it,
/// and the app reads and writes only through the website's API.
class Config {
  static const siteUrl = String.fromEnvironment('SITE_URL', defaultValue: 'https://lumiere-laz5.vercel.app');
  static const supabaseUrl = String.fromEnvironment('SUPABASE_URL');
  static const supabaseKey = String.fromEnvironment('SUPABASE_PUBLISHABLE_KEY');

  /// Where sign-in links and Google/Discord come back to. The website hands them to the app
  /// (src/app/auth/app/route.ts); Supabase must allow this URL (Authentication → URL Configuration).
  static String get authRedirect => '$siteUrl/auth/app?via=app';

  static String get apiBase => '$siteUrl/api/v1';
}
