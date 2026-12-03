import 'package:driver_app/features/home/domain/entities/document_checklist_item.dart';
import 'package:driver_app/features/home/domain/entities/document_checklist_status.dart';
import 'package:driver_app/features/home/domain/entities/onboarding_driver_status.dart';
import 'package:driver_app/features/home/domain/entities/onboarding_status.dart';
import 'package:driver_app/features/home/domain/entities/onboarding_summary_status.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_document_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/operating_location.dart';
import 'package:driver_app/features/onboardings/domain/entities/vehicle_details.dart';
import 'package:driver_app/features/onboardings/domain/entities/vehicle_type.dart';

class OnboardingStatusModel {
  const OnboardingStatusModel({required this.entity});

  final OnboardingStatus entity;

  factory OnboardingStatusModel.fromJson(Map<String, dynamic> json) {
    final data = json['data'] as Map<String, dynamic>? ?? json;
    final docsJson = data['documents'] as List<dynamic>? ?? const [];
    final locationJson = data['location'] as Map<String, dynamic>?;
    final vehicleJson = data['vehicle'] as Map<String, dynamic>?;

    final topLevelStatus = json['status'] as String?;
    final dataStatus = data['status'] as String?;

    return OnboardingStatusModel(
      entity: OnboardingStatus(
        driverId: data['driverId'] as String? ?? '',
        name: data['name'] as String?,
        summaryStatus: OnboardingSummaryStatus.fromApi(topLevelStatus),
        message: json['message'] as String?,
        status: OnboardingDriverStatus.fromApi(dataStatus ?? topLevelStatus),
        nextStep: data['nextStep'] as String?,
        location: locationJson == null
            ? null
            : OperatingLocation(
                zone: locationJson['zone'] as String? ?? '',
                pincode: locationJson['pincode'] as String? ?? '',
                locality: locationJson['locality'] as String?,
              ),
            vehicle: vehicleJson == null
            ? null
            : VehicleDetails(
                vehicleType: _parseVehicleType(
                  vehicleJson['vehicleType'] as String?,
                ),
                vehicleNumber: vehicleJson['vehicleNumber'] as String? ?? '',
                vehicleModel: vehicleJson['vehicleModel'] as String?,
              ),
        addressCompleted: data['addressCompleted'] as bool? ?? false,
        documents: docsJson
            .whereType<Map<String, dynamic>>()
            .map(_parseDocument)
            .toList(),
        accessToken: data['accessToken'] as String?,
        refreshToken: data['refreshToken'] as String?,
      ),
    );
  }

  static DocumentChecklistItem _parseDocument(Map<String, dynamic> json) {
    final typeRaw = (json['documentType'] as String? ?? '').toUpperCase();
    final type = DriverDocumentType.values.firstWhere(
      (t) => t.apiValue == typeRaw,
      orElse: () => DriverDocumentType.pcc,
    );
    final submittedAtRaw = json['submittedAt'] as String?;

    return DocumentChecklistItem(
      documentType: type,
      side: json['side'] as String? ?? 'SINGLE',
      status: DocumentChecklistStatus.fromApi(
        json['status'] as String? ?? 'MISSING',
      ),
      originalFileName: json['originalFileName'] as String?,
      submittedAt: submittedAtRaw == null || submittedAtRaw.isEmpty
          ? null
          : DateTime.tryParse(submittedAtRaw),
      rejectionReason: json['rejectionReason'] as String?,
    );
  }

  static VehicleType _parseVehicleType(String? raw) {
    final value = (raw ?? '').toUpperCase();
    // Legacy body-style values map onto the new business categories.
    switch (value) {
      case 'HATCHBACK':
      case 'SEDAN':
      case 'SUV_XL':
      case 'LUXURY':
      case 'CAR':
        return VehicleType.car;
      case 'PICKUP':
        return VehicleType.pickup;
      case 'VAN':
        return VehicleType.van;
      case 'TRAVELLER':
        return VehicleType.traveller;
      case 'LORRY':
      case 'TRUCK':
        return VehicleType.lorry;
      case 'BUS':
        return VehicleType.bus;
      default:
        return VehicleType.values.firstWhere(
          (t) => t.apiValue == value,
          orElse: () => VehicleType.car,
        );
    }
  }
}
