import 'package:flutter/material.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';

/// SCR-202: Offline Study Packs & Sync Manager (`MobileSyncEngine` + `SqliteOfflineStore`).
class OfflinePacksPage extends StatefulWidget {
  const OfflinePacksPage({super.key});

  @override
  State<OfflinePacksPage> createState() => _OfflinePacksPageState();
}

class _OfflinePacksPageState extends State<OfflinePacksPage> {
  bool _syncing = false;
  List<Map<String, dynamic>> _packs = [
    {
      'id': 'pkg-nerdc-ss2-math-t1',
      'title': 'SS2 Mathematics — Term 1',
      'size': '14.2 MB',
      'status': 'Downloaded',
    },
    {
      'id': 'pkg-nerdc-ss2-phys-t1',
      'title': 'SS2 Physics — Term 1',
      'size': '18.6 MB',
      'status': 'Update available',
    },
    {
      'id': 'pkg-nerdc-ss2-chem-t1',
      'title': 'SS2 Chemistry — Term 1',
      'size': '11.8 MB',
      'status': 'Not downloaded',
    },
  ];

  @override
  void initState() {
    super.initState();
    if (SessionContext.instance.isAuthenticated) {
      _refreshManifests();
    }
  }

  Future<void> _refreshManifests() async {
    setState(() => _syncing = true);
    try {
      final manifests = await SuiteServices.instance.classroom.getManifests();
      final raw = manifests['packages'] ?? manifests['manifests'] ?? manifests['data'];
      if (raw is List && mounted) {
        setState(() {
          _packs = raw.map((e) {
            final m = e as Map<String, dynamic>;
            return {
              'id': (m['package_id'] ?? m['id'] ?? '').toString(),
              'title': (m['title'] ?? m['subject_name'] ?? 'Study Pack').toString(),
              'size': '${m['size_mb'] ?? '12.0'} MB',
              'status': (m['status'] ?? 'Not downloaded').toString(),
            };
          }).toList();
        });
      }
      final syncStatus = await SuiteServices.instance.classroom.getSyncStatus();
      final revoked = syncStatus['revoked_pack_ids'];
      if (revoked is List && revoked.isNotEmpty && mounted) {
        final revokedSet = revoked.map((e) => e.toString()).toSet();
        setState(() {
          _packs.removeWhere((p) => revokedSet.contains(p['id']));
        });
      }
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.message)),
      );
    } catch (_) {
      // Keep local packs when offline
    } finally {
      if (mounted) setState(() => _syncing = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        iconTheme: const IconThemeData(color: AppColors.darkBlue),
        title: const Text(
          'Offline Study Packs',
          style: TextStyle(color: AppColors.darkBlue, fontWeight: FontWeight.w900),
        ),
        actions: [
          IconButton(
            tooltip: 'Sync Now',
            icon: const Icon(Icons.sync, color: AppColors.skyBlue),
            onPressed: _syncing ? null : _refreshManifests,
          ),
        ],
      ),
      body: Column(
        children: [
          if (_syncing) const LinearProgressIndicator(),
          Expanded(
            child: ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: _packs.length,
              separatorBuilder: (_, __) => const SizedBox(height: 12),
              itemBuilder: (context, index) {
                final p = _packs[index];
                final downloaded = p['status'] == 'Downloaded';
                return Card(
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(18),
                  ),
                  child: ListTile(
                    contentPadding: const EdgeInsets.all(16),
                    title: Text(
                      p['title'] as String,
                      style: const TextStyle(
                        fontWeight: FontWeight.w800,
                        color: AppColors.darkBlue,
                      ),
                    ),
                    subtitle: Text('${p['size']} • ${p['status']}'),
                    trailing: IconButton(
                      icon: Icon(
                        downloaded
                            ? Icons.check_circle
                            : Icons.download_for_offline_outlined,
                        color: downloaded ? Colors.green : AppColors.skyBlue,
                      ),
                      onPressed: () {
                        setState(() => p['status'] = 'Downloaded');
                      },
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
