import 'dart:async';

import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/data/datasources/office_zones_datasource.dart';
import 'package:driver_app/features/onboardings/di/onboarding_injector.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_vehicle_capabilities.dart';
import 'package:driver_app/features/onboardings/domain/entities/fuel_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/gear_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/hired_office_zone.dart';
import 'package:driver_app/features/onboardings/domain/entities/vehicle_type.dart';
import 'package:driver_app/features/profile/domain/entities/driver_vehicle_profile.dart';
import 'package:driver_app/features/profile/domain/entities/preferred_location.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_vehicle_capabilities.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_vehicle_profile.dart';
import 'package:driver_app/features/profile/domain/usecases/update_driver_location.dart';
import 'package:driver_app/features/profile/domain/usecases/update_driver_vehicle_capabilities.dart';
import 'package:driver_app/features/profile/presentation/controllers/profile_load_phase.dart';
import 'package:flutter/foundation.dart';

/// Screen state for Profile → Vehicle details (location + capabilities).
class VehicleProfileController extends ChangeNotifier {
  VehicleProfileController({
    required GetDriverVehicleProfile getVehicleProfile,
    required GetDriverVehicleCapabilities getVehicleCapabilities,
    required UpdateDriverVehicleCapabilities updateVehicleCapabilities,
    required UpdateDriverLocation updateLocation,
    this.canEdit = true,
    OfficeZonesDataSource? officeZonesDataSource,
    // ignore: prefer_initializing_formals
  })  : _getVehicleProfile = getVehicleProfile,
        // ignore: prefer_initializing_formals
        _getVehicleCapabilities = getVehicleCapabilities,
        // ignore: prefer_initializing_formals
        _updateVehicleCapabilities = updateVehicleCapabilities,
        // ignore: prefer_initializing_formals
        _updateLocation = updateLocation,
        _officeZonesDataSource = officeZonesDataSource ??
            OnboardingInjector.createOfficeZonesDataSource();

  final GetDriverVehicleProfile _getVehicleProfile;
  final GetDriverVehicleCapabilities _getVehicleCapabilities;
  final UpdateDriverVehicleCapabilities _updateVehicleCapabilities;
  final UpdateDriverLocation _updateLocation;
  final OfficeZonesDataSource _officeZonesDataSource;

  /// When false (e.g. PENDING_REVIEW), hide save actions.
  final bool canEdit;

  ProfileLoadPhase _phase = ProfileLoadPhase.initial;
  String? _errorMessage;
  int _requestSerial = 0;

  List<HiredOfficeZone> _zones = const [];
  List<HiredOfficeZone> _selectedZones = const [];
  final Set<VehicleType> _vehicleTypes = {};
  final Set<FuelType> _fuelTypes = {};
  final Set<GearType> _gearTypes = {};
  bool _isSaving = false;
  bool _zonesLoadFailed = false;

  ProfileLoadPhase get phase => _phase;
  String? get errorMessage => _errorMessage;
  List<HiredOfficeZone> get zones => _zones;
  List<HiredOfficeZone> get selectedZones =>
      List.unmodifiable(_selectedZones);
  HiredOfficeZone? get selectedZone =>
      _selectedZones.isEmpty ? null : _selectedZones.first;
  Set<VehicleType> get vehicleTypes => Set.unmodifiable(_vehicleTypes);
  Set<FuelType> get fuelTypes => Set.unmodifiable(_fuelTypes);
  Set<GearType> get gearTypes => Set.unmodifiable(_gearTypes);
  bool get isSaving => _isSaving;
  bool get zonesLoadFailed => _zonesLoadFailed;

  DriverVehicleCapabilities get capabilities => DriverVehicleCapabilities(
        vehicleTypes: Set.unmodifiable(_vehicleTypes),
        fuelTypes: Set.unmodifiable(_fuelTypes),
        gearTypes: Set.unmodifiable(_gearTypes),
      );

  bool get canSave =>
      canEdit &&
      !_isSaving &&
      _phase == ProfileLoadPhase.loaded &&
      _selectedZones.isNotEmpty &&
      capabilities.isComplete;

  Future<void> load() {
    final serial = ++_requestSerial;
    _phase = ProfileLoadPhase.loading;
    _errorMessage = null;
    _zonesLoadFailed = false;
    notifyListeners();

    final done = Completer<void>();
    scheduleMicrotask(() async {
      if (serial != _requestSerial) {
        if (!done.isCompleted) done.complete();
        return;
      }

      List<HiredOfficeZone> zones;
      var zonesFailed = false;
      try {
        zones = await _officeZonesDataSource.getOfficeZones();
      } catch (_) {
        zones = const [];
        zonesFailed = true;
      }
      if (serial != _requestSerial) {
        if (!done.isCompleted) done.complete();
        return;
      }

      final profileResult = await _getVehicleProfile();
      if (serial != _requestSerial) {
        if (!done.isCompleted) done.complete();
        return;
      }

      final capabilitiesResult = await _getVehicleCapabilities();
      if (serial != _requestSerial) {
        if (!done.isCompleted) done.complete();
        return;
      }

      Failure? failure;
      DriverVehicleProfile? profile;
      DriverVehicleCapabilities? caps;

      profileResult.fold((f) => failure = f, (p) => profile = p);
      if (failure == null) {
        capabilitiesResult.fold((f) => failure = f, (c) => caps = c);
      }

      if (failure != null || profile == null || caps == null) {
        _phase = _mapFailure(failure ?? const ServerFailure());
        _errorMessage = failure?.message;
        notifyListeners();
        if (!done.isCompleted) done.complete();
        return;
      }

      _zones = zones;
      _zonesLoadFailed = zonesFailed || zones.isEmpty;
      _selectedZones = _matchZones(zones, profile!.location);
      _vehicleTypes
        ..clear()
        ..addAll(caps!.vehicleTypes);
      _fuelTypes
        ..clear()
        ..addAll(caps!.fuelTypes);
      _gearTypes
        ..clear()
        ..addAll(caps!.gearTypes);
      if (!_vehicleTypes.contains(VehicleType.car)) {
        _fuelTypes.clear();
        _gearTypes.clear();
      }

      _phase = ProfileLoadPhase.loaded;
      _errorMessage = null;
      notifyListeners();
      if (!done.isCompleted) done.complete();
    });
    return done.future;
  }

  Future<void> retry() => load();

  Future<void> refresh() => load();

  void selectZones(List<HiredOfficeZone> zones) {
    _selectedZones = List.unmodifiable(zones);
    notifyListeners();
  }

  /// Kept for single-zone call sites; replaces the full selection.
  void selectZone(HiredOfficeZone zone) {
    selectZones([zone]);
  }

  void toggleVehicleType(VehicleType type) {
    if (!_vehicleTypes.add(type)) {
      _vehicleTypes.remove(type);
    }
    if (!_vehicleTypes.contains(VehicleType.car)) {
      _fuelTypes.clear();
      _gearTypes.clear();
    }
    notifyListeners();
  }

  void toggleFuelType(FuelType type) {
    if (!_fuelTypes.add(type)) {
      _fuelTypes.remove(type);
    }
    notifyListeners();
  }

  void toggleGearType(GearType type) {
    if (!_gearTypes.add(type)) {
      _gearTypes.remove(type);
    }
    notifyListeners();
  }

  /// Persists location then vehicle capabilities.
  ///
  /// Returns `null` on success, otherwise an error message for the snackbar.
  Future<String?> save() async {
    if (!canEdit) {
      return 'Details cannot be changed while your account is under review.';
    }
    if (!canSave) return 'Please complete all required fields before saving.';

    final primary = _selectedZones.first;
    _isSaving = true;
    notifyListeners();

    final locationResult = await _updateLocation(
      zone: primary.name,
      regionId: primary.id,
      regionIds: _selectedZones.map((zone) => zone.id).toList(),
    );
    final locationError = locationResult.fold((f) => f.message, (_) => null);
    if (locationError != null) {
      _isSaving = false;
      notifyListeners();
      return locationError;
    }

    final capabilitiesResult = await _updateVehicleCapabilities(capabilities);
    _isSaving = false;
    notifyListeners();

    return capabilitiesResult.fold((failure) => failure.message, (_) => null);
  }

  List<HiredOfficeZone> _matchZones(
    List<HiredOfficeZone> zones,
    PreferredLocation location,
  ) {
    final ids = <String>[];
    for (final id in location.regionIds) {
      final trimmed = id.trim();
      if (trimmed.isEmpty || ids.contains(trimmed)) continue;
      ids.add(trimmed);
    }
    final primary = location.regionId?.trim();
    if (primary != null && primary.isNotEmpty && !ids.contains(primary)) {
      ids.insert(0, primary);
    }

    if (ids.isNotEmpty) {
      final matched = <HiredOfficeZone>[];
      for (final id in ids) {
        for (final zone in zones) {
          if (zone.id == id) {
            matched.add(zone);
            break;
          }
        }
      }
      if (matched.isNotEmpty) return matched;
    }

    final zoneName = location.zone;
    if (zoneName == null || zoneName.trim().isEmpty) return const [];
    final normalized = zoneName.trim().toLowerCase();
    for (final zone in zones) {
      if (zone.name.toLowerCase() == normalized) return [zone];
    }
    return const [];
  }

  ProfileLoadPhase _mapFailure(Failure failure) {
    if (failure is NetworkFailure) return ProfileLoadPhase.noInternet;
    if (failure is UnauthorizedFailure) return ProfileLoadPhase.unauthorized;
    if (failure is NotFoundFailure) return ProfileLoadPhase.notFound;
    return ProfileLoadPhase.error;
  }
}
