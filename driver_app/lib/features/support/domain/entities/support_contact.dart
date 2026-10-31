/// Support contact details for the HireD driver platform.
class SupportContact {
  const SupportContact({
    required this.phone,
    required this.whatsapp,
    required this.email,
    this.supportHours = 'daily, 6:00 AM to 10:00 PM',
  });

  final String phone;
  final String whatsapp;
  final String email;
  final String supportHours;

  /// Default support contact details used when the server is unreachable.
  static const SupportContact defaults = SupportContact(
    phone: '+91 90000 12345',
    whatsapp: '+91 90000 12345',
    email: 'support@hired.in',
    supportHours: 'daily, 6:00 AM to 10:00 PM',
  );

  factory SupportContact.fromJson(Map<String, dynamic> json) {
    return SupportContact(
      phone: (json['phone'] as String?)?.trim().isNotEmpty == true
          ? json['phone'] as String
          : defaults.phone,
      whatsapp: (json['whatsapp'] as String?)?.trim().isNotEmpty == true
          ? json['whatsapp'] as String
          : defaults.whatsapp,
      email: (json['email'] as String?)?.trim().isNotEmpty == true
          ? json['email'] as String
          : defaults.email,
      supportHours: (json['supportHours'] as String?)?.trim().isNotEmpty == true
          ? json['supportHours'] as String
          : defaults.supportHours,
    );
  }

  Map<String, dynamic> toJson() => {
        'phone': phone,
        'whatsapp': whatsapp,
        'email': email,
        'supportHours': supportHours,
      };
}
