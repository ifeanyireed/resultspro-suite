import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/markdown_lesson_view.dart';
import '../../../../core/widgets/math_text.dart';

/// 7-Tab Study Pack Viewer & Previewer (Scheme, Notes, Videos, Flashcards,
/// Quizzes, Exams, Badges) matching web `/dashboard/downloads`.
class StudyPackPreviewSheet extends StatefulWidget {
  final Map<String, dynamic> bundle;
  final Map<String, String> localAssetPaths;
  final bool isOffline;

  const StudyPackPreviewSheet({
    super.key,
    required this.bundle,
    this.localAssetPaths = const {},
    this.isOffline = false,
  });

  @override
  State<StudyPackPreviewSheet> createState() => _StudyPackPreviewSheetState();
}

class _StudyPackPreviewSheetState extends State<StudyPackPreviewSheet>
    with SingleTickerProviderStateMixin {
  late final TabController _tabController;
  int _selectedWeekIdx = 0;
  int _flashcardIdx = 0;
  bool _flashcardFlipped = false;
  int _selectedQuizIdx = 0;
  final Map<String, int> _quizAnswers = {};
  final Set<String> _submittedQuizzes = {};

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 7, vsync: this);
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  List<Map<String, dynamic>> _listOfMaps(dynamic raw) {
    if (raw is! List) return const [];
    return raw
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
  }

  Map<String, String> _resolveLessonAssets(Map<String, dynamic> lesson) {
    final out = <String, String>{};
    final topReg = widget.bundle['asset_registry'];
    if (topReg is Map) {
      topReg.forEach((k, v) {
        if (v is Map) {
          final url = (v['delivery_url'] ?? v['url'] ?? '').toString();
          if (url.isNotEmpty) out[k.toString()] = url;
        }
      });
    }
    final resolved = lesson['resolved_assets'];
    if (resolved is Map) {
      resolved.forEach((k, v) {
        if (v != null && v.toString().isNotEmpty) {
          out[k.toString()] = v.toString();
        }
      });
    }
    return out;
  }

  List<Map<String, dynamic>> _parseQuestions(dynamic rawQuestions) {
    dynamic decoded = rawQuestions;
    if (rawQuestions is String && rawQuestions.trim().isNotEmpty) {
      try {
        decoded = jsonDecode(rawQuestions);
      } catch (_) {
        decoded = const [];
      }
    }
    return _listOfMaps(decoded);
  }

  @override
  Widget build(BuildContext context) {
    final title = (widget.bundle['title'] ??
            widget.bundle['subject_name'] ??
            'Study Pack')
        .toString();
    final classLabel = (widget.bundle['class_label'] ??
            widget.bundle['class_code'] ??
            '')
        .toString();
    final subjectName = (widget.bundle['subject_name'] ??
            widget.bundle['subject_id'] ??
            '')
        .toString();
    final termLabel =
        (widget.bundle['term_label'] ?? widget.bundle['term'] ?? '').toString();

    final scheme = _listOfMaps(widget.bundle['scheme_of_work']);
    final lessons = _listOfMaps(widget.bundle['lessons']);
    final videos = _listOfMaps(widget.bundle['videos']);
    final flashcards = _listOfMaps(widget.bundle['flashcards']);
    final quizzes = _listOfMaps(widget.bundle['quizzes']);
    final exams = _listOfMaps(widget.bundle['exams']);
    final badges = _listOfMaps(widget.bundle['badges']);

    return SafeArea(
      child: Column(
        children: [
          Container(
            width: 40,
            height: 4,
            margin: const EdgeInsets.only(top: 10, bottom: 8),
            decoration: BoxDecoration(
              color: Colors.black12,
              borderRadius: BorderRadius.circular(4),
            ),
          ),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 6),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: widget.isOffline
                            ? Colors.green.withOpacity(0.12)
                            : AppColors.skyBlue.withOpacity(0.12),
                        borderRadius: BorderRadius.circular(20),
                      ),
                      child: Text(
                        widget.isOffline ? 'Offline Cached' : 'Live Preview',
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w800,
                          color: widget.isOffline
                              ? Colors.green.shade800
                              : AppColors.skyBlue,
                        ),
                      ),
                    ),
                    const Spacer(),
                    IconButton(
                      icon: const Icon(Icons.close, color: AppColors.darkBlue),
                      onPressed: () => Navigator.of(context).pop(),
                    ),
                  ],
                ),
                Text(
                  title,
                  style: const TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w900,
                    color: AppColors.darkBlue,
                  ),
                ),
                const SizedBox(height: 6),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: [
                    if (classLabel.isNotEmpty) _metaChip(classLabel),
                    if (subjectName.isNotEmpty) _metaChip(subjectName),
                    if (termLabel.isNotEmpty) _metaChip(termLabel),
                  ],
                ),
              ],
            ),
          ),
          TabBar(
            controller: _tabController,
            isScrollable: true,
            labelColor: const Color(0xFF146EF5),
            unselectedLabelColor: Colors.black54,
            indicatorColor: const Color(0xFF146EF5),
            labelStyle:
                const TextStyle(fontWeight: FontWeight.w800, fontSize: 12),
            tabs: [
              Tab(text: 'Scheme (${scheme.length})'),
              Tab(text: 'Notes (${lessons.length})'),
              Tab(text: 'Videos (${videos.length})'),
              Tab(text: 'Flashcards (${flashcards.length})'),
              Tab(text: 'Quizzes (${quizzes.length})'),
              Tab(text: 'Exams (${exams.length})'),
              Tab(text: 'Badges (${badges.length})'),
            ],
          ),
          const Divider(height: 1),
          Expanded(
            child: TabBarView(
              controller: _tabController,
              children: [
                _buildSchemeTab(scheme, lessons),
                _buildNotesTab(lessons),
                _buildVideosTab(videos),
                _buildFlashcardsTab(flashcards),
                _buildQuizzesTab(quizzes),
                _buildExamsTab(exams),
                _buildBadgesTab(badges),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _metaChip(String label) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: const Color(0xFFF3F6FC),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Text(
        label,
        style: const TextStyle(
          fontSize: 11,
          fontWeight: FontWeight.w700,
          color: AppColors.darkBlue,
        ),
      ),
    );
  }

  Widget _emptyState(String label) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Text(
          label,
          textAlign: TextAlign.center,
          style: const TextStyle(fontSize: 14, color: Colors.black54),
        ),
      ),
    );
  }

  Widget _buildSchemeTab(
    List<Map<String, dynamic>> scheme,
    List<Map<String, dynamic>> lessons,
  ) {
    if (scheme.isEmpty) {
      return _emptyState('No scheme of work entries in this pack.');
    }
    return ListView.separated(
      padding: const EdgeInsets.all(16),
      itemCount: scheme.length,
      separatorBuilder: (_, __) => const SizedBox(height: 10),
      itemBuilder: (ctx, idx) {
        final unit = scheme[idx];
        final week = (unit['week'] as num?)?.toInt() ?? (idx + 1);
        final topic = (unit['topic'] ?? 'Week $week').toString();
        final subtopic = (unit['subtopic'] ?? '').toString();
        final isPreview = unit['is_preview'] == true;
        return Card(
          shape:
              RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
          child: ListTile(
            contentPadding: const EdgeInsets.all(14),
            leading: CircleAvatar(
              backgroundColor: const Color(0xFF146EF5).withOpacity(0.12),
              child: Text(
                'W$week',
                style: const TextStyle(
                  fontWeight: FontWeight.w900,
                  fontSize: 12,
                  color: Color(0xFF146EF5),
                ),
              ),
            ),
            title: Text(
              topic,
              style: const TextStyle(
                fontWeight: FontWeight.w800,
                color: AppColors.darkBlue,
              ),
            ),
            subtitle: subtopic.isNotEmpty
                ? Padding(
                    padding: const EdgeInsets.only(top: 4),
                    child: Text(subtopic, style: const TextStyle(fontSize: 12)),
                  )
                : null,
            trailing: isPreview
                ? Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                    decoration: BoxDecoration(
                      color: Colors.green.withOpacity(0.12),
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: const Text(
                      'Free Preview',
                      style: TextStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.w800,
                        color: Colors.green,
                      ),
                    ),
                  )
                : const Icon(Icons.chevron_right),
            onTap: () {
              final noteId = (unit['note_id'] ?? unit['topic_id'] ?? '').toString();
              final matchIdx = lessons.indexWhere(
                (l) => (l['content_id'] ?? '').toString() == noteId ||
                    (l['week'] as num?)?.toInt() == week,
              );
              setState(() {
                _selectedWeekIdx = matchIdx >= 0 ? matchIdx : 0;
              });
              _tabController.animateTo(1);
            },
          ),
        );
      },
    );
  }

  Widget _buildNotesTab(List<Map<String, dynamic>> lessons) {
    if (lessons.isEmpty) {
      return _emptyState('No Markdown lesson notes in this pack.');
    }
    final safeIdx = _selectedWeekIdx.clamp(0, lessons.length - 1);
    final active = lessons[safeIdx];
    final body = (active['resolved_markdown'] ??
            active['markdown_content'] ??
            active['content'] ??
            '')
        .toString();

    return Column(
      children: [
        if (lessons.length > 1)
          SizedBox(
            height: 48,
            child: ListView.separated(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
              scrollDirection: Axis.horizontal,
              itemCount: lessons.length,
              separatorBuilder: (_, __) => const SizedBox(width: 8),
              itemBuilder: (ctx, idx) {
                final l = lessons[idx];
                final selected = idx == safeIdx;
                return ChoiceChip(
                  label: Text('Week ${l['week'] ?? (idx + 1)}'),
                  selected: selected,
                  onSelected: (_) => setState(() => _selectedWeekIdx = idx),
                );
              },
            ),
          ),
        Expanded(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(16),
            child: MarkdownLessonView(
              content: body,
              resolvedAssets: _resolveLessonAssets(active),
              localAssetPaths: widget.localAssetPaths,
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildVideosTab(List<Map<String, dynamic>> videos) {
    if (videos.isEmpty) {
      return _emptyState('No curated YouTube video lessons in this pack.');
    }
    return ListView.separated(
      padding: const EdgeInsets.all(16),
      itemCount: videos.length,
      separatorBuilder: (_, __) => const SizedBox(height: 12),
      itemBuilder: (ctx, idx) {
        final v = videos[idx];
        final ytId = (v['youtube_id'] ?? v['youtubeId'] ?? '').toString();
        final ytUrl = (v['youtube_url'] ??
                v['youtubeUrl'] ??
                (ytId.isNotEmpty
                    ? 'https://www.youtube.com/watch?v=$ytId'
                    : ''))
            .toString();
        final summaryMd = (v['offline_summary_markdown'] ??
                v['summary'] ??
                '')
            .toString();

        return Card(
          shape:
              RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  (v['title'] ?? 'Video Lesson').toString(),
                  style: const TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.w800,
                    color: AppColors.darkBlue,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  '${v['instructor'] ?? 'NERDC Faculty'} • ${v['duration'] ?? 'Video'}',
                  style: const TextStyle(fontSize: 12, color: Colors.black54),
                ),
                if (ytUrl.isNotEmpty) ...[
                  const SizedBox(height: 10),
                  ElevatedButton.icon(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFF146EF5),
                      foregroundColor: Colors.white,
                    ),
                    icon: const Icon(Icons.play_circle_outline),
                    label: const Text('Watch on YouTube'),
                    onPressed: () async {
                      final uri = Uri.tryParse(ytUrl);
                      if (uri != null) {
                        await launchUrl(uri,
                            mode: LaunchMode.externalApplication);
                      }
                    },
                  ),
                ],
                if (summaryMd.isNotEmpty) ...[
                  const SizedBox(height: 12),
                  MarkdownLessonView(content: summaryMd),
                ],
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _buildFlashcardsTab(List<Map<String, dynamic>> flashcards) {
    if (flashcards.isEmpty) {
      return _emptyState('No flashcards in this pack.');
    }
    final safeIdx = _flashcardIdx.clamp(0, flashcards.length - 1);
    final card = flashcards[safeIdx];
    final front = (card['front'] ?? card['q'] ?? '').toString();
    final back = (card['back'] ?? card['a'] ?? '').toString();
    final hint = (card['hint'] ?? '').toString();

    return Padding(
      padding: const EdgeInsets.all(20),
      child: Column(
        children: [
          Text(
            'Card ${safeIdx + 1} of ${flashcards.length} • Tap card to flip',
            style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12),
          ),
          const SizedBox(height: 14),
          Expanded(
            child: GestureDetector(
              onTap: () =>
                  setState(() => _flashcardFlipped = !_flashcardFlipped),
              child: Container(
                width: double.infinity,
                padding: const EdgeInsets.all(24),
                decoration: BoxDecoration(
                  color: _flashcardFlipped
                      ? const Color(0xFFF3F6FC)
                      : Colors.white,
                  borderRadius: BorderRadius.circular(24),
                  border: Border.all(color: Colors.black12),
                ),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Text(
                      _flashcardFlipped ? 'ANSWER' : 'QUESTION',
                      style: const TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w800,
                        color: Color(0xFF146EF5),
                        letterSpacing: 1.2,
                      ),
                    ),
                    const SizedBox(height: 12),
                    MathText(
                      _flashcardFlipped ? back : front,
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.w800,
                        color: AppColors.darkBlue,
                      ),
                    ),
                    if (!_flashcardFlipped && hint.isNotEmpty) ...[
                      const SizedBox(height: 14),
                      MathText(
                        'Hint: $hint',
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          fontSize: 12,
                          color: Colors.black54,
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ),
          ),
          const SizedBox(height: 14),
          Row(
            children: [
              Expanded(
                child: OutlinedButton(
                  onPressed: () => setState(() {
                    _flashcardFlipped = false;
                    _flashcardIdx =
                        (safeIdx - 1 + flashcards.length) % flashcards.length;
                  }),
                  child: const Text('Previous'),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFF146EF5),
                    foregroundColor: Colors.white,
                  ),
                  onPressed: () => setState(() {
                    _flashcardFlipped = false;
                    _flashcardIdx = (safeIdx + 1) % flashcards.length;
                  }),
                  child: const Text('Next Card'),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildQuizzesTab(List<Map<String, dynamic>> quizzes) {
    if (quizzes.isEmpty) {
      return _emptyState('No quizzes in this pack.');
    }
    final safeQuizIdx = _selectedQuizIdx.clamp(0, quizzes.length - 1);
    final quiz = quizzes[safeQuizIdx];
    final quizId = (quiz['id'] ?? 'quiz-$safeQuizIdx').toString();
    final questions = _parseQuestions(quiz['questions']);
    final submitted = _submittedQuizzes.contains(quizId);

    return Column(
      children: [
        if (quizzes.length > 1)
          SizedBox(
            height: 48,
            child: ListView.separated(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
              scrollDirection: Axis.horizontal,
              itemCount: quizzes.length,
              separatorBuilder: (_, __) => const SizedBox(width: 8),
              itemBuilder: (ctx, idx) {
                return ChoiceChip(
                  label: Text('Quiz ${idx + 1}'),
                  selected: idx == safeQuizIdx,
                  onSelected: (_) => setState(() => _selectedQuizIdx = idx),
                );
              },
            ),
          ),
        Expanded(
          child: questions.isEmpty
              ? _emptyState(
                  '${quiz['title'] ?? 'Quiz'} has no embedded questions in manifest preview. Download pack to load full questions.',
                )
              : ListView.separated(
                  padding: const EdgeInsets.all(16),
                  itemCount: questions.length + 1,
                  separatorBuilder: (_, __) => const SizedBox(height: 12),
                  itemBuilder: (ctx, idx) {
                    if (idx == questions.length) {
                      return ElevatedButton(
                        style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFF146EF5),
                          foregroundColor: Colors.white,
                          padding: const EdgeInsets.symmetric(vertical: 14),
                        ),
                        onPressed: () =>
                            setState(() => _submittedQuizzes.add(quizId)),
                        child: Text(submitted ? 'Checked' : 'Check Answers'),
                      );
                    }
                    final q = questions[idx];
                    final opts = (q['options'] as List? ?? [])
                        .map((o) => o.toString())
                        .toList();
                    final correctIdx =
                        (q['correct_index'] as num?)?.toInt() ?? 0;
                    final answerKey = '$quizId:$idx';
                    final picked = _quizAnswers[answerKey];
                    final explanation = (q['explanation'] ?? '').toString();

                    return Card(
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(16),
                      ),
                      child: Padding(
                        padding: const EdgeInsets.all(14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            MathText(
                              'Q${idx + 1}. ${q['question'] ?? q['prompt'] ?? ''}',
                              style: const TextStyle(
                                fontWeight: FontWeight.w800,
                                fontSize: 14,
                                color: AppColors.darkBlue,
                              ),
                            ),
                            const SizedBox(height: 8),
                            ...List.generate(opts.length, (oIdx) {
                              return RadioListTile<int>(
                                dense: true,
                                contentPadding: EdgeInsets.zero,
                                value: oIdx,
                                groupValue: picked,
                                title: MathText(
                                  opts[oIdx],
                                  style: const TextStyle(fontSize: 13.5),
                                ),
                                onChanged: submitted
                                    ? null
                                    : (v) => setState(
                                        () => _quizAnswers[answerKey] = v!),
                              );
                            }),
                            if (submitted && explanation.isNotEmpty)
                              Container(
                                margin: const EdgeInsets.only(top: 6),
                                padding: const EdgeInsets.all(10),
                                decoration: BoxDecoration(
                                  color: (picked == correctIdx
                                          ? Colors.green
                                          : Colors.orange)
                                      .withOpacity(0.1),
                                  borderRadius: BorderRadius.circular(10),
                                ),
                                child: MathText(
                                  explanation,
                                  style: const TextStyle(fontSize: 12.5),
                                ),
                              ),
                          ],
                        ),
                      ),
                    );
                  },
                ),
        ),
      ],
    );
  }

  Widget _buildExamsTab(List<Map<String, dynamic>> exams) {
    if (exams.isEmpty) {
      return _emptyState('No Mock CBT Exams bundled in this pack.');
    }
    return ListView.separated(
      padding: const EdgeInsets.all(16),
      itemCount: exams.length,
      separatorBuilder: (_, __) => const SizedBox(height: 12),
      itemBuilder: (ctx, idx) {
        final ex = exams[idx];
        final questions = _parseQuestions(ex['questions']);
        return Card(
          shape:
              RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  (ex['title'] ?? 'Mock CBT Exam').toString(),
                  style: const TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.w800,
                    color: AppColors.darkBlue,
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  '${ex['exam_type'] ?? 'TERMINAL_MOCK'} • ${ex['duration_min'] ?? 30} mins • Pass: ${ex['pass_score_pct'] ?? 60}% • ${questions.length} questions',
                  style: const TextStyle(fontSize: 12, color: Colors.black54),
                ),
                if ((ex['instructions'] ?? '').toString().isNotEmpty) ...[
                  const SizedBox(height: 8),
                  Text(
                    ex['instructions'].toString(),
                    style: const TextStyle(fontSize: 13),
                  ),
                ],
                if (questions.isNotEmpty) ...[
                  const Divider(height: 20),
                  ...questions.take(5).toList().asMap().entries.map((entry) {
                    return Padding(
                      padding: const EdgeInsets.only(bottom: 8),
                      child: MathText(
                        '${entry.key + 1}. ${entry.value['question'] ?? ''}',
                        style: const TextStyle(fontSize: 13),
                      ),
                    );
                  }),
                ],
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _buildBadgesTab(List<Map<String, dynamic>> badges) {
    if (badges.isEmpty) {
      return _emptyState('No Mastery Badges configured for this pack.');
    }
    return ListView.separated(
      padding: const EdgeInsets.all(16),
      itemCount: badges.length,
      separatorBuilder: (_, __) => const SizedBox(height: 12),
      itemBuilder: (ctx, idx) {
        final b = badges[idx];
        final tier = (b['tier'] ?? 'GOLD').toString();
        final xp = (b['xp_bonus'] as num?)?.toInt() ?? 0;
        return Card(
          shape:
              RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
          child: ListTile(
            contentPadding: const EdgeInsets.all(14),
            leading: CircleAvatar(
              backgroundColor: Colors.amber.withOpacity(0.18),
              child: const Icon(Icons.workspace_premium, color: Colors.amber),
            ),
            title: Text(
              (b['name'] ?? 'Mastery Badge').toString(),
              style: const TextStyle(
                fontWeight: FontWeight.w800,
                color: AppColors.darkBlue,
              ),
            ),
            subtitle: Padding(
              padding: const EdgeInsets.only(top: 4),
              child: Text(
                '${b['description'] ?? ''}\nTier: $tier • +$xp XP',
                style: const TextStyle(fontSize: 12.5),
              ),
            ),
          ),
        );
      },
    );
  }
}
