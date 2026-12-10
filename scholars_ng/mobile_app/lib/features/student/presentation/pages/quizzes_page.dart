import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';

/// SCR-204: Formative Quizzes & CBT Practice (`service_classroompro`).
class QuizzesPage extends StatefulWidget {
  const QuizzesPage({super.key});

  @override
  State<QuizzesPage> createState() => _QuizzesPageState();
}

class _QuizzesPageState extends State<QuizzesPage> {
  int? _selectedOption;
  bool _submitted = false;

  final List<String> _options = const [
    'x = 2 or x = 3',
    'x = -2 or x = -3',
    'x = 1 or x = 6',
    'x = -1 or x = -6',
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        iconTheme: const IconThemeData(color: AppColors.darkBlue),
        title: const Text(
          'Formative Quiz',
          style: TextStyle(color: AppColors.darkBlue, fontWeight: FontWeight.w900),
        ),
      ),
      body: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(20),
              ),
              child: const Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Mathematics • Question 1 of 10',
                      style: TextStyle(
                          color: AppColors.skyBlue,
                          fontWeight: FontWeight.w800,
                          fontSize: 12)),
                  SizedBox(height: 8),
                  Text(
                    'Solve the quadratic equation: x² - 5x + 6 = 0',
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w800,
                      color: AppColors.darkBlue,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
            ...List.generate(_options.length, (i) {
              return Card(
                margin: const EdgeInsets.only(bottom: 10),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(14),
                ),
                child: RadioListTile<int>(
                  value: i,
                  groupValue: _selectedOption,
                  activeColor: AppColors.skyBlue,
                  title: Text(_options[i],
                      style: const TextStyle(fontWeight: FontWeight.w700)),
                  onChanged: _submitted
                      ? null
                      : (v) => setState(() => _selectedOption = v),
                ),
              );
            }),
            if (_submitted)
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: (_selectedOption == 0 ? Colors.green : Colors.orange)
                      .withOpacity(0.12),
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Text(
                  _selectedOption == 0
                      ? 'Correct! Saved to offline sync queue.'
                      : 'Correct answer is x = 2 or x = 3. Attempt queued for sync.',
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
              ),
            const Spacer(),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.skyBlue,
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(vertical: 16),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(16),
                  ),
                ),
                onPressed: _selectedOption == null
                    ? null
                    : () => setState(() => _submitted = true),
                child: const Text('Submit Answer',
                    style: TextStyle(fontWeight: FontWeight.w800)),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
