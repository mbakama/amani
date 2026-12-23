import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

/// Charte Amani (forêt / bronze), alignée sur le web.
abstract final class AmaniColors {
  static const ink = Color(0xFF14201C);
  static const forest = Color(0xFF1E4D3D);
  static const bronze = Color(0xFFA67C52);
  static const mist = Color(0xFFE4EBE6);
  static const paper = Color(0xFFF2F4F1);
  static const muted = Color(0xFF5A6B63);
}

ThemeData buildAmaniTheme() {
  final display = GoogleFonts.frauncesTextTheme();
  final body = GoogleFonts.outfitTextTheme();

  return ThemeData(
    useMaterial3: true,
    colorScheme: ColorScheme.fromSeed(
      seedColor: AmaniColors.forest,
      primary: AmaniColors.forest,
      secondary: AmaniColors.bronze,
      surface: AmaniColors.paper,
      onPrimary: Colors.white,
      onSurface: AmaniColors.ink,
      brightness: Brightness.light,
    ),
    scaffoldBackgroundColor: AmaniColors.paper,
    textTheme: body.copyWith(
      displayLarge: display.displayLarge?.copyWith(color: AmaniColors.ink),
      displayMedium: display.displayMedium?.copyWith(color: AmaniColors.ink),
      displaySmall: display.displaySmall?.copyWith(color: AmaniColors.ink),
      headlineLarge: display.headlineLarge?.copyWith(color: AmaniColors.ink),
      headlineMedium: display.headlineMedium?.copyWith(color: AmaniColors.ink),
      headlineSmall: display.headlineSmall?.copyWith(
        color: AmaniColors.ink,
        fontWeight: FontWeight.w600,
      ),
      titleLarge: display.titleLarge?.copyWith(
        color: AmaniColors.ink,
        fontWeight: FontWeight.w600,
      ),
      bodyLarge: body.bodyLarge?.copyWith(color: AmaniColors.ink),
      bodyMedium: body.bodyMedium?.copyWith(color: AmaniColors.ink),
      bodySmall: body.bodySmall?.copyWith(color: AmaniColors.muted),
    ),
    appBarTheme: AppBarTheme(
      backgroundColor: AmaniColors.paper,
      foregroundColor: AmaniColors.ink,
      elevation: 0,
      centerTitle: false,
      titleTextStyle: display.titleLarge?.copyWith(
        color: AmaniColors.ink,
        fontWeight: FontWeight.w600,
        fontSize: 22,
      ),
    ),
    bottomNavigationBarTheme: const BottomNavigationBarThemeData(
      backgroundColor: Colors.white,
      selectedItemColor: AmaniColors.forest,
      unselectedItemColor: AmaniColors.muted,
      type: BottomNavigationBarType.fixed,
      elevation: 8,
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: AmaniColors.forest,
        foregroundColor: Colors.white,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
      ),
    ),
    cardTheme: CardThemeData(
      color: Colors.white,
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: BorderSide(color: AmaniColors.forest.withValues(alpha: 0.1)),
      ),
    ),
  );
}
