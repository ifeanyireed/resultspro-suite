import '../services/suite_services.dart';
import '../session/session_context.dart';

/// Synchronizes tenant module entitlements from `service_users` into [SessionContext]
/// and performs module/pack entitlement checks.
class EntitlementService {
  EntitlementService._({
    UsersService? users,
    SessionContext? session,
  })  : _users = users ?? SuiteServices.instance.users,
        _session = session ?? SessionContext.instance;

  static final EntitlementService instance = EntitlementService._();

  factory EntitlementService.withDeps({
    required UsersService users,
    required SessionContext session,
  }) =>
      EntitlementService._(users: users, session: session);

  final UsersService _users;
  final SessionContext _session;

  /// Refreshes `tenants.enabled_modules` for the active tenant and persists it.
  Future<Set<String>> refreshTenantModules() async {
    if (!_session.isAuthenticated || _session.tenantId.isEmpty) {
      return _session.enabledModules;
    }
    try {
      final resp = await _users.getTenant(_session.tenantId);
      final data = resp['data'] is Map<String, dynamic>
          ? resp['data'] as Map<String, dynamic>
          : resp;
      final parsed = SessionContext.parseEnabledModules(
        data['enabled_modules'] ?? resp['enabled_modules'],
      );
      if (parsed != null && parsed.isNotEmpty) {
        _session.updateSession(enabledModules: parsed);
        await _session.persistToStorage();
      }
    } catch (_) {
      // Keep cached/default modules when offline
    }
    return _session.enabledModules;
  }

  /// Checks whether the active user & tenant have access to [appModule] (and optional [packId]).
  Future<bool> checkModuleEntitlement(
    String appModule, {
    String? packId,
  }) async {
    if (!_session.hasModule(appModule)) {
      return false;
    }
    if (!_session.isAuthenticated ||
        _session.userId.isEmpty ||
        _session.tenantId.isEmpty) {
      return _session.hasModule(appModule);
    }
    try {
      final resp = await _users.checkEntitlement(
        userId: _session.userId,
        tenantId: _session.tenantId,
        appModule: appModule,
        packId: packId,
      );
      if (resp.containsKey('allowed')) return resp['allowed'] == true;
      if (resp.containsKey('entitled')) return resp['entitled'] == true;
      if (resp.containsKey('has_access')) return resp['has_access'] == true;
    } catch (_) {
      // Fall back to cached tenant module list when offline
    }
    return _session.hasModule(appModule);
  }
}
