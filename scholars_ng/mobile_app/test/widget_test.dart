import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:school_hub_flutter/core/theme/app_colors.dart';

void main() {
  test('AppColors smoke test', () {
    // Verify skyBlue matches the unified royalBlue brand token.
    expect(AppColors.skyBlue, const Color(0xFF1565C0));
  });
}
