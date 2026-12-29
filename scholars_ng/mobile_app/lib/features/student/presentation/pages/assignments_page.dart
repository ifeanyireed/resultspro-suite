import 'package:flutter/material.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/scroll_reveal.dart';

class AssignmentsPage extends StatefulWidget {
  final bool isTab;
  const AssignmentsPage({super.key, this.isTab = false});

  @override
  State<AssignmentsPage> createState() => _AssignmentsPageState();
}

class _AssignmentsPageState extends State<AssignmentsPage>
    with SingleTickerProviderStateMixin {
  late TabController _tabController;
  bool _loading = false;

  List<Map<String, String>> _pending = [
    {
      'title': 'Math Assignment #5',
      'subtitle': 'Mathematics • Due tomorrow',
      'status': 'Pending',
    },
    {
      'title': 'Biology Lab Report',
      'subtitle': 'Biology • Due in 3 days',
      'status': 'Pending',
    },
  ];
  List<Map<String, String>> _submitted = [
    {
      'title': 'History Essay',
      'subtitle': 'History • Submitted yesterday',
      'status': 'Submitted',
    },
  ];
  List<Map<String, String>> _graded = [
    {
      'title': 'Physics Worksheet',
      'subtitle': 'Physics • Graded',
      'status': 'A (95%)',
    },
    {
      'title': 'English Book Review',
      'subtitle': 'English • Graded',
      'status': 'B+ (88%)',
    },
  ];

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 3, vsync: this);
    if (SessionContext.instance.isAuthenticated) {
      _loadHomework();
    }
  }

  Future<void> _loadHomework() async {
    setState(() => _loading = true);
    try {
      final resp = await SuiteServices.instance.campus.getHomework();
      final raw = resp['homework'] ?? resp['assignments'] ?? resp['data'];
      if (raw is List && raw.isNotEmpty && mounted) {
        final nextPending = <Map<String, String>>[];
        final nextSubmitted = <Map<String, String>>[];
        final nextGraded = <Map<String, String>>[];
        for (final item in raw) {
          final m = Map<String, dynamic>.from(item as Map);
          final status = (m['status'] ?? 'pending').toString().toLowerCase();
          final entry = {
            'title': (m['title'] ?? 'Homework').toString(),
            'subtitle':
                '${m['subject'] ?? 'Subject'} • ${m['due_date'] ?? status}',
            'status': (m['grade'] ?? m['status'] ?? 'Pending').toString(),
          };
          if (status.contains('grad')) {
            nextGraded.add(entry);
          } else if (status.contains('submit')) {
            nextSubmitted.add(entry);
          } else {
            nextPending.add(entry);
          }
        }
        setState(() {
          _pending = nextPending;
          _submitted = nextSubmitted;
          _graded = nextGraded;
        });
      }
    } catch (_) {}
    if (mounted) setState(() => _loading = false);
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: AppBar(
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
        title: const Text('Assignments',
            style: TextStyle(
                color: AppColors.darkBlue,
                fontSize: 18,
                fontWeight: FontWeight.w900)),
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(60),
          child: Column(
            children: [
              if (_loading) const LinearProgressIndicator(),
              Container(
                margin: const EdgeInsets.symmetric(horizontal: 24, vertical: 8),
                padding: const EdgeInsets.all(4),
                decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(30)),
                child: TabBar(
                  controller: _tabController,
                  indicator: BoxDecoration(
                      borderRadius: BorderRadius.circular(26),
                      color: AppColors.skyBlue),
                  labelColor: Colors.white,
                  unselectedLabelColor: AppColors.darkBlue.withOpacity(0.5),
                  labelStyle: const TextStyle(
                      fontWeight: FontWeight.bold, fontSize: 13),
                  tabs: const [
                    Tab(text: 'Pending'),
                    Tab(text: 'Submitted'),
                    Tab(text: 'Graded'),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
      body: TabBarView(
        controller: _tabController,
        children: [
          _buildList(_pending
              .map((e) => _buildAssignmentCard(
                  e['title']!,
                  e['subtitle']!,
                  e['status']!,
                  Colors.orange,
                  Icons.warning_amber_rounded))
              .toList()),
          _buildList(_submitted
              .map((e) => _buildAssignmentCard(
                  e['title']!,
                  e['subtitle']!,
                  e['status']!,
                  Colors.blue,
                  Icons.check_circle_outline))
              .toList()),
          _buildList(_graded
              .map((e) => _buildAssignmentCard(
                  e['title']!,
                  e['subtitle']!,
                  e['status']!,
                  Colors.green,
                  Icons.grade))
              .toList()),
        ],
      ),
    );
  }

  Widget _buildList(List<Widget> children) {
    if (children.isEmpty) {
      return const Center(child: Text('No assignments in this category.'));
    }
    return ListView(
      padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 24),
      physics: const BouncingScrollPhysics(),
      children: children
          .map((child) => Padding(
              padding: const EdgeInsets.only(bottom: 16),
              child: ScrollReveal(child: child)))
          .toList(),
    );
  }

  Widget _buildAssignmentCard(String title, String subtitle, String status,
      Color statusColor, IconData icon) {
    return Container(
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
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
                color: statusColor.withOpacity(0.1), shape: BoxShape.circle),
            child: Icon(icon, color: statusColor, size: 24),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title,
                    style: const TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.bold,
                        color: AppColors.darkBlue)),
                const SizedBox(height: 4),
                Text(subtitle,
                    style: TextStyle(
                        fontSize: 12,
                        color: AppColors.darkBlue.withOpacity(0.5))),
              ],
            ),
          ),
          Text(status,
              style: TextStyle(
                  color: statusColor,
                  fontSize: 13,
                  fontWeight: FontWeight.bold)),
        ],
      ),
    );
  }
}
