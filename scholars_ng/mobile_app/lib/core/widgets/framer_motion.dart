import 'dart:async';
import 'dart:math' as math;
import 'package:flutter/material.dart';

/// Framer Motion spring-like deceleration curve matching desktop `ScrollRiseProvider.tsx`.
const Cubic kFramerEase = Cubic(0.22, 1.0, 0.36, 1.0);

/// Global route transition matching desktop Framer Motion page transitions
/// (`opacity: 0 -> 1`, `y: 5% -> 0`, `scale: 0.985 -> 1.0`).
class FramerPageTransitionsBuilder extends PageTransitionsBuilder {
  const FramerPageTransitionsBuilder();

  @override
  Widget buildTransitions<T>(
    PageRoute<T> route,
    BuildContext context,
    Animation<double> animation,
    Animation<double> secondaryAnimation,
    Widget child,
  ) {
    final curved = CurvedAnimation(
      parent: animation,
      curve: kFramerEase,
      reverseCurve: Curves.easeInCubic,
    );
    final secondaryCurved = CurvedAnimation(
      parent: secondaryAnimation,
      curve: kFramerEase,
    );

    return FadeTransition(
      opacity: Tween<double>(begin: 0.0, end: 1.0).animate(curved),
      child: SlideTransition(
        position: Tween<Offset>(
          begin: const Offset(0, 0.045),
          end: Offset.zero,
        ).animate(curved),
        child: ScaleTransition(
          scale: Tween<double>(begin: 0.985, end: 1.0).animate(curved),
          child: ScaleTransition(
            scale: Tween<double>(begin: 1.0, end: 0.975).animate(secondaryCurved),
            child: child,
          ),
        ),
      ),
    );
  }
}

/// Framer Motion rise + fade + subtle scale entrance widget.
class MotionRise extends StatefulWidget {
  final Widget child;
  final Duration delay;
  final Duration duration;
  final double yOffset;
  final double initialScale;

  const MotionRise({
    super.key,
    required this.child,
    this.delay = Duration.zero,
    this.duration = const Duration(milliseconds: 520),
    this.yOffset = 22.0,
    this.initialScale = 0.985,
  });

  @override
  State<MotionRise> createState() => _MotionRiseState();
}

class _MotionRiseState extends State<MotionRise>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  late final Animation<double> _opacity;
  late final Animation<double> _translateY;
  late final Animation<double> _scale;
  Timer? _delayTimer;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(vsync: this, duration: widget.duration);
    final curved = CurvedAnimation(parent: _controller, curve: kFramerEase);
    _opacity = Tween<double>(begin: 0.0, end: 1.0).animate(curved);
    _translateY = Tween<double>(begin: widget.yOffset, end: 0.0).animate(curved);
    _scale = Tween<double>(begin: widget.initialScale, end: 1.0).animate(curved);

    if (widget.delay == Duration.zero) {
      _controller.forward();
    } else {
      _delayTimer = Timer(widget.delay, () {
        if (mounted) _controller.forward();
      });
    }
  }

  @override
  void dispose() {
    _delayTimer?.cancel();
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _controller,
      builder: (context, child) {
        return Opacity(
          opacity: _opacity.value,
          child: Transform.translate(
            offset: Offset(0, _translateY.value),
            child: Transform.scale(
              scale: _scale.value,
              child: child,
            ),
          ),
        );
      },
      child: widget.child,
    );
  }
}

/// Staggers a list of children with incremental Framer Motion [MotionRise] delays.
class MotionStagger extends StatelessWidget {
  final List<Widget> children;
  final Duration stepDelay;
  final Duration baseDelay;
  final double spacing;

  const MotionStagger({
    super.key,
    required this.children,
    this.stepDelay = const Duration(milliseconds: 55),
    this.baseDelay = Duration.zero,
    this.spacing = 0,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: children.asMap().entries.map((entry) {
        final idx = entry.key;
        return Padding(
          padding: EdgeInsets.only(bottom: idx == children.length - 1 ? 0 : spacing),
          child: MotionRise(
            delay: baseDelay + (stepDelay * idx),
            child: entry.value,
          ),
        );
      }).toList(),
    );
  }
}

/// Smooth Framer-style tab/pillar switcher (`fade + subtle rise`).
class MotionTabSwitcher extends StatelessWidget {
  final Object switchKey;
  final Widget child;
  final Duration duration;

  const MotionTabSwitcher({
    super.key,
    required this.switchKey,
    required this.child,
    this.duration = const Duration(milliseconds: 340),
  });

  @override
  Widget build(BuildContext context) {
    return AnimatedSwitcher(
      duration: duration,
      switchInCurve: kFramerEase,
      switchOutCurve: Curves.easeIn,
      transitionBuilder: (child, animation) {
        return FadeTransition(
          opacity: animation,
          child: SlideTransition(
            position: Tween<Offset>(
              begin: const Offset(0, 0.025),
              end: Offset.zero,
            ).animate(animation),
            child: child,
          ),
        );
      },
      child: KeyedSubtree(
        key: ValueKey<Object>(switchKey),
        child: child,
      ),
    );
  }
}

/// Soft translucent ambient orbs with Gaussian blur and multi-plane depth bubbles
/// that drift continuously in closed sinusoidal parallax loops.
class FloatingAmbientOrbs extends StatefulWidget {
  final bool forceAnimate;

  const FloatingAmbientOrbs({
    super.key,
    this.forceAnimate = false,
  });

  @override
  State<FloatingAmbientOrbs> createState() => _FloatingAmbientOrbsState();
}

class _FloatingAmbientOrbsState extends State<FloatingAmbientOrbs>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 14),
    );
    final isTestBinding =
        WidgetsBinding.instance.runtimeType.toString().contains('Test');
    if (widget.forceAnimate || !isTestBinding) {
      _controller.repeat();
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return IgnorePointer(
      child: RepaintBoundary(
        child: ClipRect(
          child: CustomPaint(
            painter: _AmbientOrbsPainter(animation: _controller),
            child: const SizedBox.expand(),
          ),
        ),
      ),
    );
  }
}

class _OrbSpec {
  final double xFrac;
  final double yFrac;
  final double radius;
  final double blurSigma;
  final Color color;
  final double opacity;
  final double dxAmp;
  final double dyAmp;
  final double phaseX;
  final double phaseY;
  final int freqY;
  final double scaleAmp;

  const _OrbSpec({
    required this.xFrac,
    required this.yFrac,
    required this.radius,
    required this.blurSigma,
    required this.color,
    required this.opacity,
    required this.dxAmp,
    required this.dyAmp,
    required this.phaseX,
    required this.phaseY,
    this.freqY = 1,
    this.scaleAmp = 0.0,
  });
}

class _AmbientOrbsPainter extends CustomPainter {
  final Animation<double> animation;

  _AmbientOrbsPainter({required this.animation}) : super(repaint: animation);

  // Back-to-front depth planes:
  // 1) Large heavily blurred ambient orbs (edges dissolved via Gaussian blur + radial falloff)
  // 2) Distant background bokeh bubbles (small, faint, slow parallax)
  // 3) Mid-distance soft bubbles bridging depth planes
  static const List<_OrbSpec> _orbs = [
    // Layer 1: Large ambient glow orbs
    _OrbSpec(
      xFrac: 0.92,
      yFrac: 0.10,
      radius: 118,
      blurSigma: 48,
      color: Color(0xFF38BDF8),
      opacity: 0.28,
      dxAmp: 20,
      dyAmp: 15,
      phaseX: 0.0,
      phaseY: 0.0,
      scaleAmp: 0.06,
    ),
    _OrbSpec(
      xFrac: 0.08,
      yFrac: 0.86,
      radius: 102,
      blurSigma: 44,
      color: Color(0xFFFBBC04),
      opacity: 0.22,
      dxAmp: 18,
      dyAmp: 14,
      phaseX: 1.4,
      phaseY: 0.6,
      freqY: 2,
      scaleAmp: 0.05,
    ),
    _OrbSpec(
      xFrac: 0.22,
      yFrac: 0.24,
      radius: 78,
      blurSigma: 36,
      color: Color(0xFFE0F2FE),
      opacity: 0.14,
      dxAmp: 15,
      dyAmp: 16,
      phaseX: 2.8,
      phaseY: 2.1,
      scaleAmp: 0.05,
    ),
    _OrbSpec(
      xFrac: 0.84,
      yFrac: 0.74,
      radius: 92,
      blurSigma: 42,
      color: Color(0xFF60A5FA),
      opacity: 0.20,
      dxAmp: 16,
      dyAmp: 13,
      phaseX: 4.1,
      phaseY: 1.2,
      scaleAmp: 0.06,
    ),

    // Layer 2: Distant background depth bubbles
    _OrbSpec(
      xFrac: 0.14,
      yFrac: 0.16,
      radius: 10,
      blurSigma: 5.5,
      color: Color(0xFFBAE6FD),
      opacity: 0.18,
      dxAmp: 5,
      dyAmp: 6,
      phaseX: 0.5,
      phaseY: 1.1,
    ),
    _OrbSpec(
      xFrac: 0.44,
      yFrac: 0.12,
      radius: 8,
      blurSigma: 4.5,
      color: Colors.white,
      opacity: 0.16,
      dxAmp: 6,
      dyAmp: 4,
      phaseX: 2.0,
      phaseY: 0.4,
    ),
    _OrbSpec(
      xFrac: 0.72,
      yFrac: 0.26,
      radius: 13,
      blurSigma: 7.0,
      color: Color(0xFF7DD3FC),
      opacity: 0.16,
      dxAmp: 7,
      dyAmp: 5,
      phaseX: 3.4,
      phaseY: 2.7,
    ),
    _OrbSpec(
      xFrac: 0.88,
      yFrac: 0.46,
      radius: 9,
      blurSigma: 5.0,
      color: Color(0xFFFDE68A),
      opacity: 0.16,
      dxAmp: 5,
      dyAmp: 7,
      phaseX: 1.2,
      phaseY: 3.9,
    ),
    _OrbSpec(
      xFrac: 0.30,
      yFrac: 0.52,
      radius: 14,
      blurSigma: 7.5,
      color: Color(0xFF93C5FD),
      opacity: 0.15,
      dxAmp: 6,
      dyAmp: 6,
      phaseX: 4.7,
      phaseY: 1.8,
    ),
    _OrbSpec(
      xFrac: 0.62,
      yFrac: 0.68,
      radius: 11,
      blurSigma: 6.0,
      color: Colors.white,
      opacity: 0.14,
      dxAmp: 5,
      dyAmp: 5,
      phaseX: 5.3,
      phaseY: 4.2,
    ),
    _OrbSpec(
      xFrac: 0.18,
      yFrac: 0.72,
      radius: 8,
      blurSigma: 4.5,
      color: Color(0xFF38BDF8),
      opacity: 0.17,
      dxAmp: 4,
      dyAmp: 6,
      phaseX: 2.6,
      phaseY: 5.1,
    ),
    _OrbSpec(
      xFrac: 0.52,
      yFrac: 0.88,
      radius: 12,
      blurSigma: 6.5,
      color: Color(0xFFBAE6FD),
      opacity: 0.15,
      dxAmp: 6,
      dyAmp: 5,
      phaseX: 0.9,
      phaseY: 2.3,
    ),

    // Layer 3: Mid-distance soft bubbles
    _OrbSpec(
      xFrac: 0.64,
      yFrac: 0.18,
      radius: 28,
      blurSigma: 15.0,
      color: Color(0xFF7DD3FC),
      opacity: 0.17,
      dxAmp: 11,
      dyAmp: 9,
      phaseX: 1.7,
      phaseY: 0.9,
      scaleAmp: 0.04,
    ),
    _OrbSpec(
      xFrac: 0.16,
      yFrac: 0.40,
      radius: 34,
      blurSigma: 18.0,
      color: Colors.white,
      opacity: 0.13,
      dxAmp: 12,
      dyAmp: 10,
      phaseX: 3.9,
      phaseY: 2.5,
      scaleAmp: 0.05,
    ),
    _OrbSpec(
      xFrac: 0.78,
      yFrac: 0.56,
      radius: 26,
      blurSigma: 14.0,
      color: Color(0xFFFDE68A),
      opacity: 0.15,
      dxAmp: 10,
      dyAmp: 12,
      phaseX: 0.4,
      phaseY: 4.6,
      scaleAmp: 0.04,
    ),
    _OrbSpec(
      xFrac: 0.42,
      yFrac: 0.76,
      radius: 30,
      blurSigma: 16.0,
      color: Color(0xFF60A5FA),
      opacity: 0.16,
      dxAmp: 11,
      dyAmp: 9,
      phaseX: 5.0,
      phaseY: 1.5,
      scaleAmp: 0.05,
    ),
  ];

  @override
  void paint(Canvas canvas, Size size) {
    if (size.isEmpty) return;

    final t = animation.value * 2 * math.pi;

    for (final orb in _orbs) {
      final dx = math.sin(t + orb.phaseX) * orb.dxAmp;
      final dy = math.cos(t * orb.freqY + orb.phaseY) * orb.dyAmp;
      final scale =
          1.0 + math.sin(t + orb.phaseX + orb.phaseY) * orb.scaleAmp;

      final center = Offset(
        size.width * orb.xFrac + dx,
        size.height * orb.yFrac + dy,
      );
      final effectiveRadius = orb.radius * scale;
      final rect = Rect.fromCircle(center: center, radius: effectiveRadius);

      final paint = Paint()
        ..shader = RadialGradient(
          colors: [
            orb.color.withValues(alpha: orb.opacity),
            orb.color.withValues(alpha: orb.opacity * 0.45),
            orb.color.withValues(alpha: 0.0),
          ],
          stops: const [0.0, 0.58, 1.0],
        ).createShader(rect)
        ..maskFilter = MaskFilter.blur(BlurStyle.normal, orb.blurSigma);

      canvas.drawCircle(center, effectiveRadius, paint);
    }
  }

  @override
  bool shouldRepaint(covariant _AmbientOrbsPainter oldDelegate) {
    return oldDelegate.animation != animation;
  }
}
