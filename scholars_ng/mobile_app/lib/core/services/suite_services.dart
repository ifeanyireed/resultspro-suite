import '../network/api_client.dart';

/// Environment-overridable base URLs for the Connected Suite backends.
class SuiteEndpoints {
  SuiteEndpoints._();

  static const String users = String.fromEnvironment(
    'USERS_API_URL',
    defaultValue: 'https://resultspro-service-users.vercel.app',
  );
  static const String campus = String.fromEnvironment(
    'CAMPUS_API_URL',
    defaultValue: 'https://resultspro-service-campuspro.vercel.app',
  );
  static const String classroom = String.fromEnvironment(
    'CLASSROOM_API_URL',
    defaultValue: 'https://resultspro-service-classroompro.vercel.app',
  );
  static const String results = String.fromEnvironment(
    'RESULTS_API_URL',
    defaultValue: 'https://resultspro-service-resultspro.vercel.app',
  );
  static const String tutors = String.fromEnvironment(
    'TUTORS_API_URL',
    defaultValue: 'https://resultspro-service-tutorspro.vercel.app',
  );
  static const String exams = String.fromEnvironment(
    'EXAMS_API_URL',
    defaultValue: 'https://resultspro-service-examspro.vercel.app',
  );
}

/// Central service registry for the Connected Suite backends
/// (`service_users`, `service_campuspro`, `service_classroompro`,
/// `service_resultspro`, `service_tutorspro`, and `service_examspro`).
class SuiteServices {
  SuiteServices._();
  static final SuiteServices instance = SuiteServices._();

  final UsersService users = UsersService(
    ApiClient(baseUrl: SuiteEndpoints.users),
  );
  final CampusService campus = CampusService(
    ApiClient(baseUrl: SuiteEndpoints.campus),
  );
  final ClassroomService classroom = ClassroomService(
    ApiClient(baseUrl: SuiteEndpoints.classroom),
  );
  final ResultsService results = ResultsService(
    ApiClient(baseUrl: SuiteEndpoints.results),
  );
  final TutorsService tutors = TutorsService(
    ApiClient(baseUrl: SuiteEndpoints.tutors),
  );
  final ExamsService exams = ExamsService(
    ApiClient(baseUrl: SuiteEndpoints.exams),
  );
}

class UsersService {
  final ApiClient _client;
  UsersService(this._client);

  Future<Map<String, dynamic>> login(
    String email,
    String password, {
    String? tenantId,
    String? tenantSlug,
  }) =>
      _client.post('/api/v1/auth/login', body: {
        'email': email,
        'password': password,
        if (tenantId != null && tenantId.isNotEmpty) 'tenant_id': tenantId,
        if (tenantSlug != null && tenantSlug.isNotEmpty)
          'tenant_slug': tenantSlug,
      });

  Future<Map<String, dynamic>> verifyMfaChallenge({
    required String userId,
    required String code,
    required String mfaToken,
  }) =>
      _client.post('/api/v1/auth/mfa/challenge', body: {
        'user_id': userId,
        'code': code,
        'mfa_token': mfaToken,
      });

  Future<Map<String, dynamic>> sendPhoneOtp(String phone) =>
      _client.post('/api/v1/auth/send-phone-otp', body: {'phone': phone});

  Future<Map<String, dynamic>> verifyPhoneOtp({
    required String phone,
    required String code,
  }) =>
      _client.post('/api/v1/auth/verify-phone-otp', body: {
        'phone': phone,
        'code': code,
      });

  Future<Map<String, dynamic>> signup(Map<String, dynamic> payload) =>
      _client.post('/api/v1/auth/signup', body: payload);

  Future<Map<String, dynamic>> verifyEmail(String otp) =>
      _client.post('/api/v1/auth/verify-email', body: {'otp': otp});

  Future<Map<String, dynamic>> createTenant(Map<String, dynamic> payload) =>
      _client.post('/api/v1/tenants', body: payload);

  Future<Map<String, dynamic>> resolveReferralCode(String code) =>
      _client.get('/api/v1/public/referrals/resolve', query: {'code': code.trim()});

  Future<Map<String, dynamic>> assignTenantRole(
    String tenantId, {
    required String userId,
    required String role,
  }) =>
      _client.post('/api/v1/tenants/$tenantId/roles', body: {
        'user_id': userId,
        'role': role,
      });

  Future<Map<String, dynamic>> linkFamilyWard({
    required String parentUserId,
    required String childUserId,
    String relationshipType = 'guardian',
    bool isEmergencyContact = true,
  }) =>
      _client.post('/api/v1/family/relationships', body: {
        'parent_user_id': parentUserId,
        'child_user_id': childUserId,
        'relationship_type': relationshipType,
        'is_emergency_contact': isEmergencyContact,
      });

  Future<Map<String, dynamic>> forgotPassword(String email) =>
      _client.post('/api/v1/auth/forgot-password', body: {'email': email});

  Future<Map<String, dynamic>> getProfile(String userId) =>
      _client.get('/intelligence/profile/$userId');

  Future<Map<String, dynamic>> updateProfile(Map<String, dynamic> payload) =>
      _client.patch('/auth/update-profile', body: payload);

  Future<Map<String, dynamic>> getTenant(String tenantId) =>
      _client.get('/api/v1/tenants/$tenantId');

  Future<Map<String, dynamic>> getOrganisationUsers(String organisationId) =>
      _client.get('/api/v1/users', query: {'organisation_id': organisationId});

  Future<Map<String, dynamic>> getTenantSubscription(String tenantId) =>
      _client.get('/api/v1/subscriptions/tenant/$tenantId');

  Future<Map<String, dynamic>> getNotifications() =>
      _client.get('/api/v1/notifications');

  Future<Map<String, dynamic>> markAllNotificationsRead() =>
      _client.post('/api/v1/notifications/read-all');

  Future<Map<String, dynamic>> getReminders() =>
      _client.get('/api/v1/reminders');

  Future<Map<String, dynamic>> createReminder(Map<String, dynamic> payload) =>
      _client.post('/api/v1/reminders', body: payload);

  Future<Map<String, dynamic>> updateReminder(
    String id,
    Map<String, dynamic> payload,
  ) =>
      _client.patch('/api/v1/reminders/$id', body: payload);

  Future<Map<String, dynamic>> deleteReminder(String id) =>
      _client.delete('/api/v1/reminders/$id');

  Future<Map<String, dynamic>> registerPushToken({
    required String token,
    required String platform,
    String tenantId = '',
    String role = '',
  }) =>
      _client.post('/api/v1/mobile-accounts/push-token', body: {
        'token': token,
        'platform': platform,
        if (tenantId.isNotEmpty) 'tenant_id': tenantId,
        if (role.isNotEmpty) 'role': role,
      });

  Future<Map<String, dynamic>> unregisterPushToken({String token = ''}) =>
      _client.delete('/api/v1/mobile-accounts/push-token',
          query: token.isNotEmpty ? {'token': token} : null);

  Future<Map<String, dynamic>> resolveTenant(String domain) =>
      _client.get('/api/public/tenant/resolve', query: {'domain': domain});

  Future<Map<String, dynamic>> previewMobileInvite(String code) => _client.get(
        '/api/v1/public/mobile-invites/preview',
        query: {'code': code.trim().toUpperCase()},
      );

  Future<Map<String, dynamic>> redeemMobileInvite({
    required String inviteCode,
    String? newPassword,
    String? password,
    String? devicePlatform,
  }) =>
      _client.post('/api/v1/public/mobile-invites/redeem', body: {
        'invite_code': inviteCode.trim().toUpperCase(),
        if (newPassword != null && newPassword.isNotEmpty)
          'new_password': newPassword,
        if (password != null && password.isNotEmpty) 'password': password,
        if (devicePlatform != null && devicePlatform.isNotEmpty)
          'device_platform': devicePlatform,
      });

  Future<Map<String, dynamic>> checkEntitlement({
    required String userId,
    required String tenantId,
    required String appModule,
    String? packId,
  }) =>
      _client.get('/api/v1/subscriptions/entitlements/check', query: {
        'user_id': userId,
        'tenant_id': tenantId,
        'app_module': appModule,
        if (packId != null) 'pack_id': packId,
      });

  Future<Map<String, dynamic>> createCheckoutSession(
          Map<String, dynamic> payload) =>
      _client.post('/api/v1/checkout/sessions', body: payload);

  Future<Map<String, dynamic>> verifyCheckoutSession(String reference) =>
      _client.post('/api/v1/checkout/sessions/$reference/verify');

  Future<Map<String, dynamic>> getAgentDashboard() =>
      _client.get('/api/v1/agent/dashboard');

  Future<Map<String, dynamic>> getAgentPortfolio(String agentId) =>
      _client.get('/api/v1/agents/$agentId/portfolio');

  Future<Map<String, dynamic>> getAgentCommissions(String agentId) =>
      _client.get('/api/v1/agents/$agentId/commissions');

  Future<Map<String, dynamic>> requestAgentPayout(
    String agentId,
    Map<String, dynamic> payload,
  ) =>
      _client.post('/api/v1/agents/$agentId/payout', body: payload);

  Future<Map<String, dynamic>> updateAgentReferralSlug(String slug) =>
      _client.put('/api/v1/agent/referral-code', body: {'referral_slug': slug});

  Future<Map<String, dynamic>> onboardAgent(Map<String, dynamic> payload) =>
      _client.post('/api/v1/public/agents/onboard', body: payload);

  Future<Map<String, dynamic>> createSsoCode() =>
      _client.post('/api/v1/auth/sso-code');

  Future<Map<String, dynamic>> getAccountOverview() =>
      _client.get('/api/v1/account/overview');

  Future<Map<String, dynamic>> updateAccountProfile(
          Map<String, dynamic> payload) =>
      _client.post('/api/v1/auth/update-profile', body: payload);

  Future<Map<String, dynamic>> changePassword({
    required String oldPassword,
    required String newPassword,
  }) =>
      _client.post('/api/v1/auth/change-password', body: {
        'old_password': oldPassword,
        'new_password': newPassword,
      });

  Future<Map<String, dynamic>> changeEmail(String newEmail) =>
      _client.post('/api/v1/auth/change-email', body: {
        'new_email': newEmail,
      });

  Future<Map<String, dynamic>> setupMfa() =>
      _client.post('/api/v1/auth/mfa/setup');

  Future<Map<String, dynamic>> verifyMfa(String code) =>
      _client.post('/api/v1/auth/mfa/verify', body: {'code': code});

  Future<Map<String, dynamic>> disableMfa(String code) =>
      _client.post('/api/v1/auth/mfa/disable', body: {'code': code});

  Future<Map<String, dynamic>> logoutAllDevices() =>
      _client.post('/api/v1/auth/logout-all');

  Future<Map<String, dynamic>> cancelAccountSubscription({
    required String subscriptionId,
    required String source,
    String? password,
    String? mfaCode,
  }) =>
      _client.post('/api/v1/account/subscriptions/cancel', body: {
        'subscription_id': subscriptionId,
        'source': source,
        if (password != null && password.isNotEmpty) 'password': password,
        if (mfaCode != null && mfaCode.isNotEmpty) 'mfa_code': mfaCode,
      });

  Future<Map<String, dynamic>> uploadCampusFeedFile(String filePath) =>
      _client.postMultipart(
        '/api/v1/upload',
        fileField: 'file',
        filePath: filePath,
        fields: const {
          'scope': 'campus_feed',
          'folder': 'uploads/campus-feed',
        },
      );

  Future<Map<String, dynamic>> uploadCampusChatFile(String filePath) =>
      _client.postMultipart(
        '/api/v1/upload',
        fileField: 'file',
        filePath: filePath,
        fields: const {
          'scope': 'campus_chat',
          'folder': 'uploads/campus-chat',
        },
      );
}

class CampusService {
  final ApiClient _client;
  CampusService(this._client);

  Future<Map<String, dynamic>> getStudents({String? search}) =>
      _client.get('/api/v1/campus/classes/arms/students',
          query: {if (search != null && search.isNotEmpty) 'search': search});

  Future<Map<String, dynamic>> getClasses() =>
      _client.get('/api/v1/campus/classes');

  Future<Map<String, dynamic>> getStaff() =>
      _client.get('/api/v1/campus/staff');

  Future<Map<String, dynamic>> getParents() =>
      _client.get('/api/v1/campus/parents');

  Future<Map<String, dynamic>> getTimetable() =>
      _client.get('/api/v1/campus/timetable');

  Future<Map<String, dynamic>> getHomework() =>
      _client.get('/api/v1/campus/homework');

  Future<Map<String, dynamic>> submitRollcall(Map<String, dynamic> payload) =>
      _client.post('/api/v1/campus/attendance/rollcall', body: payload);

  Future<Map<String, dynamic>> getFees() =>
      _client.get('/api/v1/campus/fees');

  Future<Map<String, dynamic>> getTransportRoutes() =>
      _client.get('/api/v1/campus/transport');

  Future<Map<String, dynamic>> getTransportLive({
    String? routeId,
    String? studentId,
  }) =>
      _client.get('/api/v1/campus/transport/live', query: {
        if (routeId != null && routeId.isNotEmpty) 'route_id': routeId,
        if (studentId != null && studentId.isNotEmpty) 'student_id': studentId,
      });

  Future<Map<String, dynamic>> getTransportActivity({
    String? date,
    String? routeId,
    int limit = 30,
  }) =>
      _client.get('/api/v1/campus/transport/activity', query: {
        if (date != null && date.isNotEmpty) 'date': date,
        if (routeId != null && routeId.isNotEmpty) 'route_id': routeId,
        'limit': '$limit',
      });

  Future<Map<String, dynamic>> getTransportRiders({String? routeId}) =>
      _client.get('/api/v1/campus/transport/riders', query: {
        if (routeId != null && routeId.isNotEmpty) 'route_id': routeId,
      });

  Future<Map<String, dynamic>> startTransportTrip(
          Map<String, dynamic> payload) =>
      _client.post('/api/v1/campus/transport/trips/start', body: payload);

  Future<Map<String, dynamic>> endTransportTrip(Map<String, dynamic> payload) =>
      _client.post('/api/v1/campus/transport/trips/end', body: payload);

  Future<Map<String, dynamic>> sendTransportPing(
          Map<String, dynamic> payload) =>
      _client.post('/api/v1/campus/transport/ping', body: payload);

  Future<Map<String, dynamic>> recordTransportBoarding(
          Map<String, dynamic> payload) =>
      _client.post('/api/v1/campus/transport/boarding', body: payload);

  Future<Map<String, dynamic>> getMessages({
    String? scope,
    String? peerId,
    String? peerEmail,
    String? order,
  }) {
    final params = <String>[];
    if (scope != null && scope.isNotEmpty) {
      params.add('scope=${Uri.encodeQueryComponent(scope)}');
    }
    if (peerId != null && peerId.isNotEmpty) {
      params.add('peer_id=${Uri.encodeQueryComponent(peerId)}');
    }
    if (peerEmail != null && peerEmail.isNotEmpty) {
      params.add('peer_email=${Uri.encodeQueryComponent(peerEmail)}');
    }
    if (order != null && order.isNotEmpty) {
      params.add('order=${Uri.encodeQueryComponent(order)}');
    }
    final qs = params.isEmpty ? '' : '?${params.join('&')}';
    return _client.get('/api/v1/campus/messages$qs');
  }

  Future<Map<String, dynamic>> sendMessage(Map<String, dynamic> payload) =>
      _client.post('/api/v1/campus/messages', body: payload);

  Future<Map<String, dynamic>> markMessageThreadRead({
    String? peerId,
    String? peerEmail,
  }) =>
      _client.patch('/api/v1/campus/messages', body: {
        'mark_thread_read': true,
        if (peerId != null && peerId.isNotEmpty) 'peer_id': peerId,
        if (peerEmail != null && peerEmail.isNotEmpty) 'peer_email': peerEmail,
      });

  Future<Map<String, dynamic>> getNotices() =>
      _client.get('/api/v1/campus/notices');

  Future<Map<String, dynamic>> createNotice(Map<String, dynamic> payload) =>
      _client.post('/api/v1/campus/notices', body: payload);

  // ── Campus Social Feed ─────────────────────────────────────────────────────
  Future<Map<String, dynamic>> getFeedPosts({
    String? type,
    bool official = false,
    bool saved = false,
    String? cursor,
    String? query,
    int limit = 20,
    bool includeHidden = false,
  }) =>
      _client.get('/api/v1/campus/feed/posts', query: {
        'limit': '$limit',
        if (type != null && type.isNotEmpty) 'type': type,
        if (official) 'official': 'true',
        if (saved) 'saved': 'true',
        if (cursor != null && cursor.isNotEmpty) 'cursor': cursor,
        if (query != null && query.isNotEmpty) 'q': query,
        if (includeHidden) 'include_hidden': 'true',
      });

  Future<Map<String, dynamic>> getFeedPost(String postId) =>
      _client.get('/api/v1/campus/feed/posts/$postId');

  Future<Map<String, dynamic>> createFeedPost(Map<String, dynamic> payload) =>
      _client.post('/api/v1/campus/feed/posts', body: payload);

  Future<Map<String, dynamic>> updateFeedPost(
    String postId,
    Map<String, dynamic> payload,
  ) =>
      _client.patch('/api/v1/campus/feed/posts/$postId', body: payload);

  Future<Map<String, dynamic>> deleteFeedPost(String postId) =>
      _client.delete('/api/v1/campus/feed/posts/$postId');

  Future<Map<String, dynamic>> setFeedReaction(
    String postId,
    String reactionType,
  ) =>
      _client.put(
        '/api/v1/campus/feed/posts/$postId/reaction',
        body: {'type': reactionType},
      );

  Future<Map<String, dynamic>> setFeedBookmark(
    String postId,
    bool bookmarked,
  ) =>
      bookmarked
          ? _client.post('/api/v1/campus/feed/posts/$postId/bookmark')
          : _client.delete('/api/v1/campus/feed/posts/$postId/bookmark');

  Future<Map<String, dynamic>> getFeedComments(String postId) =>
      _client.get('/api/v1/campus/feed/posts/$postId/comments');

  Future<Map<String, dynamic>> createFeedComment(
    String postId, {
    required String body,
    String? parentCommentId,
  }) =>
      _client.post('/api/v1/campus/feed/posts/$postId/comments', body: {
        'body': body,
        if (parentCommentId != null && parentCommentId.isNotEmpty)
          'parent_comment_id': parentCommentId,
      });

  Future<Map<String, dynamic>> deleteFeedComment(String commentId) =>
      _client.delete('/api/v1/campus/feed/comments/$commentId');

  Future<Map<String, dynamic>> setEventRsvp(String postId, String status) =>
      _client.put(
        '/api/v1/campus/feed/posts/$postId/rsvp',
        body: {'status': status},
      );

  Future<Map<String, dynamic>> voteInPoll(String postId, String optionId) =>
      _client.post(
        '/api/v1/campus/feed/posts/$postId/vote',
        body: {'option_id': optionId},
      );

  Future<Map<String, dynamic>> reportFeedItem({
    required String targetType,
    required String targetId,
    required String reason,
    String? details,
  }) =>
      _client.post('/api/v1/campus/feed/reports', body: {
        'target_type': targetType,
        'target_id': targetId,
        'reason': reason,
        if (details != null && details.isNotEmpty) 'details': details,
      });

  Future<Map<String, dynamic>> getModerationReports() =>
      _client.get('/api/v1/campus/feed/moderation/reports');

  Future<Map<String, dynamic>> submitModerationAction({
    required String targetType,
    required String targetId,
    required String action,
    String? reason,
  }) =>
      _client.post('/api/v1/campus/feed/moderation/action', body: {
        'target_type': targetType,
        'target_id': targetId,
        'action': action,
        if (reason != null && reason.isNotEmpty) 'reason': reason,
      });

  Future<Map<String, dynamic>> getTutors() =>
      _client.get('/api/v1/campus/tutors');

  Future<Map<String, dynamic>> sendSosAlert(Map<String, dynamic> payload) =>
      _client.post('/api/v1/campus/security', body: payload);

  Future<Map<String, dynamic>> submitStudentServiceRequest(
    String serviceType,
    Map<String, dynamic> payload,
  ) =>
      _client.post('/api/v1/campus/student/$serviceType', body: payload);

  Future<Map<String, dynamic>> syncExamScores(Map<String, dynamic> payload) =>
      _client.post('/api/v1/campus/exam-scores/sync', body: payload);

  Future<Map<String, dynamic>> getStudentDashboard({String? studentId}) =>
      _client.get('/api/v1/campus/student/dashboard',
          query: {if (studentId != null && studentId.isNotEmpty) 'student_id': studentId});

  Future<Map<String, dynamic>> getParentDashboard({String? studentId}) =>
      _client.get('/api/v1/campus/parent/dashboard',
          query: {if (studentId != null && studentId.isNotEmpty) 'student_id': studentId});

  Future<Map<String, dynamic>> getCampusSummary() =>
      _client.get('/api/v1/campus/summary');

  Future<Map<String, dynamic>> getAttendanceLogs() =>
      _client.get('/api/v1/campus/attendance/logs');

  Future<Map<String, dynamic>> submitAttendanceClock(Map<String, dynamic> payload) =>
      _client.post('/api/v1/campus/attendance/clock', body: payload);

  Future<Map<String, dynamic>> createHomework(Map<String, dynamic> payload) =>
      _client.post('/api/v1/campus/homework', body: payload);

  Future<Map<String, dynamic>> topUpCafeteriaWallet(Map<String, dynamic> payload) =>
      _client.post('/api/v1/campus/cafeteria', body: payload);

  Future<Map<String, dynamic>> requestHostelExeat(Map<String, dynamic> payload) =>
      _client.post('/api/v1/campus/hostel', body: payload);
}

class ClassroomService {
  final ApiClient _client;
  ClassroomService(this._client);

  Future<Map<String, dynamic>> getDashboardSubjects() =>
      _client.get('/api/dashboard/subjects');

  Future<Map<String, dynamic>> getNotes() =>
      _client.get('/api/notes');

  Future<Map<String, dynamic>> getFlashcards({String? subject}) =>
      _client.get('/api/flashcards', query: {
        if (subject != null && subject.isNotEmpty) 'subject': subject,
      });

  Future<Map<String, dynamic>> reviewFlashcard(Map<String, dynamic> payload) =>
      _client.post('/api/flashcards/review', body: payload);

  Future<Map<String, dynamic>> getQuizzes() =>
      _client.get('/api/quizzes');

  Future<Map<String, dynamic>> getLearningGaps(String studentId) =>
      _client.get('/api/learning-gaps/student/$studentId');

  Future<Map<String, dynamic>> getManifests() =>
      _client.get('/api/content/manifests');

  Future<Map<String, dynamic>> getPackage(String packageId) =>
      _client.get('/api/content/packages/$packageId');

  Future<Map<String, dynamic>> pushSyncOperations(Map<String, dynamic> payload) =>
      _client.post('/api/sync/push', body: payload);

  Future<Map<String, dynamic>> getSyncStatus({String? studentId}) =>
      _client.get('/api/sync/status', query: {
        if (studentId != null && studentId.isNotEmpty) 'student_id': studentId,
      });
}

class ResultsService {
  final ApiClient _client;
  ResultsService(this._client);

  Future<Map<String, dynamic>> getResultInstances() =>
      _client.get('/api/v1/results/instances');

  Future<Map<String, dynamic>> getStudentResult(
          String instanceId, String studentId) =>
      _client.get('/api/v1/results/instances/$instanceId/students/$studentId');

  Future<Map<String, dynamic>> getClassBroadsheet(String instanceId) =>
      _client.get('/api/v1/results/instances/$instanceId/broadsheet');

  Future<Map<String, dynamic>> getInstanceAnalytics(String instanceId) =>
      _client.get('/api/v1/results/instances/$instanceId/analytics');

  Future<Map<String, dynamic>> enterStudentMarks(
          Map<String, dynamic> payload) =>
      _client.post('/api/v1/results/scores', body: payload);

  Future<Map<String, dynamic>> extractMarksheetOcr({
    String? campusId,
    String? className,
    Map<String, dynamic>? payload,
  }) =>
      _client.post(
        '/api/v1/results/ocr/extract',
        query: {
          if (campusId != null && campusId.isNotEmpty) 'campus_id': campusId,
          if (className != null && className.isNotEmpty)
            'class_name': className,
        },
        body: payload,
      );

  Future<Map<String, dynamic>> getStudentResultHistory(String studentId) =>
      _client.get('/api/v1/results/students/$studentId/history');

  Future<Map<String, dynamic>> getStudentResults({
    String? studentId,
    String? instanceId,
  }) async {
    if (instanceId != null &&
        instanceId.isNotEmpty &&
        studentId != null &&
        studentId.isNotEmpty) {
      return getStudentResult(instanceId, studentId);
    }
    final instancesResp = await getResultInstances();
    final raw = instancesResp['instances'] ?? instancesResp['data'];
    if (raw is! List || raw.isEmpty) return <String, dynamic>{};
    final first = raw.first;
    final resolvedInstanceId = first is Map
        ? (first['id'] ?? first['instance_id'] ?? '').toString()
        : '';
    if (resolvedInstanceId.isEmpty || studentId == null || studentId.isEmpty) {
      return instancesResp;
    }
    return getStudentResult(resolvedInstanceId, studentId);
  }

  Future<Map<String, dynamic>> getBroadsheets() async {
    final instancesResp = await getResultInstances();
    final raw = instancesResp['instances'] ?? instancesResp['data'];
    if (raw is! List || raw.isEmpty) return <String, dynamic>{};
    final first = raw.first;
    final instanceId = first is Map
        ? (first['id'] ?? first['instance_id'] ?? '').toString()
        : '';
    if (instanceId.isEmpty) return <String, dynamic>{};
    return getClassBroadsheet(instanceId);
  }

  Future<Map<String, dynamic>> verifyScratchCard({
    required String pin,
    required String studentCode,
    required String termId,
    String? instanceId,
  }) =>
      _client.post('/api/v1/cards/verify', body: {
        'pin': pin,
        'student_id': studentCode,
        'admission_number': studentCode,
        'student_code': studentCode,
        'term_id': termId,
        if (instanceId != null && instanceId.isNotEmpty)
          'instance_id': instanceId,
      });
}

class TutorsService {
  final ApiClient _client;
  TutorsService(this._client);

  Future<Map<String, dynamic>> listTutors({String? subject, String? query}) =>
      _client.get('/api/public/tutors', query: {
        if (subject != null && subject.isNotEmpty) 'subject': subject,
        if (query != null && query.isNotEmpty) 'q': query,
      });

  Future<Map<String, dynamic>> submitOnboarding(Map<String, dynamic> payload) =>
      _client.post('/api/tutor/onboarding', body: payload);

  Future<Map<String, dynamic>> createBooking(Map<String, dynamic> payload) =>
      _client.post('/api/bookings', body: payload);

  Future<Map<String, dynamic>> getTutorSessions() =>
      _client.get('/api/tutor/sessions');

  Future<Map<String, dynamic>> getTutorEarnings() =>
      _client.get('/api/tutor/earnings');

  Future<Map<String, dynamic>> getAvailability() =>
      _client.get('/api/tutor/availability');

  Future<Map<String, dynamic>> updateAvailability(
          List<Map<String, dynamic>> slots) =>
      _client.post('/api/tutor/availability', body: {'slots': slots});

  Future<Map<String, dynamic>> requestPayout({
    required double amount,
    required String bankName,
    required String accountNumber,
    required String accountName,
  }) =>
      _client.post('/api/tutor/payouts', body: {
        'amount': amount,
        'bank_name': bankName,
        'account_number': accountNumber,
        'account_name': accountName,
      });
}

class ExamsService {
  final ApiClient _client;
  ExamsService(this._client);

  Future<Map<String, dynamic>> listExams({String? category, bool battleReady = false}) =>
      _client.get('/api/exams', query: {
        if (category != null && category.isNotEmpty) 'category': category,
        if (battleReady) 'battleReady': 'true',
      });

  Future<Map<String, dynamic>> getExamSubjects(String examId) =>
      _client.get('/api/exams/$examId/subjects');

  Future<Map<String, dynamic>> getExamSyllabus(String examId) =>
      _client.get('/api/exams/$examId/syllabus');

  Future<Map<String, dynamic>> getSubjectYears(String subjectId) =>
      _client.get('/api/exams/subjects/$subjectId/years');

  Future<Map<String, dynamic>> getSubjectTopics(String subjectId) =>
      _client.get('/api/exams/subjects/$subjectId/topics');

  Future<Map<String, dynamic>> getAvailableQuestionTypes({
    String? topicId,
    String? subjectId,
    int? year,
  }) =>
      _client.get('/api/quiz/available-types', query: {
        if (topicId != null && topicId.isNotEmpty) 'topicId': topicId,
        if (subjectId != null && subjectId.isNotEmpty) 'subjectId': subjectId,
        if (year != null) 'year': '$year',
      });

  Future<Map<String, dynamic>> getSubjectQuestions(
    String subjectId, {
    int? year,
    String? type,
    int limit = 20,
  }) =>
      _client.get('/api/exams/subjects/$subjectId/questions', query: {
        'limit': limit <= 0 ? 'all' : '$limit',
        if (year != null) 'year': '$year',
        if (type != null && type.isNotEmpty) 'type': type,
      });

  Future<Map<String, dynamic>> getTopicQuestions(
    String topicId, {
    String? type,
    int limit = 20,
  }) =>
      _client.get('/api/quiz/topics/$topicId/questions', query: {
        'limit': limit <= 0 ? 'all' : '$limit',
        if (type != null && type.isNotEmpty) 'type': type,
      });

  Future<Map<String, dynamic>> getCoinBalance() =>
      _client.get('/api/user/dashboard');

  Future<Map<String, dynamic>> startExamSession(Map<String, dynamic> payload) =>
      _client.post('/api/exams/session/start', body: payload);

  Future<Map<String, dynamic>> getSessionTimer(String sessionId) =>
      _client.get('/api/exams/session/$sessionId/timer');

  Future<Map<String, dynamic>> submitExamSession(
          String sessionId, Map<String, dynamic> payload) =>
      _client.post('/api/exams/session/$sessionId/submit', body: payload);

  Future<Map<String, dynamic>> submitQuizAnswer({
    required String questionId,
    String? selectedOptionId,
    String? textAnswer,
    required int timeTakenMs,
    required String sessionId,
  }) =>
      _client.post('/api/quiz/submit', body: {
        'questionId': questionId,
        if (selectedOptionId != null && selectedOptionId.isNotEmpty)
          'selectedOptionId': selectedOptionId,
        if (textAnswer != null && textAnswer.isNotEmpty)
          'textAnswer': textAnswer,
        'timeTakenMs': timeTakenMs,
        'sessionId': sessionId,
      });

  Future<Map<String, dynamic>> getQuizHint({
    required String questionId,
    List<String> excludedIds = const [],
  }) =>
      _client.post('/api/quiz/hint', body: {
        'questionId': questionId,
        'excludedIds': excludedIds,
      });

  Future<Map<String, dynamic>> getStudyAssistantDashboard() =>
      _client.get('/api/study-assistant/dashboard');

  Future<Map<String, dynamic>> sendStudyAssistantMessage({
    required String message,
    String? sessionId,
    String? topicId,
  }) =>
      _client.post('/api/study-assistant/chat', body: {
        'message': message,
        if (sessionId != null && sessionId.isNotEmpty) 'sessionId': sessionId,
        if (topicId != null && topicId.isNotEmpty) 'topicId': topicId,
      });

  Future<Map<String, dynamic>> getStudySessionMessages(String sessionId) =>
      _client.get('/api/study-assistant/sessions/$sessionId/messages');

  Future<Map<String, dynamic>> getAnalytics() =>
      _client.get('/api/user/analytics');

  Future<Map<String, dynamic>> getLeaderboard({String type = 'elo'}) =>
      _client.get('/api/user/leaderboard', query: {'type': type});

  Future<Map<String, dynamic>> getRank() =>
      _client.get('/api/user/rank');

  Future<Map<String, dynamic>> getCoinHistory() =>
      _client.get('/api/user/coin-history');

  // ── Phase 2: Battle Arena, Tournaments & Live Quiz Rooms ────────────────────
  Future<Map<String, dynamic>> getActiveBattles() =>
      _client.get('/api/battles/active');

  Future<Map<String, dynamic>> getBattleHistory() =>
      _client.get('/api/battles/history');

  Future<Map<String, dynamic>> listBattleReadyExams() =>
      _client.get('/api/exams', query: {'battleReady': 'true'});

  Future<Map<String, dynamic>> getBattleById(String battleIdOrCode) =>
      _client.get('/api/battles/$battleIdOrCode');

  Future<Map<String, dynamic>> createBotBattle({
    required int subjectId,
    int stake = 10,
  }) =>
      _client.post(
        '/api/battles/create-bot',
        body: {'subjectId': subjectId, 'stake': stake},
      );

  Future<Map<String, dynamic>> joinBattleQueue({
    required int subjectId,
    int stake = 10,
  }) =>
      _client.post(
        '/api/battles/queue',
        body: {'subjectId': subjectId, 'stake': stake},
      );

  Future<Map<String, dynamic>> createBattle(Map<String, dynamic> payload) =>
      _client.post('/api/battles/create', body: payload);

  Future<Map<String, dynamic>> joinBattle(String battleIdOrCode) =>
      _client.post('/api/battles/join/$battleIdOrCode');

  Future<Map<String, dynamic>> startBattle(String battleId) =>
      _client.post('/api/battles/$battleId/start');

  Future<Map<String, dynamic>> leaveBattle(String battleId) =>
      _client.post('/api/battles/$battleId/leave');

  Future<Map<String, dynamic>> submitBattleScore({
    required String battleId,
    required int score,
    int botScore = 0,
  }) =>
      _client.post(
        '/api/battles/submit-score',
        body: {'battleId': battleId, 'score': score, 'botScore': botScore},
      );

  Future<Map<String, dynamic>> getCurrentTournament() =>
      _client.get('/api/tournaments/current');

  Future<Map<String, dynamic>> registerForTournament(String tournamentId) =>
      _client.post('/api/battles/tournament/register/$tournamentId');

  Future<Map<String, dynamic>> getTournamentRankings(String tournamentId) =>
      _client.get('/api/tournaments/$tournamentId/rankings');

  Future<Map<String, dynamic>> getActiveLiveRooms() =>
      _client.get('/api/live/active');

  Future<Map<String, dynamic>> joinLiveRoom(String roomId) =>
      _client.post('/api/live/join/$roomId');
}
