import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';

class SemiCircleGauge extends StatelessWidget {
  final String title;
  final double percentage;
  final double? inProgressPercentage;
  final String centerSubtitle;
  final String completedLabel;
  final String inProgressLabel;
  final String pendingLabel;

  const SemiCircleGauge({
    super.key,
    required this.title,
    required this.percentage,
    this.inProgressPercentage,
    required this.centerSubtitle,
    this.completedLabel = 'Completed',
    this.inProgressLabel = 'In Progress',
    this.pendingLabel = 'Pending',
  });

  @override
  Widget build(BuildContext context) {
    final clampedPct = percentage.clamp(0.0, 100.0);
    final clampedInProgress =
        (inProgressPercentage ?? math.min(100.0, clampedPct + 25.0))
            .clamp(clampedPct, 100.0);

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: AppColors.borderLight),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.025),
            blurRadius: 12,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: const TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.w700,
              color: AppColors.textPrimary,
            ),
          ),
          const SizedBox(height: 16),
          Center(
            child: SizedBox(
              width: 220,
              height: 122,
              child: Stack(
                alignment: Alignment.bottomCenter,
                children: [
                  Positioned.fill(
                    child: CustomPaint(
                      painter: _SemiCircleGaugePainter(
                        completedFraction: clampedPct / 100.0,
                        inProgressFraction: clampedInProgress / 100.0,
                      ),
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.only(bottom: 4),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          '${clampedPct.round()}%',
                          style: const TextStyle(
                            fontSize: 34,
                            fontWeight: FontWeight.w800,
                            color: AppColors.textPrimary,
                            height: 1.0,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          centerSubtitle,
                          style: const TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w500,
                            color: AppColors.textSecondary,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 18),
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              _LegendDot(color: const Color(0xFF146EF5), label: completedLabel),
              const SizedBox(width: 14),
              _LegendDot(color: const Color(0xFF111827), label: inProgressLabel),
              const SizedBox(width: 14),
              _LegendDot(
                color: const Color(0xFFE5E7EB),
                label: pendingLabel,
                outlined: true,
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _LegendDot extends StatelessWidget {
  final Color color;
  final String label;
  final bool outlined;

  const _LegendDot({
    required this.color,
    required this.label,
    this.outlined = false,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 10,
          height: 10,
          decoration: BoxDecoration(
            color: outlined ? Colors.white : color,
            shape: BoxShape.circle,
            border: outlined ? Border.all(color: const Color(0xFF9CA3AF)) : null,
          ),
        ),
        const SizedBox(width: 6),
        Text(
          label,
          style: const TextStyle(
            fontSize: 11,
            fontWeight: FontWeight.w600,
            color: AppColors.textSecondary,
          ),
        ),
      ],
    );
  }
}

class _SemiCircleGaugePainter extends CustomPainter {
  final double completedFraction;
  final double inProgressFraction;

  _SemiCircleGaugePainter({
    required this.completedFraction,
    required this.inProgressFraction,
  });

  @override
  void paint(Canvas canvas, Size size) {
    const strokeWidth = 18.0;
    final center = Offset(size.width / 2, size.height - 10);
    final radius = math.min(size.width / 2 - strokeWidth, size.height - strokeWidth);
    final rect = Rect.fromCircle(center: center, radius: radius);

    final bgPaint = Paint()
      ..color = const Color(0xFFE5E7EB)
      ..style = PaintingStyle.stroke
      ..strokeWidth = strokeWidth
      ..strokeCap = StrokeCap.round;

    final inProgressPaint = Paint()
      ..color = const Color(0xFF111827)
      ..style = PaintingStyle.stroke
      ..strokeWidth = strokeWidth
      ..strokeCap = StrokeCap.round;

    final completedPaint = Paint()
      ..color = const Color(0xFF146EF5)
      ..style = PaintingStyle.stroke
      ..strokeWidth = strokeWidth
      ..strokeCap = StrokeCap.round;

    canvas.drawArc(rect, math.pi, math.pi, false, bgPaint);

    if (inProgressFraction > 0) {
      canvas.drawArc(
        rect,
        math.pi,
        math.pi * inProgressFraction.clamp(0.0, 1.0),
        false,
        inProgressPaint,
      );
    }

    if (completedFraction > 0) {
      canvas.drawArc(
        rect,
        math.pi,
        math.pi * completedFraction.clamp(0.0, 1.0),
        false,
        completedPaint,
      );
    }
  }

  @override
  bool shouldRepaint(covariant _SemiCircleGaugePainter oldDelegate) {
    return oldDelegate.completedFraction != completedFraction ||
        oldDelegate.inProgressFraction != inProgressFraction;
  }
}
