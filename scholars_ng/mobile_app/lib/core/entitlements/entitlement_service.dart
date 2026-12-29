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

  /// Middleware resolver: looks up active tenant modules, tenant subscription,
  /// and user account subscriptions before loading the dashboard.
  Future<Set<String>> resolveSubscribedModules() async {
    if (!_session.isAuthenticated) {
      return _session.enabledModules;
    }
    try {
      final tenantFuture = _session.tenantId.isNotEmpty
          ? _users
              .getTenant(_session.tenantId)
              .catchError((_) => <String, dynamic>{})
          : Future.value(<String, dynamic>{});
      final subFuture = _session.tenantId.isNotEmpty
          ? _users
              .getTenantSubscription(_session.tenantId)
              .catchError((_) => <String, dynamic>{})
          : Future.value(<String, dynamic>{});
      final accountFuture = _users
          .getAccountOverview()
          .catchError((_) => <String, dynamic>{});

      final results =
          await Future.wait([tenantFuture, subFuture, accountFuture]);
      final tenantResp = results[0];
      final subResp = results[1];
      final accountResp = results[2];

      final resolved = <String>{};

      // 1. Tenant enabled_modules
      final tenantData = tenantResp['data'] is Map<String, dynamic>
          ? tenantResp['data'] as Map<String, dynamic>
          : tenantResp;
      final tenantModules = SessionContext.parseEnabledModules(
        tenantData['enabled_modules'] ?? tenantResp['enabled_modules'],
      );
      if (tenantModules != null) {
        resolved.addAll(tenantModules);
      }

      // 2. Tenant active subscription modules
      final subData = subResp['data'] is Map<String, dynamic>
          ? subResp['data'] as Map<String, dynamic>
          : subResp;
      final subStatus =
          (subData['status'] ?? subResp['status'] ?? '').toString().toUpperCase();
      final subActive = subStatus.isEmpty ||
          subStatus == 'ACTIVE' ||
          subStatus == 'TRIAL' ||
          subStatus == 'TRIALING';
      if (subActive) {
        final subModules = SessionContext.parseEnabledModules(
          subData['enabled_modules'] ??
              subData['modules'] ??
              subData['active_modules'] ??
              subResp['modules'],
        );
        if (subModules != null) {
          resolved.addAll(subModules);
        }
      }

      // 3. Individual / account-level subscriptions (e.g. EXAMSPRO, TUTORSPRO)
      final accData = accountResp['data'] is Map<String, dynamic>
          ? accountResp['data'] as Map<String, dynamic>
          : accountResp;
      final accModules = SessionContext.parseEnabledModules(
        accData['enabled_modules'] ??
            accData['active_modules'] ??
            accData['modules'],
      );
      if (accModules != null) {
        resolved.addAll(accModules);
      }
      final subsList = accData['subscriptions'] ?? accData['entitlements'];
      if (subsList is List) {
        for (final item in subsList) {
          if (item is Map) {
            final status =
                (item['status'] ?? 'ACTIVE').toString().toUpperCase();
            if (status == 'ACTIVE' ||
                status == 'TRIAL' ||
                status == 'TRIALING') {
              final mod =
                  (item['app_module'] ?? item['module'] ?? item['suite'] ?? '')
                      .toString()
                      .trim()
                      .toUpperCase();
              if (mod.isNotEmpty) resolved.add(mod);
            }
          }
        }
      }

      if (resolved.isNotEmpty) {
        _session.updateSession(
          enabledModules: resolved,
          entitlementsHydrated: true,
        );
        await _session.persistToStorage();
      } else {
        _session.updateSession(entitlementsHydrated: true);
      }
    } catch (_) {
      // Keep cached/default modules when offline
    }
    return _session.enabledModules;
  }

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
