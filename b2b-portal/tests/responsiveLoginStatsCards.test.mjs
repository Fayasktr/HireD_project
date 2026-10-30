import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';

describe('B2B Portal Login Page Stats Cards Responsive Verification', () => {
  const cssPath = fs.existsSync(path.join(process.cwd(), 'src/App.css'))
    ? path.join(process.cwd(), 'src/App.css')
    : path.join(process.cwd(), 'b2b-portal/src/App.css');
  const cssContent = fs.readFileSync(cssPath, 'utf8');

  it('defines mobile single-row feature cards with compact spacing', () => {
    assert.ok(cssContent.includes('.hero-feature-badges {'), 'Has .hero-feature-badges class');
    assert.ok(
      cssContent.includes('@media (max-width: 767px)'),
      'Defines @media (max-width: 767px)'
    );
  });

  it('ensures feature cards have compact padding and proportional icon circles on mobile <= 767px', () => {
    assert.ok(
      cssContent.includes('padding: 7px 4px;'),
      'Uses compact 7px 4px padding on mobile <= 767px'
    );
    assert.ok(
      cssContent.includes('width: 22px;') && cssContent.includes('height: 22px;'),
      'Uses compact 22px icon circle on mobile <= 767px'
    );
    assert.ok(
      cssContent.includes('.badge-icon-circle svg') &&
        cssContent.includes('width: 13px !important;'),
      'Scales SVG icon to 13px inside the compact icon circle'
    );
  });

  it('enforces single-line phrases and proper text size ratio for screens < 640px matching reference image', () => {
    assert.ok(
      cssContent.includes('@media (max-width: 639px)'),
      'Defines dedicated media query for screens less than 640px'
    );
    assert.ok(
      cssContent.includes('white-space: nowrap !important;'),
      'Keeps stats card phrases on a single line'
    );
    assert.ok(
      cssContent.includes('.badge-title {') &&
        cssContent.includes('font-size: clamp(10.5px, 2.5vw, 11.5px) !important;'),
      'Scales stats card titles to ~11px-11.5px'
    );
    assert.ok(
      cssContent.includes('.card-title {') &&
        cssContent.includes('font-size: clamp(20px, 5vw, 23px) !important;'),
      'Maintains 1:2 (~0.50) ratio with 20px-23px Welcome HireD Partner heading'
    );
  });

  it('provides proportional scaling for <= 360px devices preserving 1:2 ratio', () => {
    assert.ok(
      cssContent.includes('@media (max-width: 360px)'),
      'Defines @media (max-width: 360px)'
    );
    assert.ok(
      cssContent.includes('padding: 6px 3px !important;'),
      'Compresses card padding on 360px mobile'
    );
    assert.ok(
      cssContent.includes('width: 22px !important;') && cssContent.includes('height: 22px !important;'),
      'Scales icon circle to 22px on 360px mobile'
    );
    assert.ok(
      cssContent.includes('font-size: 10px !important;'),
      'Scales badge font size to 10px on 360px mobile (1:2 ratio with 20px card title)'
    );
  });
});

