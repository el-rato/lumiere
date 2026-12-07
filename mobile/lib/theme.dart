import 'dart:ui';

import 'package:flutter/material.dart';

/// Lumiere's "noir" look, matching the website (src/app/globals.css): true black and warm
/// silver-screen white, no colour accent; the posters bring the colour. Light mode is ink on paper.
/// Cards are translucent tints; bars floating over content are [Glass].
@immutable
class Palette extends ThemeExtension<Palette> {
  const Palette({
    required this.bg,
    required this.surface,
    required this.surface2,
    required this.line,
    required this.glass,
    required this.glassSolid,
    required this.glassFilter,
    required this.text,
    required this.muted,
    required this.accent,
    required this.accentInk,
    required this.watching,
    required this.completed,
    required this.onHold,
    required this.dropped,
    required this.plan,
    required this.statusInk,
  });

  final Color bg, surface, surface2, line, glass, glassSolid, text, muted, accent, accentInk;

  /// Dims (dark) or lifts (light) whatever is behind the glass, so text on it passes AA even over a white (or black) poster.
  final ColorFilter glassFilter;
  final Color watching, completed, onHold, dropped, plan, statusInk;

  static const dark = Palette(
    bg: Color(0xFF0A0A0A),
    surface: Color(0x0BFFFFFF),
    surface2: Color(0x16FFFFFF),
    line: Color(0x1CFFFFFF),
    glass: Color(0xA30E0E0E),
    glassSolid: Color(0xFF141414),
    glassFilter: ColorFilter.matrix([0.45, 0, 0, 0, 0, 0, 0.45, 0, 0, 0, 0, 0, 0.45, 0, 0, 0, 0, 0, 1, 0]),
    text: Color(0xFFECE7DF),
    muted: Color(0xFFA19B92),
    accent: Color(0xFFECE7DF),
    accentInk: Color(0xFF0A0A0A),
    watching: Color(0xFF7FCF96),
    completed: Color(0xFF8FB3E6),
    onHold: Color(0xFFDCBC5C),
    dropped: Color(0xFFE88080),
    plan: Color(0xFFBCAEE8),
    statusInk: Color(0xFF0A0A0A),
  );

  static const light = Palette(
    bg: Color(0xFFEFECE6),
    surface: Color(0x9EFFFFFF),
    surface2: Color(0x1446371E),
    line: Color(0x26281E0F),
    glass: Color(0xADFAF8F4),
    glassSolid: Color(0xFFF8F6F2),
    glassFilter: ColorFilter.matrix([0.64, 0, 0, 0, 122, 0, 0.64, 0, 0, 122, 0, 0, 0.64, 0, 122, 0, 0, 0, 1, 0]),
    text: Color(0xFF111111),
    muted: Color(0xFF57524B),
    accent: Color(0xFF111111),
    accentInk: Color(0xFFF8F6F2),
    watching: Color(0xFF1F6B3A),
    completed: Color(0xFF1F4F9A),
    onHold: Color(0xFF7A5600),
    dropped: Color(0xFFA32020),
    plan: Color(0xFF5B3AA8),
    statusInk: Color(0xFFFFFFFF),
  );

  @override
  Palette copyWith() => this;

  @override
  Palette lerp(Palette? other, double t) => t < 0.5 || other == null ? this : other;
}

/// Frosted glass: a tint over the blurred, dimmed content behind it. Solid when the
/// system asks for high contrast or no animations (Android has no reduce-transparency setting).
class Glass extends StatelessWidget {
  const Glass({super.key, required this.child, this.radius = BorderRadius.zero, this.border});
  final Widget child;
  final BorderRadius radius;
  final BoxBorder? border;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final solid = MediaQuery.highContrastOf(context) || MediaQuery.disableAnimationsOf(context);
    final box = DecoratedBox(
      decoration: BoxDecoration(color: solid ? p.glassSolid : p.glass, borderRadius: radius, border: border),
      child: child,
    );
    if (solid) return box;
    return ClipRRect(
      borderRadius: radius,
      child: BackdropFilter(
        filter: ImageFilter.compose(outer: p.glassFilter, inner: ImageFilter.blur(sigmaX: 20, sigmaY: 20)),
        child: box,
      ),
    );
  }
}

extension PaletteOf on BuildContext {
  Palette get palette => Theme.of(this).extension<Palette>()!;
}

const _display = 'PlayfairDisplay';

ThemeData buildTheme(Brightness brightness) {
  final p = brightness == Brightness.dark ? Palette.dark : Palette.light;
  final scheme = ColorScheme(
    brightness: brightness,
    primary: p.accent,
    onPrimary: p.accentInk,
    secondary: p.muted,
    onSecondary: p.bg,
    error: p.dropped,
    onError: p.statusInk,
    surface: p.bg,
    onSurface: p.text,
    surfaceContainerLowest: p.bg,
    surfaceContainerLow: p.surface,
    surfaceContainer: p.surface,
    surfaceContainerHigh: p.surface2,
    surfaceContainerHighest: p.surface2,
    onSurfaceVariant: p.muted,
    outline: p.line,
    outlineVariant: p.line,
  );
  // Same fonts as the website: Plus Jakarta Sans for text, Playfair Display for big headings.
  final base = ThemeData(useMaterial3: true, colorScheme: scheme, brightness: brightness, fontFamily: 'PlusJakartaSans');
  final text = base.textTheme.apply(bodyColor: p.text, displayColor: p.text);
  return base.copyWith(
    scaffoldBackgroundColor: p.bg,
    extensions: [p],
    textTheme: text.copyWith(
      displayLarge: text.displayLarge?.copyWith(fontFamily: _display, fontWeight: FontWeight.w900),
      displayMedium: text.displayMedium?.copyWith(fontFamily: _display, fontWeight: FontWeight.w900),
      displaySmall: text.displaySmall?.copyWith(fontFamily: _display, fontWeight: FontWeight.w900),
      headlineLarge: text.headlineLarge?.copyWith(fontFamily: _display, fontWeight: FontWeight.w900, letterSpacing: -0.5),
      headlineMedium: text.headlineMedium?.copyWith(fontFamily: _display, fontWeight: FontWeight.w900, letterSpacing: -0.3),
      headlineSmall: text.headlineSmall?.copyWith(fontFamily: _display, fontWeight: FontWeight.w700),
      titleLarge: text.titleLarge?.copyWith(fontFamily: _display, fontWeight: FontWeight.w700),
      titleMedium: text.titleMedium?.copyWith(fontWeight: FontWeight.w700),
    ),
    appBarTheme: AppBarTheme(
      backgroundColor: p.bg,
      foregroundColor: p.text,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      scrolledUnderElevation: 0,
      centerTitle: false,
      titleTextStyle: text.titleLarge?.copyWith(fontWeight: FontWeight.w800),
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: Colors.transparent,
      height: 68,
      shadowColor: Colors.black,
      elevation: 8,
      indicatorColor: p.surface2,
      surfaceTintColor: Colors.transparent,
      labelTextStyle: WidgetStatePropertyAll(text.labelMedium?.copyWith(fontWeight: FontWeight.w600)),
      iconTheme: WidgetStateProperty.resolveWith(
        (s) => IconThemeData(color: s.contains(WidgetState.selected) ? p.text : p.muted),
      ),
    ),
    dividerTheme: DividerThemeData(color: p.line, space: 1, thickness: 1),
    cardTheme: CardThemeData(
      color: p.surface,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18), side: BorderSide(color: p.line)),
    ),
    bottomSheetTheme: BottomSheetThemeData(
      backgroundColor: p.glassSolid,
      surfaceTintColor: Colors.transparent,
      showDragHandle: true,
      dragHandleColor: p.muted,
    ),
    dialogTheme: DialogThemeData(backgroundColor: p.glassSolid, surfaceTintColor: Colors.transparent),
    snackBarTheme: SnackBarThemeData(
      backgroundColor: p.text,
      contentTextStyle: TextStyle(color: p.bg, fontWeight: FontWeight.w600),
      behavior: SnackBarBehavior.floating,
    ),
    chipTheme: ChipThemeData(
      backgroundColor: p.surface,
      selectedColor: p.accent,
      side: BorderSide(color: p.line),
      labelStyle: TextStyle(color: p.text, fontWeight: FontWeight.w600),
      secondaryLabelStyle: TextStyle(color: p.accentInk, fontWeight: FontWeight.w700),
      checkmarkColor: p.accentInk,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(999)),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: p.accent,
        foregroundColor: p.accentInk,
        minimumSize: const Size(48, 48),
        textStyle: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: p.text,
        minimumSize: const Size(48, 48),
        side: BorderSide(color: p.line),
        textStyle: const TextStyle(fontWeight: FontWeight.w600, fontSize: 15),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(foregroundColor: p.text, textStyle: const TextStyle(fontWeight: FontWeight.w600)),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: p.surface,
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide(color: p.line)),
      enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide(color: p.line)),
      focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide(color: p.text, width: 2)),
      labelStyle: TextStyle(color: p.muted),
      hintStyle: TextStyle(color: p.muted),
    ),
    tabBarTheme: TabBarThemeData(
      labelColor: p.text,
      unselectedLabelColor: p.muted,
      indicatorColor: p.text,
      indicator: UnderlineTabIndicator(
        borderSide: BorderSide(color: p.text, width: 3),
        borderRadius: const BorderRadius.vertical(top: Radius.circular(3)),
      ),
      indicatorSize: TabBarIndicatorSize.label,
      dividerColor: p.line,
      labelStyle: const TextStyle(fontWeight: FontWeight.w700),
      tabAlignment: TabAlignment.start,
    ),
    progressIndicatorTheme: ProgressIndicatorThemeData(color: p.text, linearTrackColor: p.surface2),
    switchTheme: SwitchThemeData(
      thumbColor: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.selected) ? p.accentInk : p.muted),
      trackColor: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.selected) ? p.accent : p.surface2),
    ),
  );
}
