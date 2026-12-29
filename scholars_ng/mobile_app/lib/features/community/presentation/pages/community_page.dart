import 'package:flutter/material.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';

class CommunityPage extends StatefulWidget {
  final String role;
  const CommunityPage({super.key, this.role = 'Student'});

  @override
  State<CommunityPage> createState() => _CommunityPageState();
}

class _CommunityPageState extends State<CommunityPage> {
  int _selectedFilter = 0;
  bool _loading = false;
  final List<String> _filters = const [
    'All',
    'News',
    'Events',
    'Achievements',
    'Gallery',
  ];

  List<Map<String, dynamic>> _posts = [
    {
      'category': 'News',
      'author': 'School Administration',
      'time': '2 hours ago',
      'title': 'Mid-Term Break & PTA Schedule',
      'body':
          'Mid-term break begins next Thursday. Parents are invited to the virtual PTA briefing on Friday at 10:00 AM.',
      'image': 'assets/images/photo01.jpeg',
    },
    {
      'category': 'Achievements',
      'author': 'STEM Club',
      'time': 'Yesterday',
      'title': 'National Robotics Qualifier Winners',
      'body':
          'Congratulations to our SS2 robotics team for placing 1st in the Lagos Regional STEM Challenge!',
      'image': 'assets/images/photo08.jpeg',
    },
    {
      'category': 'Events',
      'author': 'Sports Department',
      'time': '2 days ago',
      'title': 'Annual Inter-House Sports Day',
      'body':
          'Track and field heats begin this Saturday at 8:30 AM. House colours are mandatory.',
      'image': 'assets/images/photo05.jpeg',
    },
    {
      'category': 'Gallery',
      'author': 'Creative Arts',
      'time': '4 days ago',
      'title': 'Cultural Heritage Exhibition Highlights',
      'body':
          'Photos from last week\'s cultural showcase are now live on the campus wall.',
      'image': 'assets/images/photo07.jpeg',
    },
  ];

  @override
  void initState() {
    super.initState();
    if (SessionContext.instance.isAuthenticated) {
      _loadNotices();
    }
  }

  Future<void> _loadNotices() async {
    setState(() => _loading = true);
    try {
      final resp = await SuiteServices.instance.campus.getNotices();
      final raw = resp['notices'] ?? resp['data'];
      if (raw is List && raw.isNotEmpty && mounted) {
        setState(() {
          _posts = raw.map((e) {
            final m = Map<String, dynamic>.from(e as Map);
            return {
              'category': (m['category'] ?? 'News').toString(),
              'author':
                  (m['author'] ?? m['posted_by'] ?? 'School Administration')
                      .toString(),
              'time': (m['created_at'] ?? m['date'] ?? 'Recent').toString(),
              'title': (m['title'] ?? 'Campus Notice').toString(),
              'body': (m['content'] ?? m['body'] ?? m['message'] ?? '').toString(),
              'image': 'assets/images/photo01.jpeg',
            };
          }).toList();
        });
      }
    } catch (_) {}
    if (mounted) setState(() => _loading = false);
  }

  @override
  Widget build(BuildContext context) {
    final activeFilter = _filters[_selectedFilter];
    final visiblePosts = activeFilter == 'All'
        ? _posts
        : _posts
            .where((p) =>
                p['category'].toString().toLowerCase() ==
                activeFilter.toLowerCase())
            .toList();

    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      body: SafeArea(
        child: CustomScrollView(
          physics: const BouncingScrollPhysics(),
          slivers: [
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(24, 20, 24, 16),
                child: Row(
                  children: [
                    if (Navigator.canPop(context)) ...[
                      IconButton(
                        icon: const Icon(Icons.arrow_back_ios_new_rounded,
                            color: AppColors.darkBlue, size: 20),
                        onPressed: () => Navigator.pop(context),
                      ),
                      const SizedBox(width: 4),
                    ],
                    const Expanded(
                      child: Text(
                        'Community',
                        style: TextStyle(
                          fontSize: 28,
                          fontWeight: FontWeight.w900,
                          color: AppColors.darkBlue,
                        ),
                      ),
                    ),
                    IconButton(
                      icon: const Icon(Icons.refresh, color: AppColors.darkBlue),
                      onPressed: _loading ? null : _loadNotices,
                    ),
                  ],
                ),
              ),
            ),
            if (_loading)
              const SliverToBoxAdapter(child: LinearProgressIndicator()),
            SliverToBoxAdapter(
              child: SizedBox(
                height: 40,
                child: ListView.builder(
                  scrollDirection: Axis.horizontal,
                  physics: const BouncingScrollPhysics(),
                  padding: const EdgeInsets.symmetric(horizontal: 20),
                  itemCount: _filters.length,
                  itemBuilder: (context, index) {
                    final isSelected = _selectedFilter == index;
                    return Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 4),
                      child: ChoiceChip(
                        label: Text(
                          _filters[index],
                          style: TextStyle(
                            color: isSelected
                                ? Colors.white
                                : AppColors.darkBlue.withOpacity(0.6),
                            fontWeight:
                                isSelected ? FontWeight.bold : FontWeight.normal,
                          ),
                        ),
                        selected: isSelected,
                        onSelected: (_) =>
                            setState(() => _selectedFilter = index),
                        backgroundColor: Colors.white,
                        selectedColor: AppColors.skyBlue,
                        elevation: isSelected ? 4 : 0,
                        shadowColor: AppColors.skyBlue.withOpacity(0.4),
                        side: BorderSide(
                          color: isSelected
                              ? Colors.transparent
                              : AppColors.darkBlue.withOpacity(0.1),
                        ),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(20),
                        ),
                      ),
                    );
                  },
                ),
              ),
            ),
            const SliverToBoxAdapter(child: SizedBox(height: 16)),
            SliverPadding(
              padding: const EdgeInsets.symmetric(horizontal: 24),
              sliver: SliverList(
                delegate: SliverChildBuilderDelegate(
                  (context, index) {
                    final post = visiblePosts[index];
                    return Container(
                      margin: const EdgeInsets.only(bottom: 16),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(24),
                        boxShadow: [
                          BoxShadow(
                            color: Colors.black.withOpacity(0.03),
                            blurRadius: 14,
                            offset: const Offset(0, 6),
                          ),
                        ],
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          ClipRRect(
                            borderRadius: const BorderRadius.vertical(
                                top: Radius.circular(24)),
                            child: Image.asset(
                              post['image'] as String,
                              height: 150,
                              width: double.infinity,
                              fit: BoxFit.cover,
                            ),
                          ),
                          Padding(
                            padding: const EdgeInsets.all(18),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  mainAxisAlignment:
                                      MainAxisAlignment.spaceBetween,
                                  children: [
                                    Container(
                                      padding: const EdgeInsets.symmetric(
                                          horizontal: 10, vertical: 4),
                                      decoration: BoxDecoration(
                                        color:
                                            AppColors.skyBlue.withOpacity(0.1),
                                        borderRadius: BorderRadius.circular(10),
                                      ),
                                      child: Text(
                                        post['category'] as String,
                                        style: const TextStyle(
                                          color: AppColors.skyBlue,
                                          fontSize: 11,
                                          fontWeight: FontWeight.w800,
                                        ),
                                      ),
                                    ),
                                    Text(
                                      post['time'] as String,
                                      style: TextStyle(
                                        fontSize: 11,
                                        color:
                                            AppColors.darkBlue.withOpacity(0.5),
                                      ),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 10),
                                Text(
                                  post['title'] as String,
                                  style: const TextStyle(
                                    fontSize: 16,
                                    fontWeight: FontWeight.w900,
                                    color: AppColors.darkBlue,
                                  ),
                                ),
                                const SizedBox(height: 6),
                                Text(
                                  post['body'] as String,
                                  style: TextStyle(
                                    fontSize: 13,
                                    height: 1.45,
                                    color: AppColors.darkBlue.withOpacity(0.7),
                                  ),
                                ),
                                const SizedBox(height: 8),
                                Text(
                                  'Posted by ${post['author']}',
                                  style: TextStyle(
                                    fontSize: 11,
                                    fontWeight: FontWeight.w700,
                                    color: AppColors.darkBlue.withOpacity(0.45),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    );
                  },
                  childCount: visiblePosts.length,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
