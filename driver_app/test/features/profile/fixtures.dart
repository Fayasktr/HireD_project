import 'package:driver_app/features/home/domain/entities/document_checklist_status.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_document_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_vehicle_capabilities.dart';
import 'package:driver_app/features/onboardings/domain/entities/fuel_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/gear_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/vehicle_type.dart';
import 'package:driver_app/features/profile/domain/entities/bank_rejected_field.dart';
import 'package:driver_app/features/profile/domain/entities/bank_verification_status.dart';
import 'package:driver_app/features/profile/domain/entities/driver_account_status.dart';
import 'package:driver_app/features/profile/domain/entities/driver_bank_details.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document_side.dart';
import 'package:driver_app/features/profile/domain/entities/driver_personal_info.dart';
import 'package:driver_app/features/profile/domain/entities/driver_type.dart';
import 'package:driver_app/features/profile/domain/entities/driver_vehicle_profile.dart';
import 'package:driver_app/features/profile/domain/entities/preferred_location.dart';
import 'package:driver_app/features/profile/domain/entities/profile_vehicle.dart';

DriverPersonalInfo samplePersonalInfo({
  String? email = 'anjali@example.com',
  bool emailVerified = false,
  DriverAccountStatus status = DriverAccountStatus.active,
  DriverType driverType = DriverType.commission,
}) {
  return DriverPersonalInfo(
    id: '1d52b7b5-4595-47b2-a31d-4b53f2503e89',
    driverCode: 'DRV-1001',
    fullName: 'Anjali Nair',
    email: email,
    emailVerified: emailVerified,
    phone: '+919876543210',
    status: status,
    driverType: driverType,
    createdAt: DateTime.utc(2026, 10, 1, 8),
    updatedAt: DateTime.utc(2026, 10, 18, 9, 30),
  );
}

DriverVehicleProfile sampleVehicleProfile({
  bool nullFields = false,
}) {
  if (nullFields) {
    return const DriverVehicleProfile(
      location: PreferredLocation(),
      vehicle: ProfileVehicle(),
    );
  }
  return const DriverVehicleProfile(
    location: PreferredLocation(
      zone: 'Kochi',
      regionId: '22222222-2222-4222-8222-222222222222',
      regionIds: ['22222222-2222-4222-8222-222222222222'],
      pincode: '682001',
      locality: 'Kakkanad',
    ),
    vehicle: ProfileVehicle(
      vehicleType: VehicleType.car,
      vehicleNumber: 'KL-07-AB-1234',
      vehicleModel: 'Toyota Innova Crysta',
    ),
  );
}

DriverVehicleCapabilities sampleVehicleCapabilities({
  bool empty = false,
}) {
  if (empty) {
    return const DriverVehicleCapabilities(
      vehicleTypes: {},
      fuelTypes: {},
      gearTypes: {},
    );
  }
  return const DriverVehicleCapabilities(
    vehicleTypes: {VehicleType.car, VehicleType.van},
    fuelTypes: {FuelType.electric, FuelType.fuel},
    gearTypes: {GearType.manual},
  );
}

DriverBankDetails sampleBankDetails({
  bool nullPassbook = false,
  BankVerificationStatus verificationStatus = BankVerificationStatus.unknown,
  List<BankRejectedField> rejectedFields = const [],
  String? rejectionReason,
  Map<BankRejectedField, String> fieldRejectionReasons = const {},
  String? passbookStatus,
}) {
  return DriverBankDetails(
    accountHolderName: 'Ravi Kumar',
    accountNumberMasked: 'XXXXXXXX9012',
    ifscCode: 'SBIN0001234',
    passbookImageUrl: nullPassbook
        ? null
        : 'https://signed.example/passbook.jpg',
    verificationStatus: verificationStatus,
    rejectedFields: rejectedFields,
    rejectionReason: rejectionReason,
    fieldRejectionReasons: fieldRejectionReasons,
    passbookStatus: passbookStatus,
  );
}

List<DriverDocument> sampleDocuments() {
  return [
    DriverDocument(
      documentType: DriverDocumentType.pan,
      side: DriverDocumentSide.single,
      status: DocumentChecklistStatus.approved,
      originalFileName: 'pan-card.pdf',
      contentType: 'application/pdf',
      sizeBytes: 123456,
      submittedAt: DateTime.utc(2026, 10, 5, 10),
      reviewedAt: DateTime.utc(2026, 10, 6, 10),
      viewUrl: 'https://signed.example/pan',
      viewUrlExpiresAt: DateTime.utc(2099, 1, 1),
    ),
    const DriverDocument(
      documentType: DriverDocumentType.aadhaar,
      side: DriverDocumentSide.front,
      status: DocumentChecklistStatus.missing,
    ),
    const DriverDocument(
      documentType: DriverDocumentType.aadhaar,
      side: DriverDocumentSide.back,
      status: DocumentChecklistStatus.missing,
    ),
    const DriverDocument(
      documentType: DriverDocumentType.pcc,
      side: DriverDocumentSide.single,
      status: DocumentChecklistStatus.rejected,
      rejectionReason: 'Blurry image',
    ),
    const DriverDocument(
      documentType: DriverDocumentType.drivingLicence,
      side: DriverDocumentSide.front,
      status: DocumentChecklistStatus.pendingReview,
      viewUrl: 'https://signed.example/dl-front',
    ),
    const DriverDocument(
      documentType: DriverDocumentType.drivingLicence,
      side: DriverDocumentSide.back,
      status: DocumentChecklistStatus.uploaded,
      viewUrl: 'https://signed.example/dl-back',
    ),
  ];
}
