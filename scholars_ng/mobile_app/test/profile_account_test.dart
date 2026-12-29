import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:school_hub_flutter/core/network/api_client.dart';
import 'package:school_hub_flutter/core/services/suite_services.dart';
import 'package:school_hub_flutter/core/session/session_context.dart';
import 'package:school_hub_flutter/core/widgets/user_avatar.dart';
import 'package:school_hub_flutter/features/profile/presentation/pages/profile_page.dart';

void main() {
  group('UserAvatar & character assets', () {
    test('matchLocalCharacterAvatarAsset resolves Cloudinary character URLs', () {
      expect(
        matchLocalCharacterAvatarAsset(
          'https://res.cloudinary.com/qsdwzejd/image/upload/f_auto,q_auto/v1798328300/puzzlepro/assets/images/character7.jpg',
        ),
        'assets/avatars/character7.jpg',
      );
      expect(
        matchLocalCharacterAvatarAsset('/avatars/character20.jpg?v=1'),
        'assets/avatars/character20.jpg',
      );
      expect(
        matchLocalCharacterAvatarAsset('https://example.com/photo.png'),
        isNull,
      );
      expect(kDefaultCharacterAvatarUrls.length, 20);
    });
  });

  group('UsersService account portal routes', () {
    test('dispatches expected paths and payloads', () async {
      final calls = <String>[];
      final mockHttp = MockClient((req) async {
        calls.add('${req.method} ${req.url.path}');
        return http.Response(jsonEncode({'success': true}), 200);
      });
      final users = UsersService(
        ApiClient(
          baseUrl: 'https://users.test',
          httpClient: mockHttp,
        ),
      );

      await users.updateAccountProfile({'full_name': 'Ada Lovelace'});
      await users.changePassword(oldPassword: 'old', newPassword: 'new');
      await users.changeEmail('ada@scholars.ng');
      await users.setupMfa();
      await users.verifyMfa('123456');
      await users.disableMfa('654321');
      await users.logoutAllDevices();
      await users.cancelAccountSubscription(
        subscriptionId: 'sub_1',
        source: 'stripe',
        password: 'secret',
      );

      expect(calls, [
        'POST /api/v1/auth/update-profile',
        'POST /api/v1/auth/change-password',
        'POST /api/v1/auth/change-email',
        'POST /api/v1/auth/mfa/setup',
        'POST /api/v1/auth/mfa/verify',
        'POST /api/v1/auth/mfa/disable',
        'POST /api/v1/auth/logout-all',
        'POST /api/v1/account/subscriptions/cancel',
      ]);
    });
  });

  group('ProfilePage 4-tab account portal', () {
    setUp(() {
      SessionContext.instance.updateSession(
        userId: 'usr-100',
        fullName: 'Ada Student',
        email: 'ada@scholars.ng',
        role: SuiteRole.student,
        accessToken: 'tok-test',
        tenantId: 'ten-1',
        tenantSlug: 'bright-stars',
      );
    });

    UsersService buildMockUsersService() {
      final mockHttp = MockClient((req) async {
        if (req.url.path == '/api/v1/account/overview') {
          return http.Response(
            jsonEncode({
              'success': true,
              'profile': {
                'id': 'usr-100',
                'full_name': 'Ada Student',
                'email': 'ada@scholars.ng',
                'phone': '+2348012345678',
                'sex': 'Female',
                'date_of_birth': '2006-05-14',
                'address': '12 Victoria Island, Lagos',
                'avatar_url': kDefaultCharacterAvatarUrls[2],
                'mfa_enabled': false,
                'referral_code': 'ADA-REF-99',
                'coin_balance': 420,
              },
              'workspaces': [
                {
                  'tenant_id': 'ten-1',
                  'tenant_name': 'Bright Stars Academy',
                  'slug': 'bright-stars',
                  'subscription_tier': 'PRO',
                  'role': 'Student',
                },
              ],
              'subscriptions': [
                {
                  'id': 'sub-99',
                  'source': 'tenant_sub',
                  'app_module': 'EXAMSPRO',
                  'plan_name': 'JAMB + WAEC Pro',
                  'status': 'active',
                  'billing_cycle': 'annual',
                  'price': '₦12,000',
                  'renewal_or_expiry_at': '2027-01-01T00:00:00Z',
                  'tenant_name': 'Bright Stars Academy',
                  'can_cancel': true,
                },
              ],
              'payments': [
                {
                  'id': 'pay-1',
                  'reference': 'REF-TXN-2026',
                  'app_module': 'EXAMSPRO',
                  'payment_type': 'subscription',
                  'provider': 'paystack',
                  'status': 'paid',
                  'base_amount_kobo': 1200000,
                  'discount_kobo': 0,
                  'vat_kobo': 0,
                  'gateway_fee_kobo': 0,
                  'total_amount_kobo': 1200000,
                  'paid_at': '2026-06-15T10:00:00Z',
                },
              ],
              'wallet': {
                'available_balance_ngn': 4500,
                'total_earned_ngn': 8000,
                'total_withdrawn_ngn': 3500,
                'coin_balance': 420,
              },
            }),
            200,
            headers: {'content-type': 'application/json; charset=utf-8'},
          );
        }
        return http.Response(jsonEncode({'success': true}), 200);
      });

      return UsersService(
        ApiClient(
          baseUrl: 'https://users.test',
          httpClient: mockHttp,
        ),
      );
    }

    testWidgets(
      'renders all 4 tabs, avatar picker, security, subscriptions, and payments',
      (tester) async {
        await tester.pumpWidget(
          MaterialApp(
            home: ProfilePage(
              role: 'Student',
              usersService: buildMockUsersService(),
            ),
          ),
        );
        await tester.pumpAndSettle();

        // 4 tabs present
        expect(find.text('Profile'), findsOneWidget);
        expect(find.text('Security'), findsOneWidget);
        expect(find.text('Subscriptions'), findsOneWidget);
        expect(find.text('Payments'), findsOneWidget);

        // Profile tab hydrated
        expect(find.text('Personal Information'), findsOneWidget);
        expect(find.text('Ada Student'), findsWidgets);
        expect(find.text('420 Coins'), findsOneWidget);

        // Open 20-character avatar picker modal
        await tester.tap(find.text('Change Avatar'));
        await tester.pumpAndSettle();
        expect(find.text('Choose Character Avatar'), findsOneWidget);
        await tester.tap(find.byIcon(Icons.close_rounded));
        await tester.pumpAndSettle();

        // Switch to Security tab
        await tester.tap(find.text('Security'));
        await tester.pumpAndSettle();
        expect(find.text('Two-Factor Authentication (TOTP MFA)'), findsOneWidget);
        expect(find.text('Change Password'), findsOneWidget);
        expect(find.text('Log Out All Devices'), findsOneWidget);

        // Switch to Subscriptions tab
        await tester.tap(find.text('Subscriptions'));
        await tester.pumpAndSettle();
        expect(find.text('JAMB + WAEC Pro'), findsOneWidget);
        expect(find.text('Cancel Subscription'), findsOneWidget);

        // Switch to Payments tab
        await tester.tap(find.text('Payments'));
        await tester.pumpAndSettle();
        expect(find.text('Referral Wallet & Coins'), findsOneWidget);
        expect(find.text('₦4500.00'), findsOneWidget);
        expect(find.text('EXAMSPRO · subscription'), findsOneWidget);
      },
    );
  });
}
