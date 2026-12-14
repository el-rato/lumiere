import 'dart:ui';

import 'package:flutter/material.dart';

/// Lumiere's Apple-style Liquid Glass look, matching the website (src/app/globals.css): pure black
/// (dark) or soft grey-white (light), no colour accent; the posters bring the colour.
/// Cards are faint tints; bars floating over content are [Glass], where text is always the full
/// text colour: the glass dims (dark) or lifts (light) what's behind just enough that it keeps
/// AA contrast even over a white (or black) poster.
@immutable
class Palette extends ThemeExtension<Palette> {
  const Palette({
    required this.bg,
    required this.surface,
    required this.surface2,
    required this.line,
    required this.glass,
    required this.glassSolid,
    required this.glassRim,
    required this.glassSheen,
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

  final Color bg, surface, surface2, line, glass, glassSolid, glassRim, glassSheen, text, muted, accent, accentInk;

  /// Dims (dark) or lifts (light) whatever is behind the glass, so text on it passes AA even over a white (or black) poster.
  final ColorFilter glassFilter;
  final Color watching, completed, onHold, dropped, plan, statusInk;

  static const dark = Palette(
    bg: Color(0xFF000000),
    surface: Color(0x0DFFFFFF),
    surface2: Color(0x1AFFFFFF),
    line: Color(0x17FFFFFF),
    glass: Color(0x3828282C),
    glassSolid: Color(0xFF1C1C1E),
    glassRim: Color(0x73FFFFFF),
    glassSheen: Color(0x14FFFFFF),
    glassFilter: ColorFilter.matrix([0.46, 0, 0, 0, 0, 0, 0.46, 0, 0, 0, 0, 0, 0.46, 0, 0, 0, 0, 0, 1, 0]),
    text: Color(0xFFF5F5F7),
    muted: Color(0xFFAEAEB2),
    accent: Color(0xFFF5F5F7),
    accentInk: Color(0xFF000000),
    watching: Color(0xFF7FCF96),
    completed: Color(0xFF8FB3E6),
    onHold: Color(0xFFDCBC5C),
    dropped: Color(0xFFE88080),
    plan: Color(0xFFBCAEE8),
    statusInk: Color(0xFF000000),
  );

  static const light = Palette(
    bg: Color(0xFFF5F5F7),
    surface: Color(0xB3FFFFFF),
    surface2: Color(0x0F000000),
    line: Color(0x14000000),
    glass: Color(0x52FFFFFF),
    glassSolid: Color(0xFFFFFFFF),
    glassRim: Color(0xFFFFFFFF),
    glassSheen: Color(0x73FFFFFF),
    glassFilter: ColorFilter.matrix([0.8, 0, 0, 0, 83, 0, 0.8, 0, 0, 83, 0, 0, 0.8, 0, 83, 0, 0, 0, 1, 0]),
    text: Color(0xFF1D1D1F),
    muted: Color(0xFF636366),
    accent: Color(0xFF1D1D1F),
    accentInk: Color(0xFFFFFFFF),
    watching: Color(0xFF1F6B3A),
    completed: Color(0xFF1F4F9A),
    onHold: Color(0xFF7A5600),
    dropped: Color(0xFFA32020),
    plan: Color(0xFF5B3AA8),
    statusInk: Color(0xFFFFFFFF),
  );

  /// Only [muted] changes: on glass it becomes [text] (see [Glass]).
  @override
  Palette copyWith({Color? muted}) => Palette(
        bg: bg,
        surface: surface,
        surface2: surface2,
        line: line,
        glass: glass,
        glassSolid: glassSolid,
        glassRim: glassRim,
        glassSheen: glassSheen,
        glassFilter: glassFilter,
        text: text,
        muted: muted ?? this.muted,
        accent: accent,
        accentInk: accentInk,
        watching: watching,
        completed: completed,
        onHold: onHold,
        dropped: dropped,
        plan: plan,
        statusInk: statusInk,
      );

  @override
  Palette lerp(Palette? other, double t) => t < 0.5 || other == null ? this : other;
}

/// Liquid Glass, as on Apple's platforms: a clear tint and a light sheen over the blurred,
/// dimmed (dark) or lifted (light) content behind it, with a bright rim like light catching
/// the edge. A rounded [radius] makes it a floating piece with a soft shadow; without one it
/// is a bar with the rim on its top edge. Solid when the system asks for high contrast or
/// no animations (Android has no reduce-transparency setting).
class Glass extends StatelessWidget {
  const Glass({super.key, required this.child, this.radius = BorderRadius.zero, this.border});
  final Widget child;
  final BorderRadius radius;
  final BoxBorder? border;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final solid = MediaQuery.highContrastOf(context) || MediaQuery.disableAnimationsOf(context);
    final floating = radius != BorderRadius.zero;
    final rim = border ?? (floating ? Border.all(color: p.glassRim.withValues(alpha: 0.5)) : Border(top: BorderSide(color: p.glassRim)));
    final box = DecoratedBox(
      decoration: BoxDecoration(
        color: solid ? p.glassSolid : null,
        gradient: solid ? null : LinearGradient(begin: Alignment.topCenter, end: Alignment.center, colors: [Color.alphaBlend(p.glassSheen, p.glass), p.glass]),
        borderRadius: radius,
        border: rim,
      ),
      // Full-contrast text on glass: grey (muted) text becomes the main text colour.
      child: Theme(data: Theme.of(context).brightness == Brightness.dark ? _darkOnGlass : _lightOnGlass, child: child),
    );
    final glass = solid
        ? box
        : ClipRRect(
            borderRadius: radius,
            child: BackdropFilter(
              filter: ImageFilter.compose(outer: p.glassFilter, inner: ImageFilter.blur(sigmaX: 14, sigmaY: 14)),
              child: box,
            ),
          );
    if (!floating) return glass;
    return DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: radius,
        boxShadow: const [BoxShadow(color: Color(0x40000000), blurRadius: 32, spreadRadius: -8, offset: Offset(0, 10))],
      ),
      child: glass,
    );
  }
}

extension PaletteOf on BuildContext {
  Palette get palette => Theme.of(this).extension<Palette>()!;
}

final _darkOnGlass = buildTheme(Brightness.dark, onGlass: true);
final _lightOnGlass = buildTheme(Brightness.light, onGlass: true);

ThemeData buildTheme(Brightness brightness, {bool onGlass = false}) {
  final palette = brightness == Brightness.dark ? Palette.dark : Palette.light;
  final p = onGlass ? palette.copyWith(muted: palette.text) : palette;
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
  // Same font as the website: Plus Jakarta Sans, with tight, quiet headings.
  final base = ThemeData(useMaterial3: true, colorScheme: scheme, brightness: brightness, fontFamily: 'PlusJakartaSans');
  final text = base.textTheme.apply(bodyColor: p.text, displayColor: p.text);
  return base.copyWith(
    scaffoldBackgroundColor: p.bg,
    extensions: [p],
    textTheme: text.copyWith(
      displayLarge: text.displayLarge?.copyWith(fontWeight: FontWeight.w700, letterSpacing: -1.2),
      displayMedium: text.displayMedium?.copyWith(fontWeight: FontWeight.w700, letterSpacing: -1),
      displaySmall: text.displaySmall?.copyWith(fontWeight: FontWeight.w700, letterSpacing: -0.8),
      headlineLarge: text.headlineLarge?.copyWith(fontWeight: FontWeight.w700, letterSpacing: -0.6),
      headlineMedium: text.headlineMedium?.copyWith(fontWeight: FontWeight.w700, letterSpacing: -0.5),
      headlineSmall: text.headlineSmall?.copyWith(fontWeight: FontWeight.w700, letterSpacing: -0.4),
      titleLarge: text.titleLarge?.copyWith(fontWeight: FontWeight.w700, letterSpacing: -0.3),
      titleMedium: text.titleMedium?.copyWith(fontWeight: FontWeight.w600),
    ),
    appBarTheme: AppBarTheme(
      backgroundColor: p.bg,
      foregroundColor: p.text,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      scrolledUnderElevation: 0,
      centerTitle: false,
      titleTextStyle: text.titleLarge,
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: Colors.transparent,
      height: 64,
      elevation: 0,
      indicatorColor: p.surface2,
      surfaceTintColor: Colors.transparent,
      labelTextStyle: WidgetStatePropertyAll(text.labelSmall?.copyWith(fontWeight: FontWeight.w500)),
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
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(22), side: BorderSide(color: p.line)),
    ),
    bottomSheetTheme: BottomSheetThemeData(
      backgroundColor: p.glassSolid,
      surfaceTintColor: Colors.transparent,
      showDragHandle: true,
      dragHandleColor: p.muted,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(28))),
    ),
    dialogTheme: DialogThemeData(
      backgroundColor: p.glassSolid,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(28)),
    ),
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
        textStyle: const TextStyle(fontWeight: FontWeight.w600, fontSize: 15),
        shape: const StadiumBorder(),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: p.text,
        minimumSize: const Size(48, 48),
        side: BorderSide(color: p.line),
        textStyle: const TextStyle(fontWeight: FontWeight.w600, fontSize: 15),
        shape: const StadiumBorder(),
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
