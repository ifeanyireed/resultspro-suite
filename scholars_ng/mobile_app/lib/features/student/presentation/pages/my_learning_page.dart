import 'package:flutter/material.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/scroll_reveal.dart';

class MyLearningPage extends StatefulWidget {
  final bool isTab;
  final bool embedded;
  const MyLearningPage({super.key, this.isTab = false, this.embedded = false});

  @override
  State<MyLearningPage> createState() => _MyLearningPageState();
}

class _MyLearningPageState extends State<MyLearningPage> {
  bool _loading = false;
  List<Map<String, dynamic>> _subjects = [
    {
      'title': 'Mathematics',
      'topic': 'Algebra & Geometry',
      'progress': 0.75,
      'icon': Icons.calculate_outlined,
      'color': Colors.blue,
    },
    {
      'title': 'Science',
      'topic': 'Physics & Chemistry',
      'progress': 0.60,
      'icon': Icons.science_outlined,
      'color': Colors.green,
    },
    {
      'title': 'History',
      'topic': 'World War II',
      'progress': 0.40,
      'icon': Icons.history_edu,
      'color': Colors.orange,
    },
    {
      'title': 'Literature',
      'topic': 'Shakespeare',
      'progress': 0.90,
      'icon': Icons.menu_book_outlined,
      'color': Colors.purple,
    },
  ];

  @override
  void initState() {
    super.initState();
    if (SessionContext.instance.isAuthenticated) {
      _loadSubjects();
    }
  }

  Future<void> _loadSubjects() async {
    setState(() => _loading = true);
    try {
      final resp =
          await SuiteServices.instance.classroom.getDashboardSubjects();
      final raw = resp['subjects'] ?? resp['data'];
      if (raw is List && raw.isNotEmpty && mounted) {
        final colors = [Colors.blue, Colors.green, Colors.orange, Colors.purple];
        setState(() {
          _subjects = raw.asMap().entries.map((entry) {
            final idx = entry.key;
            final m = Map<String, dynamic>.from(entry.value as Map);
            final pct = (m['progress'] as num?)?.toDouble() ?? 0.5;
            return {
              'id': (m['id'] ?? m['subject_id'] ?? '').toString(),
              'title': (m['name'] ?? m['title'] ?? 'Subject').toString(),
              'topic': (m['current_topic'] ?? m['topic'] ?? 'NERDC Curriculum')
                  .toString(),
              'progress': pct > 1 ? pct / 100.0 : pct,
              'icon': Icons.menu_book_outlined,
              'color': colors[idx % colors.length],
            };
          }).toList();
        });
      }
    } catch (_) {
      // Keep default/offline subjects
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _openSubjectNotes(Map<String, dynamic> subject) async {
    String noteTitle = '${subject['title']} — ${subject['topic']}';
    String noteBody =
        'Review key definitions, worked examples, and NERDC curriculum objectives for ${subject['topic']}.';
    try {
      final resp = await SuiteServices.instance.classroom.getNotes();
      final raw = resp['notes'] ?? resp['data'];
      if (raw is List && raw.isNotEmpty) {
        final match = raw.cast<Map>().firstWhere(
              (n) => (n['subject'] ?? n['subject_name'] ?? '')
                  .toString()
                  .toLowerCase()
                  .contains(subject['title'].toString().toLowerCase()),
              orElse: () => raw.first as Map,
            );
        noteTitle = (match['title'] ?? match['topic'] ?? noteTitle).toString();
        noteBody =
            (match['content'] ?? match['markdown_content'] ?? noteBody)
                .toString();
      }
    } catch (_) {}

    if (!mounted) return;
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => DraggableScrollableSheet(
        expand: false,
        initialChildSize: 0.65,
        maxChildSize: 0.9,
        builder: (ctx, scrollController) => Padding(
          padding: const EdgeInsets.all(24),
          child: ListView(
            controller: scrollController,
            children: [
              Text(
                noteTitle,
                style: const TextStyle(
                  fontSize: 20,
                  fontWeight: FontWeight.w900,
                  color: AppColors.darkBlue,
                ),
              ),
              const SizedBox(height: 16),
              Text(
                noteBody,
                style: const TextStyle(
                  fontSize: 15,
                  height: 1.6,
                  color: AppColors.darkBlue,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: widget.embedded ? null : AppBar(
        backgroundColor: Colors.transparent,
        elevation: 0,
        centerTitle: true,
        automaticallyImplyLeading: !widget.isTab,
        leading: widget.isTab
            ? null
            : IconButton(
                icon: const Icon(Icons.arrow_back_ios_new_rounded,
                    color: AppColors.darkBlue, size: 20),
                onPressed: () => Navigator.pop(context),
              ),
        title: const Text('My Learning',
            style: TextStyle(
                color: AppColors.darkBlue,
                fontSize: 18,
                fontWeight: FontWeight.w900)),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh, color: AppColors.darkBlue),
            onPressed: _loading ? null : _loadSubjects,
          ),
        ],
      ),
      body: Column(
        children: [
          if (_loading) const LinearProgressIndicator(),
          Expanded(
            child: ListView.separated(
              physics: const BouncingScrollPhysics(),
              padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
              itemCount: _subjects.length,
              separatorBuilder: (_, __) => const SizedBox(height: 16),
              itemBuilder: (context, index) {
                final s = _subjects[index];
                return InkWell(
                  borderRadius: BorderRadius.circular(24),
                  onTap: () => _openSubjectNotes(s),
                  child: _buildSubjectCard(
                    s['title'] as String,
                    s['topic'] as String,
                    (s['progress'] as double).clamp(0.0, 1.0),
                    s['icon'] as IconData,
                    s['color'] as Color,
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSubjectCard(
      String title, String topic, double progress, IconData icon, Color color) {
    return ScrollReveal(
      child: Container(
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(24),
          boxShadow: [
            BoxShadow(
                color: Colors.black.withOpacity(0.02),
                blurRadius: 15,
                offset: const Offset(0, 5))
          ],
        ),
        child: Column(
          children: [
            Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                      color: color.withOpacity(0.1), shape: BoxShape.circle),
                  child: Icon(icon, color: color, size: 24),
                ),
                const SizedBox(width: 16),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(title,
                          style: const TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.bold,
                              color: AppColors.darkBlue)),
                      const SizedBox(height: 4),
                      Text('Current: $topic',
                          style: TextStyle(
                              fontSize: 12,
                              color: AppColors.darkBlue.withOpacity(0.5))),
                    ],
                  ),
                ),
                const Icon(Icons.play_circle_fill_outlined,
                    color: AppColors.skyBlue, size: 32),
              ],
            ),
            const SizedBox(height: 16),
            Row(
              children: [
                Expanded(
                  child: LinearProgressIndicator(
                    value: progress,
                    backgroundColor: color.withOpacity(0.1),
                    valueColor: AlwaysStoppedAnimation<Color>(color),
                    borderRadius: BorderRadius.circular(4),
                    minHeight: 6,
                  ),
                ),
                const SizedBox(width: 12),
                Text('${(progress * 100).toInt()}%',
                    style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.bold,
                        color: AppColors.darkBlue)),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
