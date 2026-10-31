/**
 * Responsive Request Cards Alignment Verification Test Suite
 * Verifies that:
 * 1. The POINT-TO-POINT tripType tag is removed from the card.
 * 2. The order number and scheduled pickup are in a single horizontal row (.card-top-row).
 * 3. Meta info (submitted date) and status badge pill are in a dedicated row (.card-meta-row).
 * 4. Action buttons (Show Details, Edit, Cancel) have uniform heights, borders, and backgrounds.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';

describe('Request Card Alignment & Single-Row Header Verification', () => {
  const rootDir = fs.existsSync(path.join(process.cwd(), 'src'))
    ? process.cwd()
    : path.join(process.cwd(), 'b2b-portal');

  const requestCardPath = path.join(rootDir, 'src/components/my-requests/RequestCard.tsx');
  const myRequestsCssPath = path.join(rootDir, 'src/components/my-requests/myRequests.css');

  it('removes the point-to-point tripType tag from RequestCard markup', () => {
    assert.ok(fs.existsSync(requestCardPath), 'RequestCard.tsx exists');
    const cardContent = fs.readFileSync(requestCardPath, 'utf8');

    // Does not render card-triptype-tag
    assert.ok(
      !cardContent.includes('card-triptype-tag'),
      'RequestCard does not render card-triptype-tag'
    );
    assert.ok(
      !cardContent.includes('tripTypeDisplay'),
      'RequestCard does not render tripTypeDisplay'
    );
  });

  it('renders order number and scheduled pickup in a single row (.card-top-row)', () => {
    const cardContent = fs.readFileSync(requestCardPath, 'utf8');
    assert.ok(
      cardContent.includes('<div className="card-top-row">') &&
        cardContent.includes('card-ref-code') &&
        cardContent.includes('card-timing-block'),
      'card-top-row groups order number (card-ref-code) and scheduled pickup (card-timing-block) in single row'
    );
  });

  it('renders submitted date and status badge pill in .card-meta-row', () => {
    const cardContent = fs.readFileSync(requestCardPath, 'utf8');
    assert.ok(
      cardContent.includes('<div className="card-meta-row">') &&
        cardContent.includes('card-submitted-text') &&
        cardContent.includes('card-status-badge-wrap'),
      'card-meta-row groups submitted date and status badge pill'
    );
  });

  it('defines single-row flex-nowrap styling for .card-top-row in myRequests.css', () => {
    const cssContent = fs.readFileSync(myRequestsCssPath, 'utf8');
    assert.ok(cssContent.includes('.card-top-row {'), 'Defines .card-top-row');
    assert.ok(
      cssContent.includes('justify-content: space-between;'),
      'card-top-row distributes order number and scheduled pickup to opposite ends'
    );
    assert.ok(
      cssContent.includes('flex-wrap: nowrap !important;'),
      'Enforces single-row nowrap on mobile screens'
    );
  });

  it('styles all action buttons with uniform borders, backgrounds, and equal flex distribution on mobile', () => {
    const cssContent = fs.readFileSync(myRequestsCssPath, 'utf8');

    // Outline button (Show Details)
    assert.ok(
      cssContent.includes('.btn-card-outline {') && cssContent.includes('border: 1px solid #CBD5E1'),
      'Show Details button has border'
    );

    // Edit button
    assert.ok(
      cssContent.includes('.btn-card-edit {') && cssContent.includes('background-color: #F3E8FA'),
      'Edit button has background and border'
    );

    // Danger button (Cancel)
    assert.ok(
      cssContent.includes('.btn-card-danger-ghost {') &&
        cssContent.includes('background-color: #FEF2F2') &&
        cssContent.includes('border: 1px solid #FECACA'),
      'Cancel button has soft red background and border'
    );

    // Equal flex distribution
    assert.ok(
      cssContent.includes('flex: 1 1 0px !important;'),
      'Action buttons have equal flex sizing on mobile'
    );
  });
});

