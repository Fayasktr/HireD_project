import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe('Responsive Vehicle Toolbar (b2b-portal /vehicles)', () => {
  const tsxPath = path.resolve(__dirname, '../src/components/dashboard/FleetManagementSection.tsx');
  const cssPath = path.resolve(__dirname, '../src/components/dashboard/dashboard.css');

  const tsxContent = fs.readFileSync(tsxPath, 'utf8');
  const cssContent = fs.readFileSync(cssPath, 'utf8');

  it('contains .fleet-search-filter-group grouping search box and filter buttons', () => {
    assert.ok(
      tsxContent.includes('className="fleet-search-filter-group"'),
      'Expected FleetManagementSection.tsx to contain .fleet-search-filter-group container'
    );
    assert.ok(
      tsxContent.includes('fleet-filter-trigger-btn'),
      'Expected FleetManagementSection.tsx to contain fleet-filter-trigger-btn'
    );
    assert.ok(
      tsxContent.includes('id="btn-add-new-vehicle"'),
      'Expected FleetManagementSection.tsx to contain #btn-add-new-vehicle button'
    );
  });

  it('defines desktop single-row alignment with flex-wrap: nowrap on .fleet-toolbar', () => {
    // Check .fleet-toolbar has nowrap
    assert.match(
      cssContent,
      /\.fleet-toolbar\s*\{[^}]*flex-wrap:\s*nowrap/s,
      '.fleet-toolbar must specify flex-wrap: nowrap for screens above 503px'
    );
    // Check .fleet-search-filter-group has flex: 1 and min-width: 0
    assert.match(
      cssContent,
      /\.fleet-search-filter-group\s*\{[^}]*flex:\s*1/s,
      '.fleet-search-filter-group must have flex: 1'
    );
  });

  it('defines single-row layout for search bar and filters at 503px and below', () => {
    // Check presence of max-width: 503px block
    const media503Index = cssContent.indexOf('@media (max-width: 503px)');
    assert.ok(media503Index !== -1, 'Expected dashboard.css to contain @media (max-width: 503px)');
    
    const slice503 = cssContent.slice(media503Index, media503Index + 1200);

    // Check .fleet-toolbar is column in <= 503px
    assert.match(
      slice503,
      /\.fleet-toolbar\s*\{[^}]*flex-direction:\s*column/s,
      'At max-width 503px, .fleet-toolbar must stack into column'
    );

    // Check .fleet-search-filter-group is row in <= 503px
    assert.match(
      slice503,
      /\.fleet-search-filter-group\s*\{[^}]*flex-direction:\s*row/s,
      'At max-width 503px, .fleet-search-filter-group must keep search bar and filter in a single row'
    );

    // Check .fleet-add-btn is full-width in <= 503px
    assert.match(
      slice503,
      /\.fleet-toolbar\s+\.fleet-add-btn\s*\{[^}]*width:\s*100%/s,
      'At max-width 503px, .fleet-add-btn must expand to full width below the search-filter row'
    );
  });

  it('ensures screens between 504px and 640px do not wrap Add New Vehicle button onto separate line', () => {
    const fleetMedia640Index = cssContent.lastIndexOf('@media (max-width: 640px)', cssContent.indexOf('@media (max-width: 503px)'));
    assert.ok(fleetMedia640Index !== -1, 'Expected dashboard.css to contain fleet @media (max-width: 640px)');
    
    const slice640 = cssContent.slice(fleetMedia640Index, cssContent.indexOf('@media (max-width: 503px)'));

    assert.match(
      slice640,
      /\.fleet-toolbar\s*\{[^}]*flex-wrap:\s*nowrap/s,
      'At max-width 640px, .fleet-toolbar must keep flex-wrap: nowrap so all 3 items stay in one row'
    );
    assert.match(
      slice640,
      /\.fleet-toolbar\s+\.fleet-add-btn\s*\{[^}]*width:\s*auto/s,
      'At max-width 640px, .fleet-add-btn must have width: auto (not 100%)'
    );
  });
});
