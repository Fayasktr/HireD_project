import 'package:driver_app/features/onboardings/data/models/driver_residential_address_model.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_residential_address.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('DriverResidentialAddressModel', () {
    test('parses enveloped success payload', () {
      final model = DriverResidentialAddressModel.fromJson({
        'status': 'success',
        'data': {
          'sameAsPermanent': false,
          'permanent': {
            'houseName': 'Rose Villa, Flat 2B',
            'addressLine': 'MG Road, Kakkanad',
            'district': 'Ernakulam',
            'state': 'Kerala',
            'pinCode': '682030',
          },
          'current': {
            'houseName': 'Green Nest',
            'addressLine': 'Infopark Phase 1',
            'district': 'Ernakulam',
            'state': 'Kerala',
            'pinCode': '682042',
          },
          'updatedAt': '2026-11-27T14:30:00.000Z',
        },
      });

      final entity = model.entity;
      expect(entity.sameAsPermanent, isFalse);
      expect(entity.permanent.houseName, 'Rose Villa, Flat 2B');
      expect(entity.permanent.pinCode, '682030');
      expect(entity.current.houseName, 'Green Nest');
      expect(entity.current.pinCode, '682042');
      expect(entity.updatedAt?.toUtc().toIso8601String(),
          '2026-11-27T14:30:00.000Z');
    });

    test('toUpsertJson omits current when sameAsPermanent is true', () {
      const address = DriverResidentialAddress(
        sameAsPermanent: true,
        permanent: ResidentialAddressFields(
          houseName: 'Rose Villa',
          addressLine: 'MG Road',
          district: 'Ernakulam',
          state: 'Kerala',
          pinCode: '682030',
        ),
        current: ResidentialAddressFields(
          houseName: 'Rose Villa',
          addressLine: 'MG Road',
          district: 'Ernakulam',
          state: 'Kerala',
          pinCode: '682030',
        ),
      );

      final json = address.toUpsertJson();
      expect(json['sameAsPermanent'], isTrue);
      expect(json.containsKey('current'), isFalse);
      expect((json['permanent'] as Map)['pinCode'], '682030');
    });

    test('toUpsertJson includes current when addresses differ', () {
      const address = DriverResidentialAddress(
        sameAsPermanent: false,
        permanent: ResidentialAddressFields(
          houseName: 'A',
          addressLine: 'B',
          district: 'C',
          state: 'D',
          pinCode: '680001',
        ),
        current: ResidentialAddressFields(
          houseName: 'X',
          addressLine: 'Y',
          district: 'Z',
          state: 'D',
          pinCode: '682030',
        ),
      );

      final json = address.toUpsertJson();
      expect(json['sameAsPermanent'], isFalse);
      expect((json['current'] as Map)['houseName'], 'X');
    });
  });
}
