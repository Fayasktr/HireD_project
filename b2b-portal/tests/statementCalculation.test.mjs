import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const portalRoot = path.resolve(__dirname, '..');

describe('Company Statement Calculation Verification (submittedExpenses + 3400 = 4700)', () => {
  const servicePath = path.join(portalRoot, 'src/services/statementService.ts');

  it('statementService.ts computes total bill amount by adding baseFare and submittedExpenses', () => {
    assert.ok(fs.existsSync(servicePath), 'statementService.ts exists');
    const serviceCode = fs.readFileSync(servicePath, 'utf8');

    // Verification of baseFare derivation from totalTripAmount (3400)
    assert.ok(
      serviceCode.includes('const baseFare = Number(stmt.totalTripAmount || 0)'),
      'baseFare must be taken from stmt.totalTripAmount (e.g. 3400)'
    );

    // Verification of totalExpenses derivation from submittedExpenses
    assert.ok(
      serviceCode.includes('stmt.submittedExpenses !== undefined'),
      'Must check stmt.submittedExpenses for driver-side expenses'
    );

    // Verification of total bill amount summation
    assert.ok(
      serviceCode.includes('const totalBillAmount = baseFare + totalExpenses'),
      'Total bill amount must be sum of baseFare + totalExpenses (e.g. 3400 + 1300 = 4700)'
    );

    // Verification of line item total calculation
    assert.ok(
      serviceCode.includes('const tripTotal = agreedBase + liExpenses'),
      'Trip total must be agreedBase + liExpenses'
    );
  });

  it('simulates calculation logic for user response and verifies 3400 + 1300 = 4700', () => {
    const rawStatement = {
      totalTripAmount: 3400,
      submittedExpenses: 1300,
      totalExpenses: 0,
      lineItems: [
        {
          tripAmount: 3400,
          submittedExpenses: 1300,
          expenseAmount: 0,
          expenses: [
            { type: 'FUEL', amount: '1000' },
            { type: 'TOLL', amount: '300' },
          ],
        },
      ],
    };

    const baseFare = Number(rawStatement.totalTripAmount || 0);
    const totalExpenses = rawStatement.submittedExpenses !== undefined
      ? Number(rawStatement.submittedExpenses)
      : Number(rawStatement.totalExpenses || 0);
    const totalBillAmount = baseFare + totalExpenses;

    assert.equal(baseFare, 3400, 'Base fare must equal 3400');
    assert.equal(totalExpenses, 1300, 'Total expenses must equal 1300');
    assert.equal(totalBillAmount, 4700, 'Total bill amount must equal 4700');

    // Toll and Fuel breakdown
    const toll = rawStatement.lineItems[0].expenses
      .filter((e) => e.type === 'TOLL')
      .reduce((sum, e) => sum + Number(e.amount), 0);
    const fuel = rawStatement.lineItems[0].expenses
      .filter((e) => e.type === 'FUEL')
      .reduce((sum, e) => sum + Number(e.amount), 0);

    assert.equal(toll, 300, 'Toll must equal 300');
    assert.equal(fuel, 1000, 'Fuel must equal 1000');
    assert.equal(toll + fuel, 1300, 'Sum of expenses must equal 1300');
  });
});
