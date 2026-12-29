import 'package:flutter/material.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/theme/app_colors.dart';
import 'tutor_profile_page.dart';
import 'tutor_sessions_page.dart';

/// SCR-401: TutorsPRO Discovery & Marketplace (`service_tutorspro`).
class TutorMarketplacePage extends StatefulWidget {
  final bool isTab;
  final bool embedded;
  final String? initialSubject;
  const TutorMarketplacePage({
    super.key,
    this.isTab = false,
    this.embedded = false,
    this.initialSubject,
  });

  @override
  State<TutorMarketplacePage> createState() => _TutorMarketplacePageState();
}

class _TutorMarketplacePageState extends State<TutorMarketplacePage> {
  String _selectedSubject = 'All';
  String _searchQuery = '';
  bool _loading = false;

  final List<String> _subjects = const [
    'All',
    'Mathematics',
    'English',
    'Physics',
    'Chemistry',
    'Biology',
    'Coding',
  ];

  List<Map<String, dynamic>> _tutors = [
    {
      'id': 'tut-01',
      'name': 'Dr. Chinedu Okafor',
      'subject': 'Mathematics',
      'rating': 4.9,
      'reviews': 42,
      'rate': '₦5,500/hr',
      'curriculum': 'NERDC & IGCSE',
      'verified': true,
      'bio': '10+ years preparing SS1–SS3 students for WAEC, JAMB, and Olympiad Mathematics.',
    },
    {
      'id': 'tut-02',
      'name': 'Amina Bello',
      'subject': 'English',
      'rating': 4.8,
      'reviews': 31,
      'rate': '₦4,500/hr',
      'curriculum': 'NERDC & British',
      'verified': true,
      'bio': 'Specialist in comprehension, essay writing, and phonics for Primary & JSS learners.',
    },
    {
      'id': 'tut-03',
      'name': 'Tunde Adeyemi',
      'subject': 'Physics',
      'rating': 4.9,
      'reviews': 27,
      'rate': '₦6,000/hr',
      'curriculum': 'NERDC',
      'verified': true,
      'bio': 'Hands-on Physics and Further Maths tutor with interactive problem-solving sessions.',
    },
    {
      'id': 'tut-04',
      'name': 'Ngozi Eze',
      'subject': 'Chemistry',
      'rating': 4.7,
      'reviews': 19,
      'rate': '₦5,000/hr',
      'curriculum': 'NERDC & WAEC',
      'verified': true,
      'bio': 'Organic and stoichiometry specialist helping students turn weak topics into A1 grades.',
    },
  ];

  @override
  void initState() {
    super.initState();
    if (widget.initialSubject != null &&
        _subjects.contains(widget.initialSubject)) {
      _selectedSubject = widget.initialSubject!;
    }
    _fetchTutors();
  }

  Future<void> _fetchTutors() async {
    setState(() => _loading = true);
    try {
      final resp = await SuiteServices.instance.tutors.listTutors(
        subject: _selectedSubject == 'All' ? null : _selectedSubject,
        query: _searchQuery.trim(),
      );
      final raw = resp['tutors'] ?? resp['data'];
      if (raw is List && raw.isNotEmpty && mounted) {
        setState(() {
          _tutors = raw.map((e) => e as Map<String, dynamic>).toList();
        });
      }
    } catch (_) {
      // Keep local preview tutors if offline
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final filtered = _tutors.where((t) {
      final matchesSubject =
          _selectedSubject == 'All' || t['subject'] == _selectedSubject;
      final q = _searchQuery.trim().toLowerCase();
      final matchesQuery = q.isEmpty ||
          (t['name'] as String).toLowerCase().contains(q) ||
          (t['subject'] as String).toLowerCase().contains(q);
      return matchesSubject && matchesQuery;
    }).toList();

    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: widget.embedded ? null : AppBar(
        automaticallyImplyLeading: !widget.isTab,
        backgroundColor: Colors.white,
        elevation: 0,
        title: const Text(
          'TutorsPRO Marketplace',
          style: TextStyle(
            color: AppColors.darkBlue,
            fontWeight: FontWeight.w900,
          ),
        ),
        actions: [
          IconButton(
            tooltip: 'My Sessions',
            icon: const Icon(Icons.video_call_outlined, color: AppColors.skyBlue),
            onPressed: () {
              Navigator.push(
                context,
                MaterialPageRoute(builder: (_) => const TutorSessionsPage()),
              );
            },
          ),
        ],
      ),
      body: Column(
        children: [
          Container(
            color: Colors.white,
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 12),
            child: Column(
              children: [
                TextField(
                  onChanged: (v) => setState(() => _searchQuery = v),
                  decoration: InputDecoration(
                    hintText: 'Search verified tutors or subjects...',
                    prefixIcon: const Icon(Icons.search, color: AppColors.skyBlue),
                    filled: true,
                    fillColor: const Color(0xFFF4F7FC),
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(14),
                      borderSide: BorderSide.none,
                    ),
                  ),
                ),
                const SizedBox(height: 12),
                SizedBox(
                  height: 36,
                  child: ListView.separated(
                    scrollDirection: Axis.horizontal,
                    itemCount: _subjects.length,
                    separatorBuilder: (_, __) => const SizedBox(width: 8),
                    itemBuilder: (context, index) {
                      final subject = _subjects[index];
                      final selected = subject == _selectedSubject;
                      return ChoiceChip(
                        label: Text(subject),
                        selected: selected,
                        selectedColor: AppColors.skyBlue,
                        labelStyle: TextStyle(
                          color: selected ? Colors.white : AppColors.darkBlue,
                          fontWeight: FontWeight.w600,
                        ),
                        onSelected: (_) => setState(() => _selectedSubject = subject),
                      );
                    },
                  ),
                ),
              ],
            ),
          ),
          if (_loading) const LinearProgressIndicator(),
          Expanded(
            child: ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: filtered.length,
              separatorBuilder: (_, __) => const SizedBox(height: 12),
              itemBuilder: (context, index) {
                final tutor = filtered[index];
                return InkWell(
                  borderRadius: BorderRadius.circular(20),
                  onTap: () {
                    Navigator.push(
                      context,
                      MaterialPageRoute(
                        builder: (_) => TutorProfilePage(tutor: tutor),
                      ),
                    );
                  },
                  child: Container(
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(20),
                    ),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        CircleAvatar(
                          radius: 28,
                          backgroundColor: AppColors.skyBlue.withOpacity(0.12),
                          child: Text(
                            (tutor['name'] as String).substring(0, 1),
                            style: const TextStyle(
                              color: AppColors.skyBlue,
                              fontWeight: FontWeight.w900,
                              fontSize: 20,
                            ),
                          ),
                        ),
                        const SizedBox(width: 14),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  Expanded(
                                    child: Text(
                                      tutor['name'] as String,
                                      style: const TextStyle(
                                        color: AppColors.darkBlue,
                                        fontWeight: FontWeight.w800,
                                        fontSize: 16,
                                      ),
                                    ),
                                  ),
                                  if (tutor['verified'] == true)
                                    const Icon(Icons.verified,
                                        color: AppColors.skyBlue, size: 18),
                                ],
                              ),
                              const SizedBox(height: 4),
                              Text(
                                '${tutor['subject']} • ${tutor['curriculum']}',
                                style: TextStyle(
                                  color: AppColors.darkBlue.withOpacity(0.65),
                                  fontSize: 13,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                              const SizedBox(height: 8),
                              Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  Row(
                                    children: [
                                      const Icon(Icons.star,
                                          color: Colors.amber, size: 16),
                                      const SizedBox(width: 4),
                                      Text(
                                        '${tutor['rating']} (${tutor['reviews']})',
                                        style: const TextStyle(
                                          fontWeight: FontWeight.bold,
                                          fontSize: 12,
                                        ),
                                      ),
                                    ],
                                  ),
                                  Container(
                                    padding: const EdgeInsets.symmetric(
                                        horizontal: 10, vertical: 4),
                                    decoration: BoxDecoration(
                                      color: AppColors.skyBlue.withOpacity(0.1),
                                      borderRadius: BorderRadius.circular(10),
                                    ),
                                    child: Text(
                                      tutor['rate'] as String,
                                      style: const TextStyle(
                                        color: AppColors.skyBlue,
                                        fontWeight: FontWeight.w800,
                                        fontSize: 12,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ],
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
      ),
    );
  }
}
