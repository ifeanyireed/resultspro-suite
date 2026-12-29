import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/desktop_icons.dart';
import '../../../../core/widgets/framer_motion.dart';

import '../../../notifications/presentation/pages/notifications_page.dart';
import '../../../community/presentation/pages/community_page.dart';
import '../../../profile/presentation/pages/profile_page.dart';

import '../../../parent/presentation/pages/parent_messaging_page.dart';

import '../../../tutors/presentation/pages/tutor_sessions_page.dart';
import '../../../tutors/presentation/pages/tutor_availability_page.dart';
import '../../../tutors/presentation/pages/tutor_earnings_page.dart';

import '../../../admin/presentation/pages/student_management_page.dart';
import '../../../admin/presentation/pages/staff_management_page.dart';
import '../../../admin/presentation/pages/communication_center_page.dart';
import '../../../admin/presentation/pages/reports_analytics_page.dart';

import '../widgets/admin_home_view.dart';
import '../widgets/parent_home_view.dart';
import '../widgets/student_home_view.dart';
import '../widgets/teacher_home_view.dart';
import '../widgets/tutor_home_view.dart';

class DashboardPage extends StatefulWidget {
  final String role;
  const DashboardPage({super.key, this.role = 'Student'});

  @override
  State<DashboardPage> createState() => _DashboardPageState();
}

class _DashboardPageState extends State<DashboardPage> {
  int _selectedIndex = 0;
  final TextEditingController _searchController = TextEditingController();
  String _searchQuery = '';

  bool get _usesModularSuiteBottomNav =>
      widget.role == 'Student' || widget.role == 'Parent' || widget.role == 'Teacher';

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.surfaceLight,
      body: _usesModularSuiteBottomNav
          ? _buildDashboardTab()
          : IndexedStack(
              index: _selectedIndex,
              children: [
                _buildDashboardTab(),
                _getTab2(),
                _getTab3(),
                _getTab4(),
                _getTab5(),
              ],
            ),
      bottomNavigationBar: Container(
        decoration: BoxDecoration(
          boxShadow: [
            BoxShadow(
              color: Colors.black.withOpacity(0.05),
              blurRadius: 20,
              offset: const Offset(0, -5),
            ),
          ],
        ),
        child: BottomNavigationBar(
          currentIndex: _selectedIndex,
          onTap: (index) => setState(() => _selectedIndex = index),
          type: BottomNavigationBarType.fixed,
          backgroundColor: Colors.white,
          selectedItemColor: AppColors.skyBlue,
          unselectedItemColor: AppColors.darkBlue.withOpacity(0.45),
          showSelectedLabels: true,
          showUnselectedLabels: true,
          selectedFontSize: 11,
          unselectedFontSize: 10,
          selectedLabelStyle: const TextStyle(fontWeight: FontWeight.w700),
          unselectedLabelStyle: const TextStyle(fontWeight: FontWeight.w600),
          items: _getBottomNavItems(),
        ),
      ),
    );
  }

  Widget _getTab2() {
    if (widget.role == 'Tutor') return const TutorSessionsPage(isTab: true);
    if (widget.role == 'School Admin') return const StudentManagementPage();
    return const SizedBox.shrink();
  }

  Widget _getTab3() {
    if (widget.role == 'Tutor') return const TutorAvailabilityPage(isTab: true);
    if (widget.role == 'School Admin') return const StaffManagementPage();
    return const SizedBox.shrink();
  }

  Widget _getTab4() {
    if (widget.role == 'Tutor') return const TutorEarningsPage(isTab: true);
    if (widget.role == 'School Admin') return const ReportsAnalyticsPage();
    return const SizedBox.shrink();
  }

  Widget _getTab5() {
    if (widget.role == 'Tutor') return const ParentMessagingPage(isTab: true);
    if (widget.role == 'School Admin') return const CommunicationCenterPage();
    return const CommunityPage();
  }

  List<BottomNavigationBarItem> _getBottomNavItems() {
    if (widget.role == 'Tutor') {
      return const [
        BottomNavigationBarItem(
          icon: DesktopIcon(DesktopIconName.squares2x2, size: 22),
          activeIcon: DesktopIcon(DesktopIconName.squares2x2Solid, size: 22),
          label: 'Home',
        ),
        BottomNavigationBarItem(icon: Icon(Icons.video_call_outlined), activeIcon: Icon(Icons.video_call_rounded), label: 'Sessions'),
        BottomNavigationBarItem(icon: Icon(Icons.calendar_month_outlined), activeIcon: Icon(Icons.calendar_month_rounded), label: 'Calendar'),
        BottomNavigationBarItem(icon: Icon(Icons.account_balance_wallet_outlined), activeIcon: Icon(Icons.account_balance_wallet_rounded), label: 'Earnings'),
        BottomNavigationBarItem(icon: Icon(Icons.message_outlined), activeIcon: Icon(Icons.message_rounded), label: 'Messages'),
      ];
    }
    if (widget.role == 'School Admin') {
      return const [
        BottomNavigationBarItem(
          icon: DesktopIcon(DesktopIconName.squares2x2, size: 22),
          activeIcon: DesktopIcon(DesktopIconName.squares2x2Solid, size: 22),
          label: 'Pulse',
        ),
        BottomNavigationBarItem(icon: Icon(Icons.people_outline), activeIcon: Icon(Icons.people_rounded), label: 'Students'),
        BottomNavigationBarItem(icon: Icon(Icons.badge_outlined), activeIcon: Icon(Icons.badge_rounded), label: 'Staff'),
        BottomNavigationBarItem(icon: Icon(Icons.analytics_outlined), activeIcon: Icon(Icons.analytics_rounded), label: 'Analytics'),
        BottomNavigationBarItem(icon: Icon(Icons.campaign_outlined), activeIcon: Icon(Icons.campaign_rounded), label: 'Comms'),
      ];
    }
    return const [
      BottomNavigationBarItem(
        icon: DesktopIcon(DesktopIconName.squares2x2, size: 22),
        activeIcon: DesktopIcon(DesktopIconName.squares2x2Solid, size: 22),
        label: 'Home',
      ),
      BottomNavigationBarItem(
        icon: DesktopIcon(DesktopIconName.academicCap, size: 22),
        label: 'Classroom',
      ),
      BottomNavigationBarItem(
        icon: DesktopIcon(DesktopIconName.userGroup, size: 22),
        label: 'Tutors',
      ),
      BottomNavigationBarItem(
        icon: DesktopIcon(DesktopIconName.puzzlePiece, size: 22),
        label: 'Puzzle',
      ),
      BottomNavigationBarItem(
        icon: DesktopIcon(DesktopIconName.chartPie, size: 22),
        label: 'Results',
      ),
    ];
  }

  Widget _buildDashboardTab() {
    return SafeArea(
      child: Column(
        children: [
          _buildTopHeader(),
          Expanded(
            child: MotionTabSwitcher(
              switchKey: '${widget.role}_$_selectedIndex',
              child: _buildRoleHomeView(),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildTopHeader() {
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 14, 20, 12),
      child: Row(
        children: [
          Expanded(
            child: Container(
              height: 46,
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(24),
                border: Border.all(color: AppColors.borderLight),
                boxShadow: [
                  BoxShadow(
                    color: Colors.black.withOpacity(0.025),
                    blurRadius: 12,
                    offset: const Offset(0, 4),
                  ),
                ],
              ),
              child: TextField(
                controller: _searchController,
                onChanged: (value) => setState(() => _searchQuery = value),
                decoration: InputDecoration(
                  hintText: 'Filter classes, notices, modules...',
                  hintStyle: TextStyle(
                    color: AppColors.darkBlue.withOpacity(0.35),
                    fontSize: 13,
                  ),
                  prefixIcon: Icon(
                    Icons.search,
                    color: AppColors.darkBlue.withOpacity(0.4),
                    size: 19,
                  ),
                  suffixIcon: _searchQuery.isNotEmpty
                      ? IconButton(
                          icon: const Icon(Icons.close_rounded, size: 18),
                          onPressed: () {
                            _searchController.clear();
                            setState(() => _searchQuery = '');
                          },
                        )
                      : null,
                  border: InputBorder.none,
                  contentPadding: const EdgeInsets.symmetric(vertical: 12),
                ),
              ),
            ),
          ),
          const SizedBox(width: 10),
          InkWell(
            onTap: () => Navigator.push(
              context,
              MaterialPageRoute(builder: (_) => CommunityPage(role: widget.role)),
            ),
            borderRadius: BorderRadius.circular(24),
            child: _buildHeaderIconButton(Icons.forum_outlined),
          ),
          const SizedBox(width: 8),
          InkWell(
            onTap: () => Navigator.push(
              context,
              MaterialPageRoute(builder: (_) => const NotificationsPage()),
            ),
            borderRadius: BorderRadius.circular(24),
            child: _buildHeaderIconButton(Icons.notifications_outlined),
          ),
          const SizedBox(width: 8),
          InkWell(
            onTap: () => Navigator.push(
              context,
              MaterialPageRoute(builder: (_) => ProfilePage(role: widget.role)),
            ),
            borderRadius: BorderRadius.circular(20),
            child: CircleAvatar(
              radius: 20,
              backgroundImage: AssetImage(
                widget.role == 'Parent'
                    ? 'assets/images/photo12.jpeg'
                    : widget.role == 'Teacher'
                        ? 'assets/images/photo09.jpeg'
                        : 'assets/images/photo11.jpeg',
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildRoleHomeView() {
    void selectTab(int index) => setState(() => _selectedIndex = index);

    switch (widget.role) {
      case 'Parent':
        return ParentHomeView(
          onSelectTab: selectTab,
          searchQuery: _searchQuery,
          activeTabIndex: _selectedIndex,
        );
      case 'Teacher':
        return TeacherHomeView(
          onSelectTab: selectTab,
          searchQuery: _searchQuery,
          activeTabIndex: _selectedIndex,
        );
      case 'School Admin':
        return AdminHomeView(onSelectTab: selectTab, searchQuery: _searchQuery);
      case 'Tutor':
        return TutorHomeView(onSelectTab: selectTab, searchQuery: _searchQuery);
      default:
        return StudentHomeView(
          onSelectTab: selectTab,
          searchQuery: _searchQuery,
          activeTabIndex: _selectedIndex,
        );
    }
  }

  Widget _buildHeaderIconButton(IconData icon) {
    return Container(
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: Colors.white,
        shape: BoxShape.circle,
        border: Border.all(color: AppColors.borderLight),
      ),
      child: Icon(icon, color: AppColors.darkBlue.withOpacity(0.65), size: 20),
    );
  }
}
