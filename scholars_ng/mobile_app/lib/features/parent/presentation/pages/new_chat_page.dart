import 'package:flutter/material.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/modern_page_chrome.dart';
import '../../../home/presentation/widgets/dashboard_helpers.dart';
import 'chat_page.dart';

class NewChatPage extends StatefulWidget {
  const NewChatPage({super.key});

  @override
  State<NewChatPage> createState() => _NewChatPageState();
}

class _NewChatPageState extends State<NewChatPage> {
  final TextEditingController _searchController = TextEditingController();
  String _query = '';
  String _directoryTab = 'STAFF';
  bool _loading = false;
  List<Map<String, String>> _staffContacts = <Map<String, String>>[];
  List<Map<String, String>> _parentContacts = <Map<String, String>>[];

  bool get _isStaffCaller {
    final r = SessionContext.instance.role.label.toLowerCase();
    return r == 'teacher' || r == 'school admin' || r == 'tutor';
  }

  @override
  void initState() {
    super.initState();
    if (SessionContext.instance.isAuthenticated) {
      _loadContacts();
    }
  }

  Future<void> _loadContacts() async {
    if (!mounted) return;
    setState(() => _loading = true);
    try {
      final staffFuture = SuiteServices.instance.campus.getStaff();
      final parentsFuture = _isStaffCaller
          ? SuiteServices.instance.campus
              .getParents()
              .catchError((_) => <String, dynamic>{})
          : Future.value(<String, dynamic>{});

      final responses = await Future.wait([staffFuture, parentsFuture]);
      final raw = extractMapList(responses[0], ['staff', 'data']);
      final rawParents = extractMapList(responses[1], ['parents', 'data']);
      final myId = SessionContext.instance.userId.trim();
      final myEmail = SessionContext.instance.email.trim().toLowerCase();

      List<Map<String, String>> mapList(
        List<Map<String, dynamic>> items,
        String defaultRole,
      ) {
        return items
            .map((m) {
              final userId = (m['user_id'] ?? '').toString().trim();
              final rowId = (m['id'] ?? '').toString().trim();
              final email =
                  (m['email'] ?? '').toString().trim().toLowerCase();
              final effectiveId = userId.isNotEmpty ? userId : rowId;
              return {
                'id': effectiveId,
                'email': email,
                'name': (m['full_name'] ?? m['name'] ?? defaultRole).toString(),
                'role': (m['designation'] ??
                        m['relationship_type'] ??
                        m['role'] ??
                        defaultRole)
                    .toString(),
                'avatar': 'assets/images/photo09.jpeg',
              };
            })
            .where((c) {
              if (c['id']!.isEmpty && c['email']!.isEmpty) return false;
              if (myId.isNotEmpty && c['id'] == myId) return false;
              if (myEmail.isNotEmpty && c['email'] == myEmail) return false;
              return true;
            })
            .toList();
      }

      if (!mounted) return;
      setState(() {
        _staffContacts = mapList(raw, 'School Staff');
        _parentContacts = mapList(rawParents, 'Parent / Guardian');
      });
    } catch (_) {
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final activeSource =
        _directoryTab == 'PARENTS' ? _parentContacts : _staffContacts;
    final q = _query.trim().toLowerCase();
    final filtered = activeSource.where((c) {
      if (q.isEmpty) return true;
      return c['name']!.toLowerCase().contains(q) ||
          c['role']!.toLowerCase().contains(q) ||
          c['email']!.toLowerCase().contains(q);
    }).toList();

    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: const ModernSubpageAppBar(
        title: 'New Message',
      ),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (_loading) const LinearProgressIndicator(),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 8),
            child: Container(
              height: 48,
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(24),
                boxShadow: [
                  BoxShadow(
                      color: Colors.black.withValues(alpha: 0.03),
                      blurRadius: 15,
                      offset: const Offset(0, 5)),
                ],
              ),
              child: TextField(
                controller: _searchController,
                onChanged: (v) => setState(() => _query = v),
                decoration: InputDecoration(
                  hintText: 'Search teachers or admins...',
                  hintStyle: TextStyle(
                      color: AppColors.darkBlue.withValues(alpha: 0.3),
                      fontSize: 14),
                  prefixIcon: Icon(Icons.search,
                      color: AppColors.darkBlue.withValues(alpha: 0.3),
                      size: 20),
                  border: InputBorder.none,
                  contentPadding: const EdgeInsets.symmetric(vertical: 14),
                ),
              ),
            ),
          ),
          if (_isStaffCaller) ...[
            const SizedBox(height: 10),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 24),
              child: Row(
                children: [
                  ChoiceChip(
                    label: Text('Staff (${_staffContacts.length})'),
                    selected: _directoryTab == 'STAFF',
                    onSelected: (_) => setState(() => _directoryTab = 'STAFF'),
                    selectedColor: AppColors.skyBlue.withValues(alpha: 0.14),
                  ),
                  const SizedBox(width: 8),
                  ChoiceChip(
                    label: Text('Parents (${_parentContacts.length})'),
                    selected: _directoryTab == 'PARENTS',
                    onSelected: (_) =>
                        setState(() => _directoryTab = 'PARENTS'),
                    selectedColor: AppColors.skyBlue.withValues(alpha: 0.14),
                  ),
                ],
              ),
            ),
          ],
          const SizedBox(height: 12),
          const Padding(
            padding: EdgeInsets.symmetric(horizontal: 24, vertical: 8),
            child: Text('School Directory',
                style: TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w900,
                    color: AppColors.darkBlue)),
          ),
          Expanded(
            child: !_loading && filtered.isEmpty
                ? Center(
                    child: Padding(
                      padding: const EdgeInsets.all(24),
                      child: Text(
                        activeSource.isEmpty
                            ? 'No contacts available in this directory yet.'
                            : 'No contacts match "$_query".',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontSize: 13,
                          color: AppColors.darkBlue.withValues(alpha: 0.55),
                        ),
                      ),
                    ),
                  )
                : ListView.builder(
                    physics: const BouncingScrollPhysics(),
                    padding: const EdgeInsets.symmetric(horizontal: 24),
                    itemCount: filtered.length,
                    itemBuilder: (context, index) {
                      final c = filtered[index];
                      return _buildContactRow(
                        context,
                        c['id']!,
                        c['email']!,
                        c['name']!,
                        c['role']!,
                        c['avatar']!,
                      );
                    },
                  ),
          ),
        ],
      ),
    );
  }

  Widget _buildContactRow(
    BuildContext context,
    String id,
    String email,
    String name,
    String role,
    String avatarPath,
  ) {
    return InkWell(
      onTap: () {
        Navigator.pushReplacement(
          context,
          MaterialPageRoute(
            builder: (context) => ChatPage(
              contactName: name,
              contactRole: role,
              avatarPath: avatarPath,
              recipientId: id,
              recipientEmail: email,
            ),
          ),
        );
      },
      borderRadius: BorderRadius.circular(20),
      child: Container(
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(20),
          boxShadow: [
            BoxShadow(
                color: Colors.black.withValues(alpha: 0.02),
                blurRadius: 10,
                offset: const Offset(0, 5))
          ],
        ),
        child: Row(
          children: [
            CircleAvatar(radius: 24, backgroundImage: AssetImage(avatarPath)),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(name,
                      style: const TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.bold,
                          color: AppColors.darkBlue)),
                  const SizedBox(height: 4),
                  Text(role,
                      style: TextStyle(
                          fontSize: 12,
                          color: AppColors.darkBlue.withValues(alpha: 0.5))),
                ],
              ),
            ),
            const Icon(Icons.chat_bubble_outline,
                color: AppColors.skyBlue, size: 20),
          ],
        ),
      ),
    );
  }
}
