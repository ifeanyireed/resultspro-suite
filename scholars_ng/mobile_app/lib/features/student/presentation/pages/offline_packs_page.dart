import 'package:flutter/material.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/offline/mobile_sync_engine.dart';
import '../../../../core/offline/sqlite_offline_store.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/modern_page_chrome.dart';
import 'study_pack_preview_sheet.dart';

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
  String? _previewingId;
  SqliteOfflineStore? _store;
  MobileSyncEngine? _engine;

  String _searchQuery = '';
  String _selectedClass = 'All';
  String _selectedSubject = 'All';
  String _selectedTerm = 'All';
  String _sortBy = 'Name (A–Z)';

  List<Map<String, dynamic>> _packs = [
    {
      'id': 'pkg-nerdc-jss-1-mathematics-t1',
      'title': 'JSS 1 Mathematics — First Term',
      'class_label': 'JSS 1',
      'subject_name': 'Mathematics',
      'term_label': 'First Term',
      'size_bytes': 13572,
      'size': '14 KB',
      'status': 'Not downloaded',
      'lessons_count': 2,
      'quizzes_count': 2,
      'flashcards_count': 2,
    },
    {
      'id': 'pkg-nerdc-primary-4-mathematics-t1',
      'title': 'Primary 4 Mathematics — First Term',
      'class_label': 'Primary 4',
      'subject_name': 'Mathematics',
      'term_label': 'First Term',
      'size_bytes': 11238,
      'size': '11 KB',
      'status': 'Not downloaded',
      'lessons_count': 2,
      'quizzes_count': 1,
      'flashcards_count': 1,
    },
    {
      'id': 'pkg-nerdc-sss-2-physics-t2',
      'title': 'SSS 2 Physics — Second Term',
      'class_label': 'SSS 2',
      'subject_name': 'Physics',
      'term_label': 'Second Term',
      'size_bytes': 6246,
      'size': '7 KB',
      'status': 'Not downloaded',
      'lessons_count': 1,
      'quizzes_count': 0,
      'flashcards_count': 0,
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

  String _formatSize(dynamic sizeBytesRaw, dynamic sizeMbRaw) {
    final sizeBytes = (sizeBytesRaw as num?)?.toInt();
    if (sizeBytes != null && sizeBytes > 0) {
      if (sizeBytes >= 1024 * 1024) {
        return '${(sizeBytes / (1024 * 1024)).toStringAsFixed(1)} MB';
      }
      return '${(sizeBytes / 1024).ceil()} KB';
    }
    return '${sizeMbRaw ?? '1.0'} MB';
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
            final classLabel =
                (m['class_label'] ?? m['class_code'] ?? '').toString();
            final subjectName =
                (m['subject_name'] ?? m['subject_id'] ?? '').toString();
            final termLabel =
                (m['term_label'] ?? m['term'] ?? '').toString();
            final defaultTitle = [classLabel, subjectName, termLabel]
                .where((s) => s.isNotEmpty)
                .join(' • ');
            return {
              'id': id,
              'title': (m['title'] ??
                      (defaultTitle.isNotEmpty ? defaultTitle : 'Study Pack'))
                  .toString(),
              'class_label': classLabel,
              'subject_name': subjectName,
              'term_label': termLabel,
              'size_bytes': (m['size_bytes'] as num?)?.toInt() ?? 0,
              'size': _formatSize(m['size_bytes'], m['size_mb']),
              'status': downloadedIds.contains(id)
                  ? 'Downloaded'
                  : (m['status'] ?? 'Not downloaded').toString(),
              'lessons_count': (m['lessons'] as List?)?.length ?? 0,
              'quizzes_count': (m['quizzes'] as List?)?.length ?? 0,
              'flashcards_count': (m['flashcards'] as List?)?.length ?? 0,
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

  Future<void> _openPackPreview(Map<String, dynamic> pack) async {
    final id = pack['id'].toString();
    setState(() => _previewingId = id);
    try {
      final engine = await _ensureEngine();
      Map<String, dynamic>? bundle = await engine.store.getPackBundle(id);
      bool isOffline = bundle != null;

      if (bundle == null) {
        try {
          final decoded = await SuiteServices.instance.classroom.getPackage(id);
          final rawPkg = decoded['package'] is Map<String, dynamic>
              ? Map<String, dynamic>.from(decoded['package'] as Map)
              : Map<String, dynamic>.from(decoded);
          if (decoded['asset_registry'] is Map &&
              rawPkg['asset_registry'] == null) {
            rawPkg['asset_registry'] = decoded['asset_registry'];
          }
          bundle = rawPkg;
          isOffline = false;
        } catch (_) {
          final lessons = await engine.store.getLessonsForPackage(id);
          if (lessons.isNotEmpty) {
            isOffline = true;
            bundle = {
              'package_id': id,
              'title': pack['title'],
              'class_label': pack['class_label'],
              'subject_name': pack['subject_name'],
              'term_label': pack['term_label'],
              'scheme_of_work': lessons
                  .map((l) => {
                        'week': l.week,
                        'topic_id': l.contentId,
                        'topic': l.topic,
                        'subtopic': l.subtopic,
                        'note_id': l.contentId,
                      })
                  .toList(),
              'lessons': lessons
                  .map((l) => {
                        'content_id': l.contentId,
                        'week': l.week,
                        'topic': l.topic,
                        'subtopic': l.subtopic,
                        'markdown_content': l.markdownContent,
                        'youtube_id': l.youtubeId,
                        'youtube_url': l.youtubeUrl,
                      })
                  .toList(),
            };
          }
        }
      }

      if (!mounted) return;
      if (bundle == null) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
              content: Text('Could not load pack preview. Check connection.')),
        );
        return;
      }

      final localPaths = <String, String>{};
      final lessons = bundle['lessons'];
      if (lessons is List) {
        for (final rawL in lessons.whereType<Map>()) {
          final assets = rawL['assets'];
          if (assets is List) {
            for (final a in assets) {
              if (a is String && a.isNotEmpty) {
                final lp = await engine.store.resolveLocalAssetPath(a);
                if (lp != null && lp.isNotEmpty) {
                  localPaths[a] = lp;
                }
              }
            }
          }
        }
      }

      if (!mounted) return;
      showModalBottomSheet<void>(
        context: context,
        isScrollControlled: true,
        shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
        ),
        builder: (ctx) => SizedBox(
          height: MediaQuery.of(ctx).size.height * 0.88,
          child: StudyPackPreviewSheet(
            bundle: bundle!,
            localAssetPaths: localPaths,
            isOffline: isOffline,
          ),
        ),
      );
    } finally {
      if (mounted) setState(() => _previewingId = null);
    }
  }

  List<String> _uniqueValues(String key) {
    final vals = _packs
        .map((p) => (p[key] ?? '').toString().trim())
        .where((s) => s.isNotEmpty)
        .toSet()
        .toList()
      ..sort();
    return ['All', ...vals];
  }

  List<Map<String, dynamic>> get _filteredAndSortedPacks {
    final q = _searchQuery.trim().toLowerCase();
    final list = _packs.where((p) {
      if (_selectedClass != 'All' &&
          (p['class_label'] ?? '').toString() != _selectedClass) {
        return false;
      }
      if (_selectedSubject != 'All' &&
          (p['subject_name'] ?? '').toString() != _selectedSubject) {
        return false;
      }
      if (_selectedTerm != 'All' &&
          (p['term_label'] ?? '').toString() != _selectedTerm) {
        return false;
      }
      if (q.isNotEmpty) {
        final hay =
            '${p['title']} ${p['class_label']} ${p['subject_name']} ${p['term_label']}'
                .toLowerCase();
        if (!hay.contains(q)) return false;
      }
      return true;
    }).toList();

    list.sort((a, b) {
      switch (_sortBy) {
        case 'Class':
          return (a['class_label'] ?? '')
              .toString()
              .compareTo((b['class_label'] ?? '').toString());
        case 'Size (Smallest)':
          return ((a['size_bytes'] as num?)?.toInt() ?? 0)
              .compareTo((b['size_bytes'] as num?)?.toInt() ?? 0);
        case 'Size (Largest)':
          return ((b['size_bytes'] as num?)?.toInt() ?? 0)
              .compareTo((a['size_bytes'] as num?)?.toInt() ?? 0);
        case 'Downloaded First':
          final da = a['status'] == 'Downloaded' ? 0 : 1;
          final db = b['status'] == 'Downloaded' ? 0 : 1;
          if (da != db) return da.compareTo(db);
          return (a['title'] ?? '')
              .toString()
              .compareTo((b['title'] ?? '').toString());
        default:
          return (a['title'] ?? '')
              .toString()
              .compareTo((b['title'] ?? '').toString());
      }
    });
    return list;
  }

  @override
  Widget build(BuildContext context) {
    final classes = _uniqueValues('class_label');
    final subjects = _uniqueValues('subject_name');
    final terms = _uniqueValues('term_label');
    final visiblePacks = _filteredAndSortedPacks;

    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: widget.embedded
          ? null
          : ModernSubpageAppBar(
              title: 'Offline Study Packs',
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
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
            child: Column(
              children: [
                TextField(
                  decoration: InputDecoration(
                    hintText: 'Search class, subject, or term...',
                    prefixIcon: const Icon(Icons.search, size: 20),
                    isDense: true,
                    filled: true,
                    fillColor: Colors.white,
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(14),
                      borderSide: const BorderSide(color: Colors.black12),
                    ),
                    enabledBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(14),
                      borderSide: const BorderSide(color: Colors.black12),
                    ),
                  ),
                  onChanged: (v) => setState(() => _searchQuery = v),
                ),
                const SizedBox(height: 8),
                SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: Row(
                    children: [
                      _dropdownChip(
                        label: 'Class',
                        value: classes.contains(_selectedClass)
                            ? _selectedClass
                            : 'All',
                        items: classes,
                        onChanged: (v) =>
                            setState(() => _selectedClass = v ?? 'All'),
                      ),
                      const SizedBox(width: 8),
                      _dropdownChip(
                        label: 'Subject',
                        value: subjects.contains(_selectedSubject)
                            ? _selectedSubject
                            : 'All',
                        items: subjects,
                        onChanged: (v) =>
                            setState(() => _selectedSubject = v ?? 'All'),
                      ),
                      const SizedBox(width: 8),
                      _dropdownChip(
                        label: 'Term',
                        value: terms.contains(_selectedTerm)
                            ? _selectedTerm
                            : 'All',
                        items: terms,
                        onChanged: (v) =>
                            setState(() => _selectedTerm = v ?? 'All'),
                      ),
                      const SizedBox(width: 8),
                      _dropdownChip(
                        label: 'Sort',
                        value: _sortBy,
                        items: const [
                          'Name (A–Z)',
                          'Class',
                          'Size (Smallest)',
                          'Size (Largest)',
                          'Downloaded First',
                        ],
                        onChanged: (v) =>
                            setState(() => _sortBy = v ?? 'Name (A–Z)'),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          Expanded(
            child: visiblePacks.isEmpty
                ? const Center(
                    child: Text(
                      'No Study Packs match your filters.',
                      style: TextStyle(color: Colors.black54),
                    ),
                  )
                : ListView.separated(
                    padding: const EdgeInsets.all(16),
                    itemCount: visiblePacks.length,
                    separatorBuilder: (_, __) => const SizedBox(height: 12),
                    itemBuilder: (context, index) {
                      final p = visiblePacks[index];
                      final id = p['id'].toString();
                      final downloaded = p['status'] == 'Downloaded';
                      final busy = _downloadingId == id;
                      final previewBusy = _previewingId == id;
                      return Card(
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(18),
                        ),
                        child: ListTile(
                          contentPadding: const EdgeInsets.all(16),
                          onTap: previewBusy ? null : () => _openPackPreview(p),
                          title: Text(
                            p['title'] as String,
                            style: const TextStyle(
                              fontWeight: FontWeight.w800,
                              color: AppColors.darkBlue,
                            ),
                          ),
                          subtitle: Padding(
                            padding: const EdgeInsets.only(top: 4),
                            child: Text(
                              '${p['size']} • ${p['status']}\n${p['lessons_count'] ?? 0} notes • ${p['quizzes_count'] ?? 0} quizzes • ${p['flashcards_count'] ?? 0} cards',
                              style: const TextStyle(fontSize: 12),
                            ),
                          ),
                          trailing: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              IconButton(
                                tooltip: 'Preview 7 Content Types',
                                icon: previewBusy
                                    ? const SizedBox(
                                        width: 20,
                                        height: 20,
                                        child: CircularProgressIndicator(
                                            strokeWidth: 2),
                                      )
                                    : const Icon(
                                        Icons.visibility_outlined,
                                        color: Color(0xFF146EF5),
                                      ),
                                onPressed: previewBusy
                                    ? null
                                    : () => _openPackPreview(p),
                              ),
                              busy
                                  ? const SizedBox(
                                      width: 24,
                                      height: 24,
                                      child: CircularProgressIndicator(
                                          strokeWidth: 2),
                                    )
                                  : IconButton(
                                      tooltip: downloaded
                                          ? 'Re-sync Offline'
                                          : 'Download Offline',
                                      icon: Icon(
                                        downloaded
                                            ? Icons.check_circle
                                            : Icons
                                                .download_for_offline_outlined,
                                        color: downloaded
                                            ? Colors.green
                                            : AppColors.skyBlue,
                                      ),
                                      onPressed: () => _downloadPack(p),
                                    ),
                            ],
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

  Widget _dropdownChip({
    required String label,
    required String value,
    required List<String> items,
    required ValueChanged<String?> onChanged,
  }) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 2),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: Colors.black12),
      ),
      child: DropdownButtonHideUnderline(
        child: DropdownButton<String>(
          value: value,
          isDense: true,
          style: const TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.w700,
            color: AppColors.darkBlue,
          ),
          items: items
              .map(
                (item) => DropdownMenuItem<String>(
                  value: item,
                  child: Text('$label: $item'),
                ),
              )
              .toList(),
          onChanged: onChanged,
        ),
      ),
    );
  }
}
