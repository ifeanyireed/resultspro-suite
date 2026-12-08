import 'package:flutter/foundation.dart';

/// Canonical user roles supported by the Scholars.ng Connected Suite mobile app.
enum SuiteRole {
  student('Student'),
  parent('Parent'),
  teacher('Teacher'),
  tutor('Tutor'),
  schoolAdmin('School Admin');

  final String label;
  const SuiteRole(this.label);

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
      case 'admin':
        return SuiteRole.schoolAdmin;
      default:
        return SuiteRole.student;
    }
  }
}

/// Holds the active authenticated tenant, campus, role, and module entitlements
/// hydrated from `service_users` JWT claims.
class SessionContext extends ChangeNotifier {
  SessionContext._();
  static final SessionContext instance = SessionContext._();

  String userId = '';
  String fullName = 'Scholar';
  SuiteRole role = SuiteRole.student;
  String tenantId = '';
  String tenantSlug = '';
  String campusId = '';
  String accessToken = '';
  String refreshToken = '';

  /// Enabled modules from `tenants.enabled_modules` in `service_users`.
  Set<String> enabledModules = {
    'CAMPUSPRO',
    'CLASSROOMPRO',
    'RESULTSPRO',
    'TUTORSPRO',
    'EXAMSPRO',
  };

  bool get isAuthenticated => accessToken.isNotEmpty;

  bool hasModule(String moduleKey) =>
      enabledModules.contains(moduleKey.toUpperCase());

  void updateSession({
    String? userId,
    String? fullName,
    SuiteRole? role,
    String? tenantId,
    String? tenantSlug,
    String? campusId,
    String? accessToken,
    String? refreshToken,
    Set<String>? enabledModules,
  }) {
    if (userId != null) this.userId = userId;
    if (fullName != null) this.fullName = fullName;
    if (role != null) this.role = role;
    if (tenantId != null) this.tenantId = tenantId;
    if (tenantSlug != null) this.tenantSlug = tenantSlug;
    if (campusId != null) this.campusId = campusId;
    if (accessToken != null) this.accessToken = accessToken;
    if (refreshToken != null) this.refreshToken = refreshToken;
    if (enabledModules != null) this.enabledModules = enabledModules;
    notifyListeners();
  }

  void switchRole(SuiteRole nextRole) {
    role = nextRole;
    notifyListeners();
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

    final modulesRaw = data['enabled_modules'] ?? user['enabled_modules'];
    final modules = modulesRaw is List
        ? modulesRaw.map((e) => e.toString().toUpperCase()).toSet()
        : enabledModules;

    final resolvedRoleStr =
        (data['role'] ?? user['role'] ?? fallbackRole?.label ?? 'Student')
            .toString();

    updateSession(
      userId: (user['id'] ?? data['user_id'] ?? userId).toString(),
      fullName: (user['full_name'] ?? data['full_name'] ?? fullName).toString(),
      role: SuiteRole.fromString(resolvedRoleStr),
      tenantId: (data['tenant_id'] ?? user['tenant_id'] ?? tenantId).toString(),
      tenantSlug:
          (data['tenant_slug'] ?? user['tenant_slug'] ?? tenantSlug).toString(),
      campusId: (data['campus_id'] ?? user['campus_id'] ?? campusId).toString(),
      accessToken:
          (data['access_token'] ?? data['token'] ?? accessToken).toString(),
      refreshToken: (data['refresh_token'] ?? refreshToken).toString(),
      enabledModules: modules,
    );
  }

  void clear() {
    userId = '';
    fullName = 'Scholar';
    role = SuiteRole.student;
    tenantId = '';
    tenantSlug = '';
    campusId = '';
    accessToken = '';
    refreshToken = '';
    notifyListeners();
  }
}
