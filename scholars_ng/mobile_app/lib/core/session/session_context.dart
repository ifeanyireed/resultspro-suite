import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import '../../features/community/data/campus_feed_cache.dart';

/// Canonical user roles supported by the Scholars.ng Connected Suite mobile app.
enum SuiteRole {
  student('Student'),
  parent('Parent'),
  teacher('Teacher'),
  tutor('Tutor'),
  schoolAdmin('School Admin'),
  agent('Agent'),
  driver('Driver'),
  assistantDriver('Assistant Driver');

  final String label;
  const SuiteRole(this.label);

  /// True only for bus crew roles authorized to start trips, broadcast GPS,
  /// and record student boarding/drop-off events.
  bool get isBusCrew =>
      this == SuiteRole.driver || this == SuiteRole.assistantDriver;

  static SuiteRole fromString(String value) {
    switch (value.trim().toLowerCase()) {
      case 'parent':
        return SuiteRole.parent;
      case 'teacher':
        return SuiteRole.teacher;
      case 'tutor':
      case 'independent_tutor':
        return SuiteRole.tutor;
      case 'school admin':
      case 'school_admin':
      case 'tenant-admin':
      case 'tenant_admin':
      case 'admin':
      case 'principal':
        return SuiteRole.schoolAdmin;
      case 'agent':
      case 'field_agent':
      case 'sales_agent':
      case 'partner':
        return SuiteRole.agent;
      case 'driver':
      case 'bus_driver':
      case 'bus driver':
        return SuiteRole.driver;
      case 'assistant_driver':
      case 'assistant driver':
      case 'ass_driver':
      case 'ass driver':
      case 'assistant-driver':
      case 'bus_attendant':
      case 'bus attendant':
      case 'attendant':
        return SuiteRole.assistantDriver;
      default:
        return SuiteRole.student;
    }
  }
}

/// Represents a tenant membership hydrated from `service_users` JWT/login claims.
class TenantMembership {
  final String tenantId;
  final String tenantSlug;
  final String role;
  final String tenantName;

  const TenantMembership({
    required this.tenantId,
    required this.tenantSlug,
    required this.role,
    this.tenantName = '',
  });

  Map<String, dynamic> toJson() => {
        'tenant_id': tenantId,
        'tenant_slug': tenantSlug,
        'role': role,
        if (tenantName.isNotEmpty) 'tenant_name': tenantName,
      };

  factory TenantMembership.fromJson(Map<String, dynamic> json) {
    return TenantMembership(
      tenantId: (json['tenant_id'] ?? json['id'] ?? '').toString(),
      tenantSlug: (json['tenant_slug'] ?? json['slug'] ?? '').toString(),
      role: (json['role'] ?? 'Student').toString(),
      tenantName: (json['tenant_name'] ?? json['name'] ?? '').toString(),
    );
  }
}

/// Holds the active authenticated tenant, campus, role, and module entitlements
/// hydrated from `service_users` JWT claims.
class SessionContext extends ChangeNotifier {
  SessionContext._();
  static final SessionContext instance = SessionContext._();

  @visibleForTesting
  SessionContext.forTest();

  static const FlutterSecureStorage _storage = FlutterSecureStorage();
  static const String _storageKey = 'scholars_ng_session_v1';

  String userId = '';
  String fullName = 'Scholar';
  String email = '';
  String avatarUrl = '';
  SuiteRole role = SuiteRole.student;
  String tenantId = '';
  String tenantSlug = '';
  String campusId = '';
  String accessToken = '';
  String refreshToken = '';
  List<TenantMembership> memberships = [];

  /// Enabled modules from `tenants.enabled_modules` in `service_users`.
  Set<String> enabledModules = {
    'CAMPUSPRO',
    'CLASSROOMPRO',
    'RESULTSPRO',
    'TUTORSPRO',
    'PUZZLEPRO',
    'EXAMSPRO',
  };
  bool entitlementsHydrated = false;

  bool get isAuthenticated => accessToken.isNotEmpty;

  bool hasModule(String moduleKey) =>
      enabledModules.contains(moduleKey.toUpperCase());

  /// Parses `enabled_modules` from either a [List] or a JSON-encoded array [String].
  /// Returns `null` when null, empty, or unparseable.
  static Set<String>? parseEnabledModules(dynamic raw) {
    if (raw == null) return null;
    dynamic decoded = raw;
    if (raw is String) {
      final trimmed = raw.trim();
      if (trimmed.isEmpty) return null;
      try {
        decoded = jsonDecode(trimmed);
      } catch (_) {
        return null;
      }
    }
    if (decoded is List) {
      final parsed = decoded
          .map((e) => e.toString().trim().toUpperCase())
          .where((e) => e.isNotEmpty)
          .toSet();
      return parsed.isEmpty ? null : parsed;
    }
    return null;
  }

  static List<TenantMembership> _parseTenantsMap(dynamic raw) {
    if (raw is! Map) return const [];
    final byId = <String, TenantMembership>{};
    raw.forEach((key, value) {
      if (value is! Map) return;
      final id = (value['id'] ?? value['tenant_id'] ?? '').toString().trim();
      if (id.isEmpty) return;
      final keyStr = key.toString().trim();
      final roleStr = (value['role'] ?? 'Student').toString().trim();
      final nameStr = (value['name'] ?? '').toString().trim();
      final existing = byId[id];
      // Prefer slug keys (no dots) over custom domain keys when deduplicating by id.
      if (existing == null ||
          (existing.tenantSlug.contains('.') && !keyStr.contains('.'))) {
        byId[id] = TenantMembership(
          tenantId: id,
          tenantSlug: keyStr,
          role: roleStr,
          tenantName: nameStr.isNotEmpty ? nameStr : (existing?.tenantName ?? ''),
        );
      }
    });
    return byId.values.toList();
  }

  void updateSession({
    String? userId,
    String? fullName,
    String? email,
    String? avatarUrl,
    SuiteRole? role,
    String? tenantId,
    String? tenantSlug,
    String? campusId,
    String? accessToken,
    String? refreshToken,
    Set<String>? enabledModules,
    bool? entitlementsHydrated,
    List<TenantMembership>? memberships,
  }) {
    if (userId != null) this.userId = userId;
    if (fullName != null) this.fullName = fullName;
    if (email != null) this.email = email;
    if (avatarUrl != null) this.avatarUrl = avatarUrl;
    if (role != null) this.role = role;
    if (tenantId != null) this.tenantId = tenantId;
    if (tenantSlug != null) this.tenantSlug = tenantSlug;
    if (campusId != null) this.campusId = campusId;
    if (accessToken != null) this.accessToken = accessToken;
    if (refreshToken != null) this.refreshToken = refreshToken;
    if (enabledModules != null) this.enabledModules = enabledModules;
    if (entitlementsHydrated != null) {
      this.entitlementsHydrated = entitlementsHydrated;
    }
    if (memberships != null) this.memberships = memberships;
    notifyListeners();
  }

  void switchRole(SuiteRole nextRole) {
    role = nextRole;
    notifyListeners();
  }

  Future<void> switchTenant(TenantMembership membership) async {
    tenantId = membership.tenantId;
    tenantSlug = membership.tenantSlug;
    role = SuiteRole.fromString(membership.role);
    notifyListeners();
    await persistToStorage();
  }

  /// Hydrates [SessionContext] from `service_users` `/api/v1/auth/login` or `/refresh` JSON.
  void hydrateFromAuthResponse(
    Map<String, dynamic> raw, {
    SuiteRole? fallbackRole,
  }) {
    final data = raw['data'] is Map<String, dynamic>
        ? raw['data'] as Map<String, dynamic>
        : raw;
    final user = data['user'] is Map<String, dynamic>
        ? data['user'] as Map<String, dynamic>
        : const <String, dynamic>{};

    final parsedModules =
        parseEnabledModules(data['enabled_modules'] ?? user['enabled_modules']);

    final parsedMemberships =
        _parseTenantsMap(data['tenants'] ?? user['tenants']);

    final resolvedRoleStr =
        (data['role'] ?? user['role'] ?? fallbackRole?.label ?? 'Student')
            .toString();

    final resolvedName =
        (user['full_name'] ?? user['name'] ?? data['full_name'] ?? fullName)
            .toString();
    final resolvedEmail =
        (user['email'] ?? data['email'] ?? email).toString();
    final resolvedAvatarUrl = (user['avatar_url'] ??
            user['avatarUrl'] ??
            data['avatar_url'] ??
            data['avatarUrl'] ??
            avatarUrl)
        .toString();

    updateSession(
      userId: (user['id'] ?? data['user_id'] ?? userId).toString(),
      fullName: resolvedName.isNotEmpty ? resolvedName : fullName,
      email: resolvedEmail,
      avatarUrl: resolvedAvatarUrl,
      role: SuiteRole.fromString(resolvedRoleStr),
      tenantId: (data['tenant_id'] ?? user['tenant_id'] ?? tenantId).toString(),
      tenantSlug:
          (data['tenant_slug'] ?? user['tenant_slug'] ?? tenantSlug).toString(),
      campusId: (data['campus_id'] ?? user['campus_id'] ?? campusId).toString(),
      accessToken:
          (data['access_token'] ?? data['token'] ?? accessToken).toString(),
      refreshToken: (data['refresh_token'] ?? refreshToken).toString(),
      enabledModules: parsedModules ?? enabledModules,
      memberships:
          parsedMemberships.isNotEmpty ? parsedMemberships : memberships,
    );
    persistToStorage();
  }

  Future<void> persistToStorage() async {
    try {
      await _storage.write(
        key: _storageKey,
        value: jsonEncode({
          'user_id': userId,
          'full_name': fullName,
          'email': email,
          'avatar_url': avatarUrl,
          'role': role.label,
          'tenant_id': tenantId,
          'tenant_slug': tenantSlug,
          'campus_id': campusId,
          'access_token': accessToken,
          'refresh_token': refreshToken,
          'enabled_modules': enabledModules.toList(),
          'memberships': memberships.map((m) => m.toJson()).toList(),
        }),
      );
    } catch (_) {}
  }

  Future<bool> restoreFromStorage() async {
    try {
      final raw = await _storage.read(key: _storageKey);
      if (raw == null || raw.isEmpty) return false;
      final data = jsonDecode(raw) as Map<String, dynamic>;
      final token = (data['access_token'] ?? '').toString();
      if (token.isEmpty) return false;
      final parsedModules = parseEnabledModules(data['enabled_modules']);
      final rawMemberships = data['memberships'];
      final restoredMemberships = rawMemberships is List
          ? rawMemberships
              .whereType<Map>()
              .map((e) => TenantMembership.fromJson(
                  Map<String, dynamic>.from(e)))
              .toList()
          : <TenantMembership>[];

      updateSession(
        userId: (data['user_id'] ?? '').toString(),
        fullName: (data['full_name'] ?? 'Scholar').toString(),
        email: (data['email'] ?? '').toString(),
        avatarUrl: (data['avatar_url'] ?? '').toString(),
        role: SuiteRole.fromString((data['role'] ?? 'Student').toString()),
        tenantId: (data['tenant_id'] ?? '').toString(),
        tenantSlug: (data['tenant_slug'] ?? '').toString(),
        campusId: (data['campus_id'] ?? '').toString(),
        accessToken: token,
        refreshToken: (data['refresh_token'] ?? '').toString(),
        enabledModules: parsedModules ?? enabledModules,
        memberships: restoredMemberships,
      );
      return true;
    } catch (_) {
      return false;
    }
  }

  Future<void> clear() async {
    userId = '';
    fullName = 'Scholar';
    email = '';
    avatarUrl = '';
    role = SuiteRole.student;
    tenantId = '';
    tenantSlug = '';
    campusId = '';
    accessToken = '';
    refreshToken = '';
    memberships = [];
    enabledModules = {
      'CAMPUSPRO',
      'CLASSROOMPRO',
      'RESULTSPRO',
      'TUTORSPRO',
      'PUZZLEPRO',
      'EXAMSPRO',
    };
    entitlementsHydrated = false;
    try {
      await _storage.delete(key: _storageKey);
    } catch (_) {}
    try {
      await CampusFeedCache.instance.clearAll();
    } catch (_) {}
    notifyListeners();
  }
}
