import 'package:flutter/material.dart';
import '../../../../core/entitlements/entitlement_service.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/desktop_icons.dart';
import '../../../../core/widgets/framer_motion.dart';
import '../../../../core/widgets/sos_alert_dialog.dart';
import '../../../../core/widgets/user_avatar.dart';

import '../../../notifications/presentation/pages/notifications_page.dart';
import '../../../community/presentation/pages/community_page.dart';
import '../../../profile/presentation/pages/profile_page.dart';

import '../../../parent/presentation/pages/parent_messaging_page.dart';

import '../../../tutors/presentation/pages/tutor_sessions_page.dart';
import '../../../tutors/presentation/pages/tutor_availability_page.dart';
import '../../../tutors/presentation/pages/tutor_earnings_page.dart';

import '../widgets/admin_home_view.dart';
import '../widgets/agent_home_view.dart';
import '../widgets/driver_home_view.dart';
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

class _NavEntry {
  final int tabIndex;
  final BottomNavigationBarItem item;
  const _NavEntry(this.tabIndex, this.item);
}

class _DashboardPageState extends State<DashboardPage> {
  int _selectedIndex = 0;
  final TextEditingController _searchController = TextEditingController();
  String _searchQuery = '';
  bool _verifyingAccess = false;

  bool get _isBusCrew =>
      widget.role == 'Driver' || widget.role == 'Assistant Driver';

  bool get _usesModularSuiteBottomNav =>
      widget.role == 'Student' ||
      widget.role == 'Parent' ||
      widget.role == 'Teacher' ||
      widget.role == 'School Admin' ||
      widget.role == 'Agent' ||
      _isBusCrew;

  @override
  void initState() {
    super.initState();
    SessionContext.instance.addListener(_onSessionChanged);
    final session = SessionContext.instance;
    if (session.isAuthenticated && !session.entitlementsHydrated) {
      _verifyingAccess = true;
      EntitlementService.instance.resolveSubscribedModules().whenComplete(() {
        if (mounted) {
          setState(() => _verifyingAccess = false);
        }
      });
    }
  }

  void _onSessionChanged() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    SessionContext.instance.removeListener(_onSessionChanged);
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (_verifyingAccess) {
      return const Scaffold(
        backgroundColor: AppColors.surfaceLight,
        body: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              CircularProgressIndicator(),
              SizedBox(height: 14),
              Text(
                'Verifying your subscribed suites...',
                style: TextStyle(
                  color: AppColors.textSecondary,
                  fontWeight: FontWeight.w600,
                  fontSize: 13.5,
                ),
              ),
            ],
          ),
        ),
      );
    }

    final navEntries = _getNavEntries();
    final activeNavPos =
        navEntries.indexWhere((e) => e.tabIndex == _selectedIndex);
    final effectivePos = activeNavPos >= 0 ? activeNavPos : 0;

    return Scaffold(
      backgroundColor: AppColors.surfaceLight,
      body: _usesModularSuiteBottomNav
          ? _buildDashboardTab()
          : IndexedStack(
              index: effectivePos,
              children: [
                _buildDashboardTab(),
                _getTab2(),
                _getTab3(),
                _getTab4(),
                _getTab5(),
              ],
            ),
      bottomNavigationBar: navEntries.length < 2
          ? null
          : Container(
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
                currentIndex: effectivePos,
                onTap: (pos) =>
                    setState(() => _selectedIndex = navEntries[pos].tabIndex),
                type: BottomNavigationBarType.fixed,
                backgroundColor: Colors.white,
                selectedItemColor: AppColors.skyBlue,
                unselectedItemColor: AppColors.darkBlue.withOpacity(0.45),
                showSelectedLabels: true,
                showUnselectedLabels: true,
                selectedFontSize: 11,
                unselectedFontSize: 10,
                selectedLabelStyle:
                    const TextStyle(fontWeight: FontWeight.w700),
                unselectedLabelStyle:
                    const TextStyle(fontWeight: FontWeight.w600),
                items: navEntries.map((e) => e.item).toList(),
              ),
            ),
    );
  }

  Widget _getTab2() {
    if (widget.role == 'Tutor') return const TutorSessionsPage(isTab: true);
    return const SizedBox.shrink();
  }

  Widget _getTab3() {
    if (widget.role == 'Tutor') return const TutorAvailabilityPage(isTab: true);
    return const SizedBox.shrink();
  }

  Widget _getTab4() {
    if (widget.role == 'Tutor') return const TutorEarningsPage(isTab: true);
    return const SizedBox.shrink();
  }

  Widget _getTab5() {
    if (widget.role == 'Tutor') return const ParentMessagingPage(isTab: true);
    return const CommunityPage();
  }

  List<_NavEntry> _getNavEntries() {
    if (_isBusCrew) {
      return const [
        _NavEntry(
          0,
          BottomNavigationBarItem(
            icon: Icon(Icons.navigation_outlined, size: 22),
            activeIcon: Icon(Icons.navigation_rounded, size: 22),
            label: 'Trip',
          ),
        ),
        _NavEntry(
          1,
          BottomNavigationBarItem(
            icon: Icon(Icons.fact_check_outlined, size: 22),
            activeIcon: Icon(Icons.fact_check_rounded, size: 22),
            label: 'Riders',
          ),
        ),
        _NavEntry(
          2,
          BottomNavigationBarItem(
            icon: Icon(Icons.history_outlined, size: 22),
            activeIcon: Icon(Icons.history_rounded, size: 22),
            label: 'Activity',
          ),
        ),
      ];
    }
    if (widget.role == 'Agent') {
      return const [
        _NavEntry(
          0,
          BottomNavigationBarItem(
            icon: DesktopIcon(DesktopIconName.squares2x2, size: 22),
            activeIcon: DesktopIcon(DesktopIconName.squares2x2Solid, size: 22),
            label: 'Home',
          ),
        ),
        _NavEntry(
          1,
          BottomNavigationBarItem(
            icon: DesktopIcon(DesktopIconName.academicCap, size: 22),
            label: 'Schools',
          ),
        ),
        _NavEntry(
          2,
          BottomNavigationBarItem(
            icon: DesktopIcon(DesktopIconName.chartPie, size: 22),
            label: 'Ledger',
          ),
        ),
        _NavEntry(
          3,
          BottomNavigationBarItem(
            icon: DesktopIcon(DesktopIconName.userGroup, size: 22),
            label: 'Referral',
          ),
        ),
        _NavEntry(
          4,
          BottomNavigationBarItem(
            icon: DesktopIcon(DesktopIconName.puzzlePiece, size: 22),
            label: 'Onboard',
          ),
        ),
      ];
    }
    if (widget.role == 'Tutor') {
      return const [
        _NavEntry(
          0,
          BottomNavigationBarItem(
            icon: DesktopIcon(DesktopIconName.squares2x2, size: 22),
            activeIcon: DesktopIcon(DesktopIconName.squares2x2Solid, size: 22),
            label: 'Home',
          ),
        ),
        _NavEntry(
          1,
          BottomNavigationBarItem(
            icon: Icon(Icons.video_call_outlined),
            activeIcon: Icon(Icons.video_call_rounded),
            label: 'Sessions',
          ),
        ),
        _NavEntry(
          2,
          BottomNavigationBarItem(
            icon: Icon(Icons.calendar_month_outlined),
            activeIcon: Icon(Icons.calendar_month_rounded),
            label: 'Calendar',
          ),
        ),
        _NavEntry(
          3,
          BottomNavigationBarItem(
            icon: Icon(Icons.account_balance_wallet_outlined),
            activeIcon: Icon(Icons.account_balance_wallet_rounded),
            label: 'Earnings',
          ),
        ),
        _NavEntry(
          4,
          BottomNavigationBarItem(
            icon: Icon(Icons.message_outlined),
            activeIcon: Icon(Icons.message_rounded),
            label: 'Messages',
          ),
        ),
      ];
    }

    final session = SessionContext.instance;
    final entries = <_NavEntry>[
      const _NavEntry(
        0,
        BottomNavigationBarItem(
          icon: DesktopIcon(DesktopIconName.squares2x2, size: 22),
          activeIcon: DesktopIcon(DesktopIconName.squares2x2Solid, size: 22),
          label: 'Home',
        ),
      ),
    ];

    if (widget.role == 'Student' && session.hasModule('EXAMSPRO')) {
      entries.add(const _NavEntry(
        5,
        BottomNavigationBarItem(
          icon: Icon(Icons.quiz_outlined, size: 22),
          activeIcon: Icon(Icons.quiz_rounded, size: 22),
          label: 'Exams',
        ),
      ));
    }
    if (session.hasModule('CLASSROOMPRO')) {
      entries.add(const _NavEntry(
        1,
        BottomNavigationBarItem(
          icon: DesktopIcon(DesktopIconName.academicCap, size: 22),
          label: 'Classroom',
        ),
      ));
    }
    if (session.hasModule('TUTORSPRO')) {
      entries.add(const _NavEntry(
        2,
        BottomNavigationBarItem(
          icon: DesktopIcon(DesktopIconName.userGroup, size: 22),
          label: 'Tutors',
        ),
      ));
    }
    if (session.hasModule('PUZZLEPRO') || session.hasModule('CAMPUSPRO')) {
      entries.add(const _NavEntry(
        3,
        BottomNavigationBarItem(
          icon: DesktopIcon(DesktopIconName.puzzlePiece, size: 22),
          label: 'Puzzle',
        ),
      ));
    }
    if (session.hasModule('RESULTSPRO')) {
      entries.add(const _NavEntry(
        4,
        BottomNavigationBarItem(
          icon: DesktopIcon(DesktopIconName.chartPie, size: 22),
          label: 'Results',
        ),
      ));
    }
    return entries;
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
            onTap: () => showSosAlertDialog(context),
            borderRadius: BorderRadius.circular(24),
            child: Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: const Color(0xFFFEF2F2),
                shape: BoxShape.circle,
                border: Border.all(color: const Color(0xFFFECACA)),
              ),
              child: const Icon(
                Icons.sos_rounded,
                color: Colors.redAccent,
                size: 20,
              ),
            ),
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
            child: ListenableBuilder(
              listenable: SessionContext.instance,
              builder: (context, _) {
                return UserAvatar(
                  avatarUrl: SessionContext.instance.avatarUrl,
                  seed: SessionContext.instance.userId.isNotEmpty
                      ? SessionContext.instance.userId
                      : (SessionContext.instance.fullName.isNotEmpty
                          ? SessionContext.instance.fullName
                          : widget.role),
                  radius: 20,
                );
              },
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
        return AdminHomeView(
          onSelectTab: selectTab,
          searchQuery: _searchQuery,
          activeTabIndex: _selectedIndex,
        );
      case 'Agent':
        return AgentHomeView(
          onSelectTab: selectTab,
          searchQuery: _searchQuery,
          activeTabIndex: _selectedIndex,
        );
      case 'Driver':
      case 'Assistant Driver':
        return DriverHomeView(
          onSelectTab: selectTab,
          searchQuery: _searchQuery,
          activeTabIndex: _selectedIndex,
          roleLabel: widget.role,
        );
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
