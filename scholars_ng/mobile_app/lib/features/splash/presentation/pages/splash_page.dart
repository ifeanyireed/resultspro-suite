import 'dart:async';
import 'package:flutter/material.dart';
import 'package:school_hub_flutter/core/entitlements/entitlement_service.dart';
import 'package:school_hub_flutter/core/session/session_context.dart';
import 'package:school_hub_flutter/core/theme/app_colors.dart';
import 'package:school_hub_flutter/core/widgets/scroll_reveal.dart';
import 'package:school_hub_flutter/features/home/presentation/pages/dashboard_page.dart';
import 'package:school_hub_flutter/features/auth/presentation/pages/login_page.dart';

class SplashPage extends StatefulWidget {
  const SplashPage({super.key});

  @override
  State<SplashPage> createState() => _SplashPageState();
}

class _SplashPageState extends State<SplashPage> with SingleTickerProviderStateMixin {
  late final PageController _pageController;
  late final Timer _timer;
  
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
      'subtitle': 'View pending invoices and pay tuition securely via Paystack.',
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
    
    // Auto-scroll timer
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

    _bootstrapSession();
  }

  Future<void> _bootstrapSession() async {
    final restored = await SessionContext.instance.restoreFromStorage();
    if (!restored || !mounted) return;
    unawaited(EntitlementService.instance.refreshTenantModules());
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
    _timer.cancel();
    _pageController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Stack(
        children: [
          // Background Image
          Positioned.fill(
            child: Image.asset(
              'assets/images/skies.jpeg',
              fit: BoxFit.cover,
            ),
          ),

          // Content
          SafeArea(
            child: CustomScrollView(
              physics: const BouncingScrollPhysics(),
              slivers: [
                SliverFillRemaining(
                  hasScrollBody: false,
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 40),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        const Spacer(),
                        // Logo - Standalone and Larger
                        ScrollReveal(
                      child: SizedBox(
                        width: 150,
                        height: 150,
                        child: Image.asset('assets/images/logo.png'),
                      ),
                    ),

                    const SizedBox(height: 28),

                    // Sliding App Tips synchronized with carousel
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 28),
                      child: SizedBox(
                        height: 84,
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
                                  fontWeight: FontWeight.w900,
                                  color: Colors.white,
                                  shadows: [
                                    Shadow(
                                      color: Colors.black26,
                                      blurRadius: 8,
                                      offset: Offset(0, 2),
                                    ),
                                  ],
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
                                  fontWeight: FontWeight.w600,
                                  color: Colors.white.withValues(alpha: 0.92),
                                  height: 1.35,
                                  shadows: const [
                                    Shadow(
                                      color: Colors.black26,
                                      blurRadius: 6,
                                      offset: Offset(0, 1),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),

                    const SizedBox(height: 20),

                    // Auto-Scrolling Photo Gallery (Infinite Loop)
                    ScrollReveal(
                      delay: const Duration(milliseconds: 600),
                      child: SizedBox(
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
                                  value = (1 - (value.abs() * 0.25)).clamp(0.0, 1.0);
                                }
                                return Center(
                                  child: SizedBox(
                                    height: Curves.easeOut.transform(value) * 220,
                                    width: Curves.easeOut.transform(value) * 400,
                                    child: child,
                                  ),
                                );
                              },
                              child: Padding(
                                padding: const EdgeInsets.symmetric(horizontal: 12),
                                child: Container(
                                  decoration: BoxDecoration(
                                    borderRadius: BorderRadius.circular(28),
                                    boxShadow: [
                                      BoxShadow(
                                        color: Colors.black.withOpacity(0.2),
                                        blurRadius: 25,
                                        offset: const Offset(0, 12),
                                      ),
                                    ],
                                  ),
                                  child: ClipRRect(
                                    borderRadius: BorderRadius.circular(28),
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
                    ),

                    const SizedBox(height: 60),

                    // Tagline
                    const ScrollReveal(
                      delay: Duration(milliseconds: 1000),
                      child: Text(
                        'MOULDING FUTURE LEADERS',
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w800,
                          color: AppColors.skyBlue,
                          letterSpacing: 2.5,
                        ),
                      ),
                    ),

                    const SizedBox(height: 32),

                    // Get Started Button
                    ScrollReveal(
                      delay: const Duration(milliseconds: 1200),
                      offset: const Offset(0, 40),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 40),
                        child: SizedBox(
                          width: double.infinity,
                          height: 60,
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
                              backgroundColor: AppColors.skyBlue,
                              foregroundColor: Colors.white,
                              elevation: 8,
                              shadowColor: AppColors.skyBlue.withOpacity(0.4),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(16),
                              ),
                            ),
                            child: const Text(
                              'GET STARTED',
                              style: TextStyle(
                                fontSize: 16,
                                fontWeight: FontWeight.bold,
                                letterSpacing: 2,
                              ),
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
