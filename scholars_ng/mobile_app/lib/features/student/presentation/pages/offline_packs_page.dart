import 'package:flutter/material.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/offline/mobile_sync_engine.dart';
import '../../../../core/offline/sqlite_offline_store.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';

/// SCR-202: Offline Study Packs & Sync Manager (`MobileSyncEngine` + `SqliteOfflineStore`).
class OfflinePacksPage extends StatefulWidget {
  final bool embedded;
  const OfflinePacksPage({super.key, this.embedded = false});

  @override
  State<OfflinePacksPage> createState() => _OfflinePacksPageState();
}

class _OfflinePacksPageState extends State<OfflinePacksPage> {
  bool _syncing = false;
  String? _downloadingId;
  SqliteOfflineStore? _store;
  MobileSyncEngine? _engine;

  List<Map<String, dynamic>> _packs = [
    {
      'id': 'pkg-nerdc-ss2-math-t1',
      'title': 'SS2 Mathematics — Term 1',
      'size': '14.2 MB',
      'status': 'Not downloaded',
    },
    {
      'id': 'pkg-nerdc-ss2-phys-t1',
      'title': 'SS2 Physics — Term 1',
      'size': '18.6 MB',
      'status': 'Not downloaded',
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
    _initStoreAndSync();
  }

  Future<MobileSyncEngine> _ensureEngine() async {
    if (_engine != null) return _engine!;
    try {
      _store = await SqliteOfflineStore.open();
    } catch (_) {
      _store = SqliteOfflineStore(appDocumentsDirectory: '');
    }
    _engine = MobileSyncEngine(store: _store!);
    return _engine!;
  }

  Future<void> _initStoreAndSync() async {
    await _ensureEngine();
    final localPacks = await _store!.getDownloadedPackages();
    final downloadedIds = localPacks
        .map((e) => (e['package_id'] ?? '').toString())
        .where((id) => id.isNotEmpty)
        .toSet();
    if (downloadedIds.isNotEmpty && mounted) {
      setState(() {
        for (final p in _packs) {
          if (downloadedIds.contains(p['id'])) {
            p['status'] = 'Downloaded';
          }
        }
      });
    }
    if (SessionContext.instance.isAuthenticated) {
      await _syncAll();
    }
  }

  Future<void> _syncAll() async {
    setState(() => _syncing = true);
    try {
      final engine = await _ensureEngine();
      final localPacks = await _store!.getDownloadedPackages();
      final downloadedIds = localPacks
          .map((e) => (e['package_id'] ?? '').toString())
          .where((id) => id.isNotEmpty)
          .toSet();

      final manifests = await SuiteServices.instance.classroom.getManifests();
      final raw =
          manifests['packages'] ?? manifests['manifests'] ?? manifests['data'];
      if (raw is List && raw.isNotEmpty && mounted) {
        setState(() {
          _packs = raw.map((e) {
            final m = Map<String, dynamic>.from(e as Map);
            final id = (m['package_id'] ?? m['id'] ?? '').toString();
            return {
              'id': id,
              'title':
                  (m['title'] ?? m['subject_name'] ?? 'Study Pack').toString(),
              'size': '${m['size_mb'] ?? '12.0'} MB',
              'status': downloadedIds.contains(id)
                  ? 'Downloaded'
                  : (m['status'] ?? 'Not downloaded').toString(),
            };
          }).toList();
        });
      }

      final pushed = await engine.synchronizePendingOperations();
      final syncStatus = await engine.syncStatusAndPruneRevoked();
      final revoked = syncStatus['revoked_pack_ids'];
      if (revoked is List && revoked.isNotEmpty && mounted) {
        final revokedSet = revoked.map((e) => e.toString()).toSet();
        setState(() {
          _packs.removeWhere((p) => revokedSet.contains(p['id']));
        });
      }
      if (pushed > 0 && mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Synced $pushed pending offline operations.')),
        );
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

  Future<void> _downloadPack(Map<String, dynamic> pack) async {
    final id = pack['id'].toString();
    setState(() => _downloadingId = id);
    try {
      final engine = await _ensureEngine();
      await engine.downloadCurriculumPackage(id);
      if (!mounted) return;
      setState(() => pack['status'] = 'Downloaded');
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('${pack['title']} saved for offline study.')),
      );
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(e.message)));
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text('Download failed: $e')));
    } finally {
      if (mounted) setState(() => _downloadingId = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: widget.embedded ? null : AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        iconTheme: const IconThemeData(color: AppColors.darkBlue),
        title: const Text(
          'Offline Study Packs',
          style:
              TextStyle(color: AppColors.darkBlue, fontWeight: FontWeight.w900),
        ),
        actions: [
          IconButton(
            tooltip: 'Sync Now',
            icon: const Icon(Icons.sync, color: AppColors.skyBlue),
            onPressed: _syncing ? null : _syncAll,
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
                final id = p['id'].toString();
                final downloaded = p['status'] == 'Downloaded';
                final busy = _downloadingId == id;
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
                    trailing: busy
                        ? const SizedBox(
                            width: 24,
                            height: 24,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          )
                        : IconButton(
                            icon: Icon(
                              downloaded
                                  ? Icons.check_circle
                                  : Icons.download_for_offline_outlined,
                              color:
                                  downloaded ? Colors.green : AppColors.skyBlue,
                            ),
                            onPressed: () => _downloadPack(p),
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
