import 'dart:io';
import 'package:flutter/material.dart';
import '../theme/app_colors.dart';
import 'math_text.dart';

final RegExp _yamlFrontmatterRegex = RegExp(
  r'^---\s*\r?\n[\s\S]*?\r?\n---\s*(?:\r?\n|$)',
);
final RegExp _imageLineRegex = RegExp(r'^!\[(.*?)\]\((.*?)\)$');
final RegExp _headingRegex = RegExp(r'^(#{1,4})\s+(.*)$');
final RegExp _ulRegex = RegExp(r'^[-*]\s+(.*)$');
final RegExp _olRegex = RegExp(r'^\d+\.\s+(.*)$');
final RegExp _tableSepRegex = RegExp(r'^\|[\s:-]+\|');

/// Strips leading YAML frontmatter (`--- ... ---`) from NERDC Markdown lessons.
String stripYamlFrontmatter(String raw) {
  final trimmed = raw.trim();
  if (!trimmed.startsWith('---')) return trimmed;
  final match = _yamlFrontmatterRegex.firstMatch(trimmed);
  if (match == null) return trimmed;
  return trimmed.substring(match.end).trim();
}

String _cleanInlineFormatting(String text) {
  return text
      .replaceAllMapped(RegExp(r'\[([^\]]+)\]\((https?://[^)]+)\)'), (m) => m[1] ?? '')
      .replaceAllMapped(RegExp(r'\*\*([^*]+)\*\*'), (m) => m[1] ?? '')
      .replaceAllMapped(RegExp(r'`([^`]+)`'), (m) => m[1] ?? '');
}

/// Renders NERDC lesson Markdown with YAML frontmatter stripped, headings,
/// lists, Markdown tables, Cloudinary/local images, and `flutter_math_fork`
/// LaTeX via [MathText].
class MarkdownLessonView extends StatelessWidget {
  final String content;
  final Map<String, String> resolvedAssets;
  final Map<String, String> localAssetPaths;

  const MarkdownLessonView({
    super.key,
    required this.content,
    this.resolvedAssets = const {},
    this.localAssetPaths = const {},
  });

  @override
  Widget build(BuildContext context) {
    final stripped = stripYamlFrontmatter(content);
    if (stripped.isEmpty) {
      return const Text(
        'Lesson content is not available yet.',
        style: TextStyle(fontSize: 14, color: Colors.black54),
      );
    }

    final lines = stripped.split(RegExp(r'\r?\n'));
    final widgets = <Widget>[];
    var i = 0;

    while (i < lines.length) {
      final trimmed = lines[i].trim();
      if (trimmed.isEmpty) {
        i++;
        continue;
      }

      // Display math block $$...$$ or \[...\]
      if (trimmed.startsWith(r'$$') || trimmed.startsWith(r'\[')) {
        final closeDelim = trimmed.startsWith(r'$$') ? r'$$' : r'\]';
        final buf = <String>[trimmed];
        if (!trimmed.endsWith(closeDelim) || trimmed.length <= 4) {
          i++;
          while (i < lines.length) {
            final next = lines[i].trim();
            buf.add(next);
            i++;
            if (next.endsWith(closeDelim)) break;
          }
        } else {
          i++;
        }
        widgets.add(
          Container(
            width: double.infinity,
            margin: const EdgeInsets.symmetric(vertical: 8),
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            decoration: BoxDecoration(
              color: const Color(0xFFF3F6FC),
              borderRadius: BorderRadius.circular(12),
            ),
            child: MathText(
              buf.join(' '),
              textAlign: TextAlign.center,
              style: const TextStyle(
                fontSize: 15,
                height: 1.5,
                color: AppColors.darkBlue,
              ),
            ),
          ),
        );
        continue;
      }

      // Image ![alt](src)
      final imgMatch = _imageLineRegex.firstMatch(trimmed);
      if (imgMatch != null) {
        final alt = (imgMatch.group(1) ?? '').trim();
        final rawSrc = (imgMatch.group(2) ?? '').trim();
        final localPath = localAssetPaths[rawSrc];
        final networkUrl = resolvedAssets[rawSrc] ?? rawSrc;

        widgets.add(
          Container(
            margin: const EdgeInsets.symmetric(vertical: 10),
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: const Color(0xFFF8FAFC),
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: Colors.black12),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                ClipRRect(
                  borderRadius: BorderRadius.circular(10),
                  child: _buildImage(localPath, networkUrl),
                ),
                if (alt.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  Text(
                    alt,
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: Colors.black54,
                    ),
                  ),
                ],
              ],
            ),
          ),
        );
        i++;
        continue;
      }

      // Headings
      final hMatch = _headingRegex.firstMatch(trimmed);
      if (hMatch != null) {
        final level = hMatch.group(1)!.length;
        final text = _cleanInlineFormatting(hMatch.group(2) ?? '');
        final fontSize = level == 1
            ? 20.0
            : level == 2
                ? 17.0
                : 15.0;
        final color = level == 2 ? const Color(0xFF146EF5) : AppColors.darkBlue;
        widgets.add(
          Padding(
            padding: EdgeInsets.only(top: level == 1 ? 4 : 12, bottom: 4),
            child: MathText(
              text,
              style: TextStyle(
                fontSize: fontSize,
                fontWeight: FontWeight.w800,
                color: color,
                height: 1.35,
              ),
            ),
          ),
        );
        i++;
        continue;
      }

      // Markdown Table
      if (trimmed.startsWith('|') &&
          i + 1 < lines.length &&
          _tableSepRegex.hasMatch(lines[i + 1].trim())) {
        List<String> parseRow(String row) => row
            .trim()
            .replaceFirst(RegExp(r'^\|'), '')
            .replaceFirst(RegExp(r'\|$'), '')
            .split('|')
            .map((c) => _cleanInlineFormatting(c.trim()))
            .toList();

        final headers = parseRow(trimmed);
        i += 2;
        final rows = <List<String>>[];
        while (i < lines.length && lines[i].trim().startsWith('|')) {
          rows.add(parseRow(lines[i]));
          i++;
        }

        widgets.add(
          Container(
            margin: const EdgeInsets.symmetric(vertical: 10),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: Colors.black12),
            ),
            child: SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: DataTable(
                headingRowColor: WidgetStateProperty.all(const Color(0xFFF3F6FC)),
                columns: headers
                    .map(
                      (h) => DataColumn(
                        label: MathText(
                          h,
                          style: const TextStyle(
                            fontWeight: FontWeight.w700,
                            fontSize: 13,
                            color: AppColors.darkBlue,
                          ),
                        ),
                      ),
                    )
                    .toList(),
                rows: rows
                    .map(
                      (r) => DataRow(
                        cells: List.generate(
                          headers.length,
                          (cIdx) => DataCell(
                            MathText(
                              cIdx < r.length ? r[cIdx] : '',
                              style: const TextStyle(
                                fontSize: 13,
                                color: AppColors.darkBlue,
                              ),
                            ),
                          ),
                        ),
                      ),
                    )
                    .toList(),
              ),
            ),
          ),
        );
        continue;
      }

      // Unordered list
      final ulMatch = _ulRegex.firstMatch(trimmed);
      if (ulMatch != null) {
        final itemText = _cleanInlineFormatting(ulMatch.group(1) ?? '');
        widgets.add(
          Padding(
            padding: const EdgeInsets.only(left: 8, top: 3, bottom: 3),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  '•  ',
                  style: TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w800,
                    color: Color(0xFF146EF5),
                  ),
                ),
                Expanded(
                  child: MathText(
                    itemText,
                    style: const TextStyle(
                      fontSize: 14.5,
                      height: 1.55,
                      color: AppColors.darkBlue,
                    ),
                  ),
                ),
              ],
            ),
          ),
        );
        i++;
        continue;
      }

      // Ordered list
      final olMatch = _olRegex.firstMatch(trimmed);
      if (olMatch != null) {
        final numPrefix = trimmed.split('.').first;
        final itemText = _cleanInlineFormatting(olMatch.group(1) ?? '');
        widgets.add(
          Padding(
            padding: const EdgeInsets.only(left: 8, top: 3, bottom: 3),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  '$numPrefix. ',
                  style: const TextStyle(
                    fontSize: 14.5,
                    fontWeight: FontWeight.w700,
                    color: Color(0xFF146EF5),
                  ),
                ),
                Expanded(
                  child: MathText(
                    itemText,
                    style: const TextStyle(
                      fontSize: 14.5,
                      height: 1.55,
                      color: AppColors.darkBlue,
                    ),
                  ),
                ),
              ],
            ),
          ),
        );
        i++;
        continue;
      }

      // Paragraph
      final para = <String>[trimmed];
      i++;
      while (i < lines.length) {
        final next = lines[i].trim();
        if (next.isEmpty ||
            next.startsWith('#') ||
            next.startsWith(r'$$') ||
            next.startsWith(r'\[') ||
            next.startsWith('![') ||
            next.startsWith('|') ||
            _ulRegex.hasMatch(next) ||
            _olRegex.hasMatch(next)) {
          break;
        }
        para.add(next);
        i++;
      }
      widgets.add(
        Padding(
          padding: const EdgeInsets.symmetric(vertical: 4),
          child: MathText(
            _cleanInlineFormatting(para.join(' ')),
            style: const TextStyle(
              fontSize: 14.5,
              height: 1.6,
              color: AppColors.darkBlue,
            ),
          ),
        ),
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: widgets,
    );
  }

  Widget _buildImage(String? localPath, String networkUrl) {
    if (localPath != null && localPath.isNotEmpty && File(localPath).existsSync()) {
      return Image.file(
        File(localPath),
        fit: BoxFit.contain,
        errorBuilder: (_, __, ___) => _imagePlaceholder(),
      );
    }
    if (networkUrl.startsWith('http://') || networkUrl.startsWith('https://')) {
      return Image.network(
        networkUrl,
        fit: BoxFit.contain,
        errorBuilder: (_, __, ___) => _imagePlaceholder(),
      );
    }
    return _imagePlaceholder();
  }

  Widget _imagePlaceholder() {
    return Container(
      height: 100,
      alignment: Alignment.center,
      color: const Color(0xFFEEF2F8),
      child: const Icon(Icons.image_outlined, color: Colors.black38, size: 32),
    );
  }
}
