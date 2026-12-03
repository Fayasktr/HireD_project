import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/app_surface_card.dart';
import 'package:driver_app/features/expenses/presentation/content/expenses_strings.dart';
import 'package:driver_app/features/expenses/presentation/models/logged_expense.dart';
import 'package:driver_app/features/expenses/presentation/widgets/expense_list_section.dart';
import 'package:driver_app/features/expenses/presentation/widgets/expense_type_grid.dart';
import 'package:driver_app/features/onboardings/domain/entities/image_pick_source.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/image_source_sheet.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_route_timeline.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_status_badge.dart';
import 'package:driver_app/shared/widgets/app_button.dart';
import 'package:driver_app/shared/widgets/app_text_field.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';

/// Result returned to trip details after logging expenses.
class LogExpensesResult {
  const LogExpensesResult({
    required this.totalAmount,
    required this.hadNoExpenses,
    required this.expenses,
  });

  final double totalAmount;
  final bool hadNoExpenses;

  /// Local draft lines. Ignored for submit when [hadNoExpenses] is true, but
  /// kept so the driver can restore them by unchecking the box later.
  final List<LoggedExpense> expenses;
}

class LogExpensesScreen extends StatefulWidget {
  const LogExpensesScreen({
    super.key,
    required this.trip,
    this.initialExpenses = const [],
    this.initialHadNoExpenses = false,
  });

  final Trip trip;
  final List<LoggedExpense> initialExpenses;
  final bool initialHadNoExpenses;

  @override
  State<LogExpensesScreen> createState() => _LogExpensesScreenState();
}

class _LogExpensesScreenState extends State<LogExpensesScreen> {
  final _amountController = TextEditingController();
  final _noteController = TextEditingController();
  final _imagePicker = ImagePicker();
  String _selectedType = ExpensesStrings.toll;
  final List<LoggedExpense> _expenses = [];
  bool _hadNoExpenses = false;
  String? _receiptPath;
  int _idCounter = 0;

  double get _total => _expenses.fold<double>(0, (sum, e) => sum + e.amount);

  bool get _canContinue => _hadNoExpenses || _expenses.isNotEmpty;

  bool get _formEnabled => !_hadNoExpenses;

  @override
  void initState() {
    super.initState();
    _expenses.addAll(widget.initialExpenses);
    _hadNoExpenses = widget.initialHadNoExpenses;
  }

  @override
  void dispose() {
    _amountController.dispose();
    _noteController.dispose();
    super.dispose();
  }

  void _addExpense() {
    if (!_formEnabled) return;

    final raw = _amountController.text.trim().replaceAll(',', '');
    final amount = double.tryParse(raw);
    if (amount == null || amount <= 0) return;

    setState(() {
      _expenses.add(
        LoggedExpense(
          id: 'local-${_idCounter++}',
          type: _selectedType,
          amount: amount,
          note: _noteController.text.trim().isEmpty
              ? null
              : _noteController.text.trim(),
          receiptPath: _receiptPath,
        ),
      );
      _amountController.clear();
      _noteController.clear();
      _receiptPath = null;
    });
  }

  Future<void> _pickReceipt() async {
    if (!_formEnabled) return;

    final source = await ImageSourceSheet.show(context);
    if (source == null || !mounted) return;

    final file = await _imagePicker.pickImage(
      source: source == ImagePickSource.camera
          ? ImageSource.camera
          : ImageSource.gallery,
      imageQuality: 85,
    );
    if (file != null && mounted) {
      setState(() => _receiptPath = file.path);
    }
  }

  void _continue() {
    Navigator.pop(
      context,
      LogExpensesResult(
        totalAmount: _hadNoExpenses ? 0 : _total,
        hadNoExpenses: _hadNoExpenses,
        expenses: List<LoggedExpense>.from(_expenses),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final trip = widget.trip;

    return Scaffold(
      backgroundColor: AppColors.bg,
      appBar: AppBar(
        backgroundColor: AppColors.bg,
        leading: IconButton(
          onPressed: () => Navigator.pop(context),
          icon: const Icon(
            Icons.arrow_back_ios_new_rounded,
            size: AppDimensions.iconSm,
          ),
        ),
        title: Text(ExpensesStrings.title, style: AppTextStyles.titleMedium()),
        centerTitle: true,
      ),
      body: Column(
        children: [
          Expanded(
            child: SingleChildScrollView(
              padding: const EdgeInsets.symmetric(
                horizontal: AppDimensions.screenPaddingH,
                vertical: AppDimensions.space8,
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _TripSummaryCard(trip: trip),
                  const SizedBox(height: AppDimensions.space16),
                  AnimatedOpacity(
                    duration: const Duration(milliseconds: 200),
                    opacity: _formEnabled ? 1.0 : 0.45,
                    child: IgnorePointer(
                      ignoring: !_formEnabled,
                      child: AppSurfaceCard(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              ExpensesStrings.expenseType,
                              style: AppTextStyles.fieldLabel(),
                            ),
                            const SizedBox(height: AppDimensions.space8),
                            ExpenseTypeGrid(
                              selected: _selectedType,
                              enabled: _formEnabled,
                              onSelected: (type) =>
                                  setState(() => _selectedType = type),
                            ),
                            const SizedBox(height: AppDimensions.space16),
                            Text(
                              ExpensesStrings.amount,
                              style: AppTextStyles.fieldLabel(),
                            ),
                            const SizedBox(height: AppDimensions.space8),
                            AppTextField(
                              controller: _amountController,
                              hintText: '₹ 0.00',
                              keyboardType:
                                  const TextInputType.numberWithOptions(
                                    decimal: true,
                                  ),
                              inputFormatters: [
                                FilteringTextInputFormatter.allow(
                                  RegExp(r'[0-9.]'),
                                ),
                              ],
                            ),
                            const SizedBox(height: AppDimensions.space16),
                            Text(
                              ExpensesStrings.noteOptional,
                              style: AppTextStyles.fieldLabel(),
                            ),
                            const SizedBox(height: AppDimensions.space8),
                            AppTextField(
                              controller: _noteController,
                              hintText: ExpensesStrings.noteHint,
                            ),
                            const SizedBox(height: AppDimensions.space16),
                            AppButton(
                              label: _receiptPath == null
                                  ? ExpensesStrings.addReceipt
                                  : 'Receipt added',
                              onPressed: _pickReceipt,
                              variant: AppButtonVariant.secondary,
                              enabled: _formEnabled,
                            ),
                            const SizedBox(height: AppDimensions.space12),
                            AppButton(
                              label: ExpensesStrings.addExpense,
                              onPressed: _addExpense,
                              variant: AppButtonVariant.secondary,
                              enabled: _formEnabled,
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: AppDimensions.space16),
                  ExpenseListSection(
                    expenses: _expenses,
                    total: _total,
                    enabled: _formEnabled,
                    onDelete: (id) {
                      if (!_formEnabled) return;
                      setState(() {
                        _expenses.removeWhere((e) => e.id == id);
                      });
                    },
                  ),
                  const SizedBox(height: AppDimensions.space12),
                  AppSurfaceCard(
                    color: AppColors.surfaceAlt,
                    elevated: false,
                    padding: const EdgeInsets.all(AppDimensions.space12),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Icon(
                          Icons.info_outline_rounded,
                          size: AppDimensions.iconSm,
                          color: AppColors.infoText,
                        ),
                        const SizedBox(width: AppDimensions.space8),
                        Expanded(
                          child: Text(
                            ExpensesStrings.infoBanner,
                            style: AppTextStyles.bodyMedium(
                              color: AppColors.textSecondary,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  // No-expenses confirmation only applies when nothing logged.
                  if (_expenses.isEmpty) ...[
                    const SizedBox(height: AppDimensions.space12),
                    CheckboxListTile(
                      value: _hadNoExpenses,
                      onChanged: (value) {
                        setState(() {
                          _hadNoExpenses = value ?? false;
                        });
                      },
                      controlAffinity: ListTileControlAffinity.leading,
                      contentPadding: EdgeInsets.zero,
                      activeColor: AppColors.primary,
                      title: Text(
                        ExpensesStrings.noExpensesCheckbox,
                        style: AppTextStyles.bodyMedium(),
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
          PrimaryBottomBar(
            label: ExpensesStrings.continueToClose,
            enabled: _canContinue,
            onPressed: _continue,
          ),
        ],
      ),
    );
  }
}

class _TripSummaryCard extends StatelessWidget {
  const _TripSummaryCard({required this.trip});

  final Trip trip;

  @override
  Widget build(BuildContext context) {
    return AppSurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  TripsStrings.tripCodeLabel(trip.code),
                  style: AppTextStyles.dataMono(
                    color: AppColors.textPrimary,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
              TripStatusBadge(status: trip.status),
            ],
          ),
          const SizedBox(height: AppDimensions.space12),
          TripRouteTimeline(
            pickup: trip.pickupAddress,
            drop: trip.dropAddress,
            compact: true,
            showLabels: false,
          ),
        ],
      ),
    );
  }
}
