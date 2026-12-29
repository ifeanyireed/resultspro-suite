import 'dart:async';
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
