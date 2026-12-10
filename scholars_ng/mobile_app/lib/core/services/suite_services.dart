import '../network/api_client.dart';

/// Central service registry for the Connected Suite backends
/// (`service_users`, `service_campuspro`, `service_classroompro`,
/// `service_resultspro`, and `service_tutorspro`).
class SuiteServices {
  SuiteServices._();
  static final SuiteServices instance = SuiteServices._();

  final UsersService users = UsersService(
    ApiClient(baseUrl: 'https://resultspro-service-users.vercel.app'),
  );
  final CampusService campus = CampusService(
    ApiClient(baseUrl: 'https://resultspro-service-campuspro.vercel.app'),
  );
  final ClassroomService classroom = ClassroomService(
    ApiClient(baseUrl: 'https://resultspro-service-classroompro.vercel.app'),
  );
  final ResultsService results = ResultsService(
    ApiClient(baseUrl: 'https://resultspro-service-resultspro.vercel.app'),
  );
  final TutorsService tutors = TutorsService(
    ApiClient(baseUrl: 'https://resultspro-service-tutorspro.vercel.app'),
  );
  final ExamsService exams = ExamsService(
    ApiClient(baseUrl: 'https://resultspro-service-examspro.vercel.app'),
  );
}

class UsersService {
  final ApiClient _client;
  UsersService(this._client);

  Future<Map<String, dynamic>> login(String email, String password) =>
      _client.post('/api/v1/auth/login', body: {'email': email, 'password': password});

  Future<Map<String, dynamic>> signup(Map<String, dynamic> payload) =>
      _client.post('/api/v1/auth/signup', body: payload);

  Future<Map<String, dynamic>> forgotPassword(String email) =>
      _client.post('/api/v1/auth/forgot-password', body: {'email': email});

  Future<Map<String, dynamic>> getProfile(String userId) =>
      _client.get('/intelligence/profile/$userId');

  Future<Map<String, dynamic>> updateProfile(Map<String, dynamic> payload) =>
      _client.patch('/auth/update-profile', body: payload);

  Future<Map<String, dynamic>> getTenantSubscription(String tenantId) =>
      _client.get('/api/v1/subscriptions/tenant/$tenantId');

  Future<Map<String, dynamic>> getNotifications() =>
      _client.get('/api/v1/notifications');

  Future<Map<String, dynamic>> resolveTenant(String domain) =>
      _client.get('/api/public/tenant/resolve', query: {'domain': domain});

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

  Future<Map<String, dynamic>> submitRollcall(Map<String, dynamic> payload) =>
      _client.post('/v1/campus/attendance/rollcall', body: payload);

  Future<Map<String, dynamic>> getFees() =>
      _client.get('/api/v1/campus/bursary/invoices');

  Future<Map<String, dynamic>> getTransportRoutes() =>
      _client.get('/api/v1/campus/transport/routes');

  Future<Map<String, dynamic>> getMessages() =>
      _client.get('/api/v1/campus/messages');

  Future<Map<String, dynamic>> submitStudentServiceRequest(
    String serviceType,
    Map<String, dynamic> payload,
  ) =>
      _client.post('/api/v1/campus/student/$serviceType', body: payload);

  Future<Map<String, dynamic>> syncExamScores(Map<String, dynamic> payload) =>
      _client.post('/api/v1/campus/exam-scores/sync', body: payload);
}

class ClassroomService {
  final ApiClient _client;
  ClassroomService(this._client);

  Future<Map<String, dynamic>> getManifests() =>
      _client.get('/api/content/manifests');

  Future<Map<String, dynamic>> getSyncStatus() =>
      _client.get('/api/sync/status');
}

class ResultsService {
  final ApiClient _client;
  ResultsService(this._client);

  Future<Map<String, dynamic>> getStudentResults({String? studentId}) =>
      _client.get('/api/v1/results',
          query: {if (studentId != null && studentId.isNotEmpty) 'student_id': studentId});

  Future<Map<String, dynamic>> getBroadsheets() =>
      _client.get('/api/v1/results/broadsheets');

  Future<Map<String, dynamic>> verifyScratchCard({
    required String pin,
    required String studentCode,
    required String termId,
  }) =>
      _client.post('/api/v1/scratch-cards/verify', body: {
        'pin': pin,
        'student_code': studentCode,
        'term_id': termId,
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
      _client.post('/api/v1/tutor/onboarding', body: payload);

  Future<Map<String, dynamic>> createBooking(Map<String, dynamic> payload) =>
      _client.post('/api/student/bookings', body: payload);

  Future<Map<String, dynamic>> getTutorSessions() =>
      _client.get('/api/tutor/sessions');

  Future<Map<String, dynamic>> getTutorEarnings() =>
      _client.get('/api/tutor/earnings');

  Future<Map<String, dynamic>> updateAvailability(Map<String, bool> slots) =>
      _client.post('/api/tutor/availability', body: {'slots': slots});

  Future<Map<String, dynamic>> requestPayout(int amount) =>
      _client.post('/api/tutor/payouts', body: {'amount': amount});

  Future<Map<String, dynamic>> getSchoolTutors() =>
      _client.get('/api/school/tutors');
}

class ExamsService {
  final ApiClient _client;
  ExamsService(this._client);

  Future<Map<String, dynamic>> listExams({String? category}) =>
      _client.get('/api/v1/exams',
          query: {if (category != null && category.isNotEmpty) 'category': category});

  Future<Map<String, dynamic>> getCoinBalance() =>
      _client.get('/api/v1/coins/balance');
}
