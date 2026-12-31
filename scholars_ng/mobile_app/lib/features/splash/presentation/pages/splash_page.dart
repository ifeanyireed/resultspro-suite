import 'dart:async';
import 'package:flutter/material.dart';
import 'package:school_hub_flutter/core/entitlements/entitlement_service.dart';
import 'package:school_hub_flutter/core/notifications/push_notification_service.dart';
import 'package:school_hub_flutter/core/session/session_context.dart';
import 'package:school_hub_flutter/core/widgets/framer_motion.dart';
import 'package:school_hub_flutter/features/home/presentation/pages/dashboard_page.dart';
import 'package:school_hub_flutter/features/auth/presentation/pages/login_page.dart';

class SplashPage extends StatefulWidget {
  const SplashPage({super.key});

  @override
  State<SplashPage> createState() => _SplashPageState();
}

class _SplashPageState extends State<SplashPage> with SingleTickerProviderStateMixin {
  late final PageController _pageController;
  Timer? _timer;
  
  // Use a very large number for infinite-like scrolling
  static const int _virtualItemCount = 10000;
  late int _currentPage;
  int _activeTipIndex = 0;

  static const List<Map<String, String>> _tips = [
    {
      'title': 'Live School Bus Tracking',
      'subtitle': 'Follow your child’s bus route, stops, and arrival ETAs in real time.',
    },
    {
      'title': 'Instant Results & Scratch Cards',
      'subtitle': 'Check term scores, broadsheets, and verify 12-digit PINs in seconds.',
    },
    {
      'title': 'Offline NERDC Study Packs',
      'subtitle': 'Download lessons and study anywhere — even with zero internet.',
    },
    {
      'title': 'Smart SRS Flashcards & Quizzes',
      'subtitle': 'Master tough topics faster with spaced repetition and instant feedback.',
    },
    {
      'title': 'Book Verified TutorsPRO Mentors',
      'subtitle': 'Get 1-on-1 help for weak subjects with flexible hourly blocks.',
    },
    {
      'title': 'Seamless School Fee Payments',
      'subtitle': 'View pending invoices and pay tuition securely online.',
    },
    {
      'title': 'Direct Parent–Teacher Messaging',
      'subtitle': 'Chat directly with teachers and school admins in one organized inbox.',
    },
    {
      'title': 'Campus Community Feeds',
      'subtitle': 'Stay updated on school news, events, achievements, and galleries.',
    },
    {
      'title': 'WAEC, JAMB & NECO CBT Prep',
      'subtitle': 'Practice timed mock exams, earn coins, and track your readiness.',
    },
    {
      'title': 'One-Tap Attendance Rollcall',
      'subtitle': 'Teachers mark class attendance and sync records straight to CampusPRO.',
    },
    {
      'title': 'AI Marksheet OCR & Audit',
      'subtitle': 'Snap paper marksheets, review extracted scores, and sync with confidence.',
    },
    {
      'title': 'Student Campus Services',
      'subtitle': 'Request hostel exeats, clinic visits, library books, and facility repairs.',
    },
    {
      'title': 'Smart Reminders & Emergency SOS',
      'subtitle': 'Never miss a fee due date or event, with one-tap campus SOS alerts.',
    },
  ];

  final List<String> _photos = [
    'assets/images/photo01.jpeg',
    'assets/images/photo02.jpeg',
    'assets/images/photo03.jpeg',
    'assets/images/photo04.jpeg',
    'assets/images/photo05.jpeg',
    'assets/images/photo06.jpeg',
    'assets/images/photo07.jpeg',
    'assets/images/photo08.jpeg',
    'assets/images/photo09.jpeg',
    'assets/images/photo10.jpeg',
    'assets/images/photo11.jpeg',
    'assets/images/photo12.jpeg',
    'assets/images/photo13.jpeg',
  ];

  @override
  void initState() {
    super.initState();
    
    // Start in the middle of our large range to allow scrolling both ways
    _currentPage = _virtualItemCount ~/ 2;
    // Align to the first photo
    _currentPage = _currentPage - (_currentPage % _photos.length);
    
    _pageController = PageController(
      viewportFraction: 0.8,
      initialPage: _currentPage,
    );
    
    // Auto-scroll timer (skipped in widget tests to avoid pending timer / settle hangs)
    final isTestBinding =
        WidgetsBinding.instance.runtimeType.toString().contains('Test');
    if (!isTestBinding) {
      _timer = Timer.periodic(const Duration(seconds: 3), (Timer timer) {
        if (!mounted) return;
        _currentPage++;

        if (_pageController.hasClients) {
          _pageController.animateToPage(
            _currentPage,
            duration: const Duration(milliseconds: 1000),
            curve: Curves.easeInOutQuart,
          );
        }
      });
    }

    _bootstrapSession();
  }

  Future<void> _bootstrapSession() async {
    final restored = await SessionContext.instance.restoreFromStorage();
    if (!restored || !mounted) return;
    await EntitlementService.instance.resolveSubscribedModules();
    unawaited(PushNotificationService.instance.syncDeviceToken());
    if (!mounted) return;
    Navigator.pushReplacement(
      context,
      MaterialPageRoute(
        builder: (_) =>
            DashboardPage(role: SessionContext.instance.role.label),
      ),
    );
  }

  @override
  void dispose() {
    _timer?.cancel();
    _pageController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Stack(
        children: [
          // Brand Gradient Background matching Auth Chrome
          Positioned.fill(
            child: Container(
              decoration: const BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: [
                    Color(0xFF0A154A),
                    Color(0xFF0D1060),
                    Color(0xFF146EF5),
                  ],
                ),
              ),
            ),
          ),

          // Ambient floating orbs
          const Positioned.fill(child: FloatingAmbientOrbs()),

          // Content
          SafeArea(
            child: CustomScrollView(
              physics: const BouncingScrollPhysics(),
              slivers: [
                SliverFillRemaining(
                  hasScrollBody: false,
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 28),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        const Spacer(),
                        // Logo - Standalone and Larger
                        MotionRise(
                          yOffset: 16,
                          duration: const Duration(milliseconds: 480),
                          child: SizedBox(
                            width: 150,
                            height: 150,
                            child: Image.asset(
                              'assets/images/logo.png',
                              fit: BoxFit.contain,
                            ),
                          ),
                        ),

                        const SizedBox(height: 20),

                        // Sliding App Tips synchronized with carousel
                        MotionRise(
                          delay: const Duration(milliseconds: 90),
                          yOffset: 18,
                          child: Padding(
                            padding: const EdgeInsets.symmetric(horizontal: 28),
                            child: SizedBox(
                              height: 80,
                              child: AnimatedSwitcher(
                                duration: const Duration(milliseconds: 550),
                                transitionBuilder: (child, animation) {
                                  final slideAnimation = Tween<Offset>(
                                    begin: const Offset(0.35, 0),
                                    end: Offset.zero,
                                  ).animate(CurvedAnimation(
                                    parent: animation,
                                    curve: Curves.easeOutCubic,
                                  ));
                                  return FadeTransition(
                                    opacity: animation,
                                    child: SlideTransition(
                                      position: slideAnimation,
                                      child: child,
                                    ),
                                  );
                                },
                                child: Column(
                                  key: ValueKey<int>(_activeTipIndex),
                                  mainAxisAlignment: MainAxisAlignment.center,
                                  children: [
                                    Text(
                                      _tips[_activeTipIndex]['title']!,
                                      textAlign: TextAlign.center,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(
                                        fontSize: 20,
                                        fontWeight: FontWeight.w800,
                                        color: Colors.white,
                                        letterSpacing: -0.3,
                                      ),
                                    ),
                                    const SizedBox(height: 6),
                                    Text(
                                      _tips[_activeTipIndex]['subtitle']!,
                                      textAlign: TextAlign.center,
                                      maxLines: 2,
                                      overflow: TextOverflow.ellipsis,
                                      style: TextStyle(
                                        fontSize: 13.5,
                                        fontWeight: FontWeight.w500,
                                        color: Colors.white.withValues(alpha: 0.85),
                                        height: 1.4,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ),
                        ),

                        const SizedBox(height: 16),

                        // Auto-Scrolling Photo Gallery (Infinite Loop)
                        MotionRise(
                          delay: const Duration(milliseconds: 160),
                          yOffset: 22,
                          child: Column(
                            children: [
                              SizedBox(
                                height: 220,
                                child: PageView.builder(
                                  controller: _pageController,
                                  itemCount: _virtualItemCount,
                                  onPageChanged: (index) {
                                    setState(() {
                                      _currentPage = index;
                                      _activeTipIndex = index % _tips.length;
                                    });
                                  },
                                  itemBuilder: (context, index) {
                                    final photoIndex = index % _photos.length;
                                    return AnimatedBuilder(
                                      animation: _pageController,
                                      builder: (context, child) {
                                        double value = 1.0;
                                        if (_pageController.position.haveDimensions) {
                                          value = _pageController.page! - index;
                                          value = (1 - (value.abs() * 0.25))
                                              .clamp(0.0, 1.0);
                                        }
                                        return Center(
                                          child: SizedBox(
                                            height:
                                                Curves.easeOut.transform(value) * 220,
                                            width:
                                                Curves.easeOut.transform(value) * 400,
                                            child: child,
                                          ),
                                        );
                                      },
                                      child: Padding(
                                        padding:
                                            const EdgeInsets.symmetric(horizontal: 12),
                                        child: Container(
                                          decoration: BoxDecoration(
                                            borderRadius: BorderRadius.circular(28),
                                            border: Border.all(
                                              color: Colors.white.withValues(alpha: 0.22),
                                              width: 1.5,
                                            ),
                                            boxShadow: [
                                              BoxShadow(
                                                color:
                                                    Colors.black.withValues(alpha: 0.25),
                                                blurRadius: 24,
                                                offset: const Offset(0, 12),
                                              ),
                                            ],
                                          ),
                                          child: ClipRRect(
                                            borderRadius: BorderRadius.circular(26.5),
                                            child: Image.asset(
                                              _photos[photoIndex],
                                              fit: BoxFit.cover,
                                            ),
                                          ),
                                        ),
                                      ),
                                    );
                                  },
                                ),
                              ),
                              const SizedBox(height: 16),
                              Row(
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: List.generate(_tips.length, (idx) {
                                  final isActive = idx == _activeTipIndex;
                                  return AnimatedContainer(
                                    duration: const Duration(milliseconds: 280),
                                    curve: Curves.easeOutCubic,
                                    margin: const EdgeInsets.symmetric(horizontal: 3),
                                    width: isActive ? 18 : 5,
                                    height: 5,
                                    decoration: BoxDecoration(
                                      borderRadius: BorderRadius.circular(999),
                                      color: isActive
                                          ? Colors.white
                                          : Colors.white.withValues(alpha: 0.35),
                                    ),
                                  );
                                }),
                              ),
                            ],
                          ),
                        ),

                        const SizedBox(height: 36),

                        // Tagline
                        MotionRise(
                          delay: const Duration(milliseconds: 220),
                          yOffset: 14,
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 14,
                              vertical: 6,
                            ),
                            decoration: BoxDecoration(
                              color: Colors.white.withValues(alpha: 0.10),
                              borderRadius: BorderRadius.circular(999),
                              border: Border.all(
                                color: Colors.white.withValues(alpha: 0.18),
                              ),
                            ),
                            child: Text(
                              'MOULDING FUTURE LEADERS',
                              style: TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w800,
                                color: Colors.white.withValues(alpha: 0.90),
                                letterSpacing: 2.2,
                              ),
                            ),
                          ),
                        ),

                        const SizedBox(height: 24),

                        // Get Started Button
                        MotionRise(
                          delay: const Duration(milliseconds: 280),
                          yOffset: 20,
                          child: Padding(
                            padding: const EdgeInsets.symmetric(horizontal: 28),
                            child: SizedBox(
                              width: double.infinity,
                              height: 56,
                              child: ElevatedButton(
                                onPressed: () {
                                  Navigator.push(
                                    context,
                                    MaterialPageRoute(
                                      builder: (context) => const LoginPage(),
                                    ),
                                  );
                                },
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: Colors.white,
                                  foregroundColor: const Color(0xFF0A154A),
                                  elevation: 0,
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(999),
                                  ),
                                ),
                                child: const Row(
                                  mainAxisAlignment: MainAxisAlignment.center,
                                  children: [
                                    Text(
                                      'Get Started',
                                      style: TextStyle(
                                        fontSize: 15.5,
                                        fontWeight: FontWeight.w800,
                                        letterSpacing: 0.3,
                                      ),
                                    ),
                                    SizedBox(width: 8),
                                    Icon(Icons.arrow_forward_rounded, size: 19),
                                  ],
                                ),
                              ),
                            ),
                          ),
                        ),

                        const Spacer(),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
