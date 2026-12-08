import 'package:flutter/material.dart';

/// Unified brand palette matching the Next.js frontend apps
/// (`scholars_ng/web_app`, `classroompro`, `resultspro`, `tutorspro`, `examspro`).
class AppColors {
  // Frontend Brand Tokens
  static const Color navyDark = Color(0xFF0D1B2A);
  static const Color navy = Color(0xFF0D1060);
  static const Color gold = Color(0xFFFBBC04);
  static const Color goldHover = Color(0xFFE5A800);
  static const Color royalBlue = Color(0xFF1565C0);
  static const Color secondaryBlue = Color(0xFF1E3A8A);
  static const Color surfaceLight = Color(0xFFF8F9FC);
  static const Color borderLight = Color(0xFFE5E7EB);
  static const Color textPrimary = Color(0xFF111827);
  static const Color textSecondary = Color(0xFF4B5563);
  static const Color success = Color(0xFF16A34A);
  static const Color warning = Color(0xFFD97706);

  // Backward-compatible aliases mapped to the frontend palette
  static const Color skyBlue = royalBlue;
  static const Color lightBlue = secondaryBlue;
  static const Color darkBlue = navy;
  static const Color textOnSky = Colors.white;
  static const Color textOnWhite = navy;
  static const Color border = borderLight;
  static const Color accent = gold;
  static const Color backgroundWhite = Colors.white;
}
