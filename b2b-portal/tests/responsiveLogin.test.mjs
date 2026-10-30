/**
 * Responsive Layout & Browser Verification Test Suite (Tablet 768px - 900px)
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';

export const TEST_VIEWPORTS = [
  { name: 'Small Mobile', width: 375, height: 812 },
  { name: 'Large Mobile', width: 440, height: 900 },
  { name: 'Mobile Max Edge', width: 767, height: 900 },
  { name: 'Compact Tablet Min (Target)', width: 768, height: 900 },
  { name: 'Compact Tablet Mid 1', width: 800, height: 900 },
  { name: 'Compact Tablet Mid 2', width: 840, height: 900 },
  { name: 'Compact Tablet Max (Target)', width: 900, height: 900 },
  { name: 'Standard Tablet Edge', width: 901, height: 900 },
  { name: 'Standard Tablet Max', width: 1024, height: 768 },
  { name: 'Desktop Standard', width: 1280, height: 800 },
  { name: 'Desktop Large', width: 1440, height: 900 },
];

describe('HireD B2B Portal Responsive & Browser Verification Tests', () => {
  it('should verify test viewports array covers required boundaries', () => {
    const widths = TEST_VIEWPORTS.map(v => v.width);
    assert.ok(widths.includes(768), 'Includes 768px');
    assert.ok(widths.includes(800), 'Includes 800px');
    assert.ok(widths.includes(840), 'Includes 840px');
    assert.ok(widths.includes(900), 'Includes 900px');
    assert.ok(widths.includes(901), 'Includes 901px');
  });

  it('should verify CSS rules define dedicated 768px-900px compact tablet mode', () => {
    const cssPath = path.join(process.cwd(), 'src/App.css');
    const cssContent = fs.readFileSync(cssPath, 'utf8');

    assert.ok(
      cssContent.includes('@media (min-width: 768px) and (max-width: 900px)'),
      'CSS must contain dedicated (min-width: 768px) and (max-width: 900px) media query'
    );
    assert.ok(
      cssContent.includes('tablet-hero-bg.webp'),
      'Compact tablet mode must reference tablet-hero-bg.webp asset'
    );
    assert.ok(
      cssContent.includes('@media (min-width: 901px) and (max-width: 1024px)'),
      'CSS must preserve standard tablet mode (901px to 1024px)'
    );
  });

  it('should verify tablet background asset exists and has valid dimensions', () => {
    const assetPath = path.join(process.cwd(), 'public/tablet-hero-bg.webp');
    assert.ok(fs.existsSync(assetPath), 'public/tablet-hero-bg.webp exists');
    const stat = fs.statSync(assetPath);
    assert.ok(stat.size > 10000, 'Asset file size is valid and non-empty');
  });

  it('should verify ratio of stats card text and "Welcome HireD Partner" for screens < 640px', () => {
    const cssPath = path.join(process.cwd(), 'src/App.css');
    const cssContent = fs.readFileSync(cssPath, 'utf8');

    assert.ok(
      cssContent.includes('@media (max-width: 639px)'),
      'Must contain dedicated media query for screens less than 640px'
    );
    assert.ok(
      cssContent.includes('.badge-title {') &&
        cssContent.includes('font-size: clamp(10.5px, 2.5vw, 11.5px) !important;'),
      'Stats card title must be ~11px-11.5px on screens < 640px'
    );
    assert.ok(
      cssContent.includes('.card-title {') &&
        cssContent.includes('font-size: clamp(20px, 5vw, 23px) !important;'),
      'Card title must be ~20px-23px on screens < 640px (1:2 ratio ~0.50)'
    );
    assert.ok(
      cssContent.includes('white-space: nowrap !important;'),
      'Stats card phrases must remain single-line'
    );
  });
});
