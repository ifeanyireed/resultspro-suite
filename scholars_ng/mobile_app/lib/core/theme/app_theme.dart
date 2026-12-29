import 'package:flutter/material.dart';
import '../widgets/framer_motion.dart';
import 'app_colors.dart';

class AppTheme {
  static const String fontFamily = 'Dropa';

  static ThemeData get lightTheme {
    return ThemeData(
      useMaterial3: true,
      fontFamily: fontFamily,
      pageTransitionsTheme: const PageTransitionsTheme(
        builders: {
          TargetPlatform.android: FramerPageTransitionsBuilder(),
          TargetPlatform.iOS: FramerPageTransitionsBuilder(),
          TargetPlatform.macOS: FramerPageTransitionsBuilder(),
          TargetPlatform.linux: FramerPageTransitionsBuilder(),
          TargetPlatform.windows: FramerPageTransitionsBuilder(),
        },
      ),
      scaffoldBackgroundColor: AppColors.surfaceLight,
      colorScheme: ColorScheme.fromSeed(
        seedColor: AppColors.navy,
        primary: AppColors.gold,
        onPrimary: AppColors.navy,
        secondary: AppColors.royalBlue,
        onSecondary: Colors.white,
        surface: AppColors.surfaceLight,
        onSurface: AppColors.textPrimary,
      ),
      textTheme: const TextTheme(
        displayLarge: TextStyle(
          fontFamily: fontFamily,
          fontSize: 56,
          fontWeight: FontWeight.w600,
          color: AppColors.navy,
          letterSpacing: -0.04,
        ),
        displayMedium: TextStyle(
          fontFamily: fontFamily,
          fontSize: 40,
          fontWeight: FontWeight.w600,
          color: AppColors.navy,
          letterSpacing: -0.04,
        ),
        displaySmall: TextStyle(
          fontFamily: fontFamily,
          fontSize: 28,
          fontWeight: FontWeight.w600,
          color: AppColors.navy,
          letterSpacing: -0.04,
        ),
        bodyLarge: TextStyle(
          fontFamily: fontFamily,
          fontSize: 16,
          color: AppColors.textPrimary,
          height: 1.6,
        ),
        labelLarge: TextStyle(
          fontFamily: fontFamily,
          fontSize: 14,
          fontWeight: FontWeight.w600,
          color: AppColors.navy,
          letterSpacing: 0.2,
        ),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: AppColors.gold,
          foregroundColor: AppColors.navy,
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
          textStyle: const TextStyle(
            fontFamily: fontFamily,
            fontSize: 14,
            fontWeight: FontWeight.bold,
            letterSpacing: 0.15,
          ),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
          ),
        ),
      ),
    );
  }
}
