import 'package:flutter/material.dart';
import 'package:flutter_math_fork/flutter_math.dart';

class MathSegment {
  final String content;
  final String raw;
  final bool isMath;
  final bool isDisplay;

  const MathSegment({
    required this.content,
    required this.raw,
    required this.isMath,
    this.isDisplay = false,
  });
}

final RegExp _mathDelimiterRegex = RegExp(
  r'(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$(?!\s)[^$\n]+?(?<!\s)\$)',
);

/// Splits [input] into plain text and LaTeX math segments (`$$...$$`,
/// `\[...\]`, `\(...\)`, and single-line `$...$`).
List<MathSegment> parseMathSegments(String input) {
  if (input.isEmpty) return const [];

  final matches = _mathDelimiterRegex.allMatches(input).toList();
  if (matches.isEmpty) {
    return [MathSegment(content: input, raw: input, isMath: false)];
  }

  final segments = <MathSegment>[];
  var cursor = 0;

  for (final match in matches) {
    if (match.start > cursor) {
      final plain = input.substring(cursor, match.start);
      segments.add(MathSegment(content: plain, raw: plain, isMath: false));
    }

    final raw = match.group(0) ?? '';
    var inner = raw;
    var isDisplay = false;

    if (raw.startsWith(r'$$') && raw.endsWith(r'$$') && raw.length > 4) {
      inner = raw.substring(2, raw.length - 2).trim();
      isDisplay = true;
    } else if (raw.startsWith(r'\[') &&
        raw.endsWith(r'\]') &&
        raw.length > 4) {
      inner = raw.substring(2, raw.length - 2).trim();
      isDisplay = true;
    } else if (raw.startsWith(r'\(') &&
        raw.endsWith(r'\)') &&
        raw.length > 4) {
      inner = raw.substring(2, raw.length - 2).trim();
    } else if (raw.startsWith(r'$') && raw.endsWith(r'$') && raw.length > 2) {
      inner = raw.substring(1, raw.length - 1).trim();
    }

    if (inner.isNotEmpty) {
      segments.add(
        MathSegment(
          content: inner,
          raw: raw,
          isMath: true,
          isDisplay: isDisplay,
        ),
      );
    } else {
      segments.add(MathSegment(content: raw, raw: raw, isMath: false));
    }

    cursor = match.end;
  }

  if (cursor < input.length) {
    final tail = input.substring(cursor);
    segments.add(MathSegment(content: tail, raw: tail, isMath: false));
  }

  return segments;
}

/// Renders text containing inline or display LaTeX math expressions using
/// `flutter_math_fork`, falling back cleanly to plain [Text] when no math
/// delimiters are present or if parsing fails.
class MathText extends StatelessWidget {
  final String text;
  final TextStyle? style;
  final int? maxLines;
  final TextOverflow? overflow;
  final TextAlign? textAlign;

  const MathText(
    this.text, {
    super.key,
    this.style,
    this.maxLines,
    this.overflow,
    this.textAlign,
  });

  @override
  Widget build(BuildContext context) {
    final segments = parseMathSegments(text);
    final hasMath = segments.any((s) => s.isMath);

    if (!hasMath) {
      return Text(
        text,
        style: style,
        maxLines: maxLines,
        overflow: overflow,
        textAlign: textAlign,
      );
    }

    final effectiveStyle = style ?? DefaultTextStyle.of(context).style;

    return Text.rich(
      TextSpan(
        style: effectiveStyle,
        children: segments.map<InlineSpan>((seg) {
          if (!seg.isMath) {
            return TextSpan(text: seg.content);
          }

          if (seg.isDisplay) {
            return WidgetSpan(
              alignment: PlaceholderAlignment.middle,
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 4),
                child: SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: Math.tex(
                    seg.content,
                    mathStyle: MathStyle.display,
                    textStyle: effectiveStyle,
                    onErrorFallback: (_) => Text(
                      seg.raw,
                      style: effectiveStyle,
                    ),
                  ),
                ),
              ),
            );
          }

          return WidgetSpan(
            alignment: PlaceholderAlignment.middle,
            child: Math.tex(
              seg.content,
              mathStyle: MathStyle.text,
              textStyle: effectiveStyle,
              onErrorFallback: (_) => Text(
                seg.raw,
                style: effectiveStyle,
              ),
            ),
          );
        }).toList(),
      ),
      maxLines: maxLines,
      overflow: overflow ?? TextOverflow.clip,
      textAlign: textAlign ?? TextAlign.start,
    );
  }
}
