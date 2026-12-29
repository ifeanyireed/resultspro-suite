import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';
import 'tutor_booking_page.dart';

import '../../../../core/widgets/modern_page_chrome.dart';
/// SCR-402: Tutor Public Profile & Reviews (`service_tutorspro`).
class TutorProfilePage extends StatelessWidget {
  final Map<String, dynamic> tutor;
  const TutorProfilePage({super.key, required this.tutor});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: ModernSubpageAppBar(
        title: 'Tutor Profile',
      ),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(24),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    CircleAvatar(
                      radius: 32,
                      backgroundColor: AppColors.skyBlue.withOpacity(0.12),
                      child: Text(
                        (tutor['name'] ?? 'T').toString().isNotEmpty
                            ? (tutor['name'] ?? 'T').toString().substring(0, 1)
                            : 'T',
                        style: const TextStyle(
                          color: AppColors.skyBlue,
                          fontWeight: FontWeight.w900,
                          fontSize: 24,
                        ),
                      ),
                    ),
                    const SizedBox(width: 16),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            (tutor['name'] ?? 'Verified Tutor').toString(),
                            style: const TextStyle(
                              fontSize: 18,
                              fontWeight: FontWeight.w900,
                              color: AppColors.darkBlue,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            '${tutor['subject'] ?? 'General'} • ${tutor['curriculum'] ?? 'Online'}',
                            style: TextStyle(
                              color: AppColors.darkBlue.withOpacity(0.65),
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          const SizedBox(height: 6),
                          Row(
                            children: [
                              const Icon(Icons.star, color: Colors.amber, size: 16),
                              const SizedBox(width: 4),
                              Text(
                                '${tutor['rating'] ?? 5.0} (${tutor['reviews'] ?? 0} reviews)',
                                style: const TextStyle(fontWeight: FontWeight.bold),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                Text(
                  (tutor['bio'] ??
                          'Verified TutorsPRO educator available for 1-on-1 live sessions.')
                      .toString(),
                  style: TextStyle(
                    color: AppColors.darkBlue.withOpacity(0.8),
                    height: 1.45,
                  ),
                ),
                const SizedBox(height: 16),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text(
                      'Hourly Rate',
                      style: TextStyle(fontWeight: FontWeight.w700),
                    ),
                    Text(
                      (tutor['rate'] ?? '₦5,000/hr').toString(),
                      style: const TextStyle(
                        color: AppColors.skyBlue,
                        fontWeight: FontWeight.w900,
                        fontSize: 18,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 20),
          const Text(
            'Recent Parent & Student Reviews',
            style: TextStyle(
              fontSize: 16,
              fontWeight: FontWeight.w900,
              color: AppColors.darkBlue,
            ),
          ),
          const SizedBox(height: 12),
          _reviewCard(
            'Mrs. Adebayo',
            'My daughter improved from 62% to 89% in Term 2 Mathematics.',
          ),
          const SizedBox(height: 10),
          _reviewCard(
            'David O. (SS2)',
            'Clear explanations and great past-question drills.',
          ),
        ],
      ),
      bottomNavigationBar: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.skyBlue,
              foregroundColor: Colors.white,
              padding: const EdgeInsets.symmetric(vertical: 16),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(16),
              ),
            ),
            onPressed: () {
              Navigator.push(
                context,
                MaterialPageRoute(
                  builder: (_) => TutorBookingPage(tutor: tutor),
                ),
              );
            },
            child: const Text(
              'Book Session / Buy Hour Block',
              style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
            ),
          ),
        ),
      ),
    );
  }

  Widget _reviewCard(String author, String comment) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(author,
              style: const TextStyle(
                  fontWeight: FontWeight.w800, color: AppColors.darkBlue)),
          const SizedBox(height: 4),
          Text(comment,
              style: TextStyle(color: AppColors.darkBlue.withOpacity(0.75))),
        ],
      ),
    );
  }
}
