import 'package:flutter/material.dart';

/// Exact Heroicons (`@heroicons/react/24`) used by the desktop web app.
enum DesktopIconName {
  squares2x2,
  squares2x2Solid,
  academicCap,
  userGroup,
  puzzlePiece,
  chartPie,
  homeModern,
}

/// Renders an exact 24x24 desktop Heroicon using pure-Dart SVG paths.
class DesktopIcon extends StatelessWidget {
  final DesktopIconName name;
  final double size;
  final Color? color;

  const DesktopIcon(
    this.name, {
    super.key,
    this.size = 24,
    this.color,
  });

  static final Map<DesktopIconName, List<Path>> _pathCache = {};

  static List<Path> _pathsFor(DesktopIconName name) {
    return _pathCache.putIfAbsent(name, () {
      return _svgPaths[name]!
          .map(_parseSvgPath)
          .toList(growable: false);
    });
  }

  @override
  Widget build(BuildContext context) {
    final resolvedColor = color ?? IconTheme.of(context).color ?? Colors.black;
    final isFilled = name == DesktopIconName.squares2x2Solid;

    return SizedBox(
      width: size,
      height: size,
      child: CustomPaint(
        painter: _HeroiconPainter(
          paths: _pathsFor(name),
          color: resolvedColor,
          isFilled: isFilled,
        ),
      ),
    );
  }
}

class _HeroiconPainter extends CustomPainter {
  final List<Path> paths;
  final Color color;
  final bool isFilled;

  const _HeroiconPainter({
    required this.paths,
    required this.color,
    required this.isFilled,
  });

  @override
  void paint(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24.0, size.height / 24.0);

    final paint = Paint()
      ..color = color
      ..isAntiAlias = true;

    if (isFilled) {
      paint.style = PaintingStyle.fill;
      for (final path in paths) {
        path.fillType = PathFillType.evenOdd;
        canvas.drawPath(path, paint);
      }
    } else {
      paint
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.5
        ..strokeCap = StrokeCap.round
        ..strokeJoin = StrokeJoin.round;
      for (final path in paths) {
        canvas.drawPath(path, paint);
      }
    }

    canvas.restore();
  }

  @override
  bool shouldRepaint(covariant _HeroiconPainter oldDelegate) {
    return oldDelegate.color != color ||
        oldDelegate.isFilled != isFilled ||
        oldDelegate.paths != paths;
  }
}

const Map<DesktopIconName, List<String>> _svgPaths = {
  DesktopIconName.squares2x2: [
    'M3.75 6A2.25 2.25 0 0 1 6 3.75h2.25A2.25 2.25 0 0 1 10.5 6v2.25a2.25 2.25 0 0 1-2.25 2.25H6a2.25 2.25 0 0 1-2.25-2.25V6ZM3.75 15.75A2.25 2.25 0 0 1 6 13.5h2.25a2.25 2.25 0 0 1 2.25 2.25V18a2.25 2.25 0 0 1-2.25 2.25H6A2.25 2.25 0 0 1 3.75 18v-2.25ZM13.5 6a2.25 2.25 0 0 1 2.25-2.25H18A2.25 2.25 0 0 1 20.25 6v2.25A2.25 2.25 0 0 1 18 10.5h-2.25a2.25 2.25 0 0 1-2.25-2.25V6ZM13.5 15.75a2.25 2.25 0 0 1 2.25-2.25H18a2.25 2.25 0 0 1 2.25 2.25V18A2.25 2.25 0 0 1 18 20.25h-2.25A2.25 2.25 0 0 1 13.5 18v-2.25Z',
  ],
  DesktopIconName.squares2x2Solid: [
    'M3 6a3 3 0 0 1 3-3h2.25a3 3 0 0 1 3 3v2.25a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6Zm9.75 0a3 3 0 0 1 3-3H18a3 3 0 0 1 3 3v2.25a3 3 0 0 1-3 3h-2.25a3 3 0 0 1-3-3V6ZM3 15.75a3 3 0 0 1 3-3h2.25a3 3 0 0 1 3 3V18a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-2.25Zm9.75 0a3 3 0 0 1 3-3H18a3 3 0 0 1 3 3V18a3 3 0 0 1-3 3h-2.25a3 3 0 0 1-3-3v-2.25Z',
  ],
  DesktopIconName.academicCap: [
    'M4.26 10.147a60.438 60.438 0 0 0-.491 6.347A48.62 48.62 0 0 1 12 20.904a48.62 48.62 0 0 1 8.232-4.41 60.46 60.46 0 0 0-.491-6.347m-15.482 0a50.636 50.636 0 0 0-2.658-.813A59.906 59.906 0 0 1 12 3.493a59.903 59.903 0 0 1 10.399 5.84c-.896.248-1.783.52-2.658.814m-15.482 0A50.717 50.717 0 0 1 12 13.489a50.702 50.702 0 0 1 7.74-3.342M6.75 15a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Zm0 0v-3.675A55.378 55.378 0 0 1 12 8.443m-7.007 11.55A5.981 5.981 0 0 0 6.75 15.75v-1.5',
  ],
  DesktopIconName.userGroup: [
    'M18 18.72a9.094 9.094 0 0 0 3.741-.479 3 3 0 0 0-4.682-2.72m.94 3.198.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0 1 12 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 0 1 6 18.719m12 0a5.971 5.971 0 0 0-.941-3.197m0 0A5.995 5.995 0 0 0 12 12.75a5.995 5.995 0 0 0-5.058 2.772m0 0a3 3 0 0 0-4.681 2.72 8.986 8.986 0 0 0 3.74.477m.94-3.197a5.971 5.971 0 0 0-.94 3.197M15 6.75a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm6 3a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 0 1 4.5 0Zm-13.5 0a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 0 1 4.5 0Z',
  ],
  DesktopIconName.puzzlePiece: [
    'M14.25 6.087c0-.355.186-.676.401-.959.221-.29.349-.634.349-1.003 0-1.036-1.007-1.875-2.25-1.875s-2.25.84-2.25 1.875c0 .369.128.713.349 1.003.215.283.401.604.401.959v0a.64.64 0 0 1-.657.643 48.39 48.39 0 0 1-4.163-.3c.186 1.613.293 3.25.315 4.907a.656.656 0 0 1-.658.663v0c-.355 0-.676-.186-.959-.401a1.647 1.647 0 0 0-1.003-.349c-1.036 0-1.875 1.007-1.875 2.25s.84 2.25 1.875 2.25c.369 0 .713-.128 1.003-.349.283-.215.604-.401.959-.401v0c.31 0 .555.26.532.57a48.039 48.039 0 0 1-.642 5.056c1.518.19 3.058.309 4.616.354a.64.64 0 0 0 .657-.643v0c0-.355-.186-.676-.401-.959a1.647 1.647 0 0 1-.349-1.003c0-1.035 1.008-1.875 2.25-1.875 1.243 0 2.25.84 2.25 1.875 0 .369-.128.713-.349 1.003-.215.283-.4.604-.4.959v0c0 .333.277.599.61.58a48.1 48.1 0 0 0 5.427-.63 48.05 48.05 0 0 0 .582-4.717.532.532 0 0 0-.533-.57v0c-.355 0-.676.186-.959.401-.29.221-.634.349-1.003.349-1.035 0-1.875-1.007-1.875-2.25s.84-2.25 1.875-2.25c.37 0 .713.128 1.003.349.283.215.604.401.96.401v0a.656.656 0 0 0 .658-.663 48.422 48.422 0 0 0-.37-5.36c-1.886.342-3.81.574-5.766.689a.578.578 0 0 1-.61-.58v0Z',
  ],
  DesktopIconName.chartPie: [
    'M10.5 6a7.5 7.5 0 1 0 7.5 7.5h-7.5V6Z',
    'M13.5 10.5H21A7.5 7.5 0 0 0 13.5 3v7.5Z',
  ],
  DesktopIconName.homeModern: [
    'M8.25 21v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21m0 0h4.5V3.545M12.75 21h7.5V10.75M2.25 21h1.5m18 0h-18M2.25 9l4.5-1.636M18.75 3l-1.5.545m0 6.205 3 1m1.5.5-1.5-.5M6.75 7.364V3h-3v18m3-13.636 10.5-3.819',
  ],
};

class _SvgPathScanner {
  final String source;
  int index = 0;

  _SvgPathScanner(this.source);

  bool get isDone => index >= source.length;

  void skipSeparators() {
    while (!isDone) {
      final code = source.codeUnitAt(index);
      if (code == 32 || code == 9 || code == 10 || code == 13 || code == 44) {
        index++;
      } else {
        break;
      }
    }
  }

  bool peekIsCommand() {
    skipSeparators();
    if (isDone) return false;
    final code = source.codeUnitAt(index);
    return (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
  }

  String readCommand() {
    skipSeparators();
    return source[index++];
  }

  double readNumber() {
    skipSeparators();
    final start = index;
    if (!isDone && (source[index] == '+' || source[index] == '-')) {
      index++;
    }
    var seenDot = false;
    while (!isDone) {
      final ch = source[index];
      if (ch.codeUnitAt(0) >= 48 && ch.codeUnitAt(0) <= 57) {
        index++;
      } else if (ch == '.' && !seenDot) {
        seenDot = true;
        index++;
      } else {
        break;
      }
    }
    return double.parse(source.substring(start, index));
  }

  bool readFlag() {
    skipSeparators();
    final ch = source[index++];
    return ch == '1';
  }
}

Path _parseSvgPath(String d) {
  final path = Path();
  final scanner = _SvgPathScanner(d);

  var curX = 0.0;
  var curY = 0.0;
  var startX = 0.0;
  var startY = 0.0;
  var lastCtrlX = 0.0;
  var lastCtrlY = 0.0;
  var lastCmd = '';

  while (!scanner.isDone) {
    scanner.skipSeparators();
    if (scanner.isDone) break;

    String cmd;
    if (scanner.peekIsCommand()) {
      cmd = scanner.readCommand();
    } else {
      cmd = lastCmd == 'M'
          ? 'L'
          : lastCmd == 'm'
              ? 'l'
              : lastCmd;
    }

    switch (cmd) {
      case 'M':
      case 'm':
        final x = scanner.readNumber() + (cmd == 'm' ? curX : 0.0);
        final y = scanner.readNumber() + (cmd == 'm' ? curY : 0.0);
        path.moveTo(x, y);
        curX = startX = x;
        curY = startY = y;
        lastCtrlX = curX;
        lastCtrlY = curY;
        break;

      case 'L':
      case 'l':
        final x = scanner.readNumber() + (cmd == 'l' ? curX : 0.0);
        final y = scanner.readNumber() + (cmd == 'l' ? curY : 0.0);
        path.lineTo(x, y);
        curX = x;
        curY = y;
        lastCtrlX = curX;
        lastCtrlY = curY;
        break;

      case 'H':
      case 'h':
        final x = scanner.readNumber() + (cmd == 'h' ? curX : 0.0);
        path.lineTo(x, curY);
        curX = x;
        lastCtrlX = curX;
        lastCtrlY = curY;
        break;

      case 'V':
      case 'v':
        final y = scanner.readNumber() + (cmd == 'v' ? curY : 0.0);
        path.lineTo(curX, y);
        curY = y;
        lastCtrlX = curX;
        lastCtrlY = curY;
        break;

      case 'C':
      case 'c':
        final rel = cmd == 'c';
        final x1 = scanner.readNumber() + (rel ? curX : 0.0);
        final y1 = scanner.readNumber() + (rel ? curY : 0.0);
        final x2 = scanner.readNumber() + (rel ? curX : 0.0);
        final y2 = scanner.readNumber() + (rel ? curY : 0.0);
        final x = scanner.readNumber() + (rel ? curX : 0.0);
        final y = scanner.readNumber() + (rel ? curY : 0.0);
        path.cubicTo(x1, y1, x2, y2, x, y);
        lastCtrlX = x2;
        lastCtrlY = y2;
        curX = x;
        curY = y;
        break;

      case 'S':
      case 's':
        final rel = cmd == 's';
        final isPrevCubic = lastCmd == 'C' || lastCmd == 'c' || lastCmd == 'S' || lastCmd == 's';
        final x1 = isPrevCubic ? 2 * curX - lastCtrlX : curX;
        final y1 = isPrevCubic ? 2 * curY - lastCtrlY : curY;
        final x2 = scanner.readNumber() + (rel ? curX : 0.0);
        final y2 = scanner.readNumber() + (rel ? curY : 0.0);
        final x = scanner.readNumber() + (rel ? curX : 0.0);
        final y = scanner.readNumber() + (rel ? curY : 0.0);
        path.cubicTo(x1, y1, x2, y2, x, y);
        lastCtrlX = x2;
        lastCtrlY = y2;
        curX = x;
        curY = y;
        break;

      case 'A':
      case 'a':
        final rel = cmd == 'a';
        final rx = scanner.readNumber();
        final ry = scanner.readNumber();
        final rotation = scanner.readNumber();
        final largeArc = scanner.readFlag();
        final sweep = scanner.readFlag();
        final x = scanner.readNumber() + (rel ? curX : 0.0);
        final y = scanner.readNumber() + (rel ? curY : 0.0);
        path.arcToPoint(
          Offset(x, y),
          radius: Radius.elliptical(rx, ry),
          rotation: rotation,
          largeArc: largeArc,
          clockwise: sweep,
        );
        curX = x;
        curY = y;
        lastCtrlX = curX;
        lastCtrlY = curY;
        break;

      case 'Z':
      case 'z':
        path.close();
        curX = startX;
        curY = startY;
        lastCtrlX = curX;
        lastCtrlY = curY;
        break;
    }

    lastCmd = cmd;
  }

  return path;
}
