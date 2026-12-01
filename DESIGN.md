---
name: FinCheck
description: A practical Indonesian financial planning workspace
colors:
  primary: "#173e35"
  canvas: "#f4f6f3"
  surface: "#ffffff"
  ink: "#19382f"
  secondary-text: "#52685e"
  peach: "#f0b784"
  border: "#d9e1d9"
  essentials: "#315d4a"
  emergency: "#82a589"
  goals: "#efb37c"
  flexible: "#a9b8cb"
typography:
  body:
    fontFamily: "Plus Jakarta Sans, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.8
  page-heading:
    fontFamily: "Plus Jakarta Sans, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.035em"
rounded:
  control: "8px"
  panel: "14px"
  summary: "16px"
spacing:
  small: "8px"
  medium: "16px"
  large: "24px"
  section: "28px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.surface}"
    rounded: "{rounded.control}"
    padding: "13px 20px"
---

# FinCheck design system

## Overview
Operate mode: familiar side navigation, primary planning workspace, clear form and review states. The chosen cultural reference is the quiet typography and practical green/orange color coding of neighborhood cooperative stationery. Grounded candidates considered: family calendar, passbook, market signage, commuter maps, cooperative stationery, school workbook, and household envelopes. The direction seed assigned the fifth candidate; the remote catalog was unavailable, so no external challengers were reviewed. Code-led implementation; no raster comps or generated imagery.

## Colors
- Font: self-hosted Plus Jakarta Sans, weights 400/500/600/700/800.
- Canvas #f4f6f3; surface #ffffff; ink #19382f; secondary #52685e.
- Brand #173e35; accent #f0b784; soft green #e5eee5; warning #8b391f.
- Border #d9e1d9. Radius 12–16px, controls 8px. Space scale 4, 8, 12, 16, 24, 32, 48px.
- Body 16px; labels 14px; headings 24–40px. Tabular numerals for money.

## Typography

Self-hosted Plus Jakarta Sans, weights 400/500/600/700/800. Body text is 16px, form labels 14px, metadata 12-13px, and page headings scale from 30px to 26.4px on mobile. Money uses tabular numerals. Large public headlines are confined to account entry.

## Layout

Desktop navigation starts at 255px wide, reduces at intermediate widths, and becomes a menu at 700px. Two-column work areas stack at 950px; form columns stack at 700px. Work areas use 24px gaps and generous form grouping.

## Elevation & Depth

Panels use one thin border. The mobile drawer uses a diffuse offset shadow. A brief clip-path/opacity transition introduces pages; reduced motion disables animation and transitions.

## Shapes

Gently curved controls use smaller radii than grouped work areas. Progress bars are linear and paired with amounts and targets. Status tags use compact rounded rectangles.

## Components
A proportional, labeled allocation strip shows where each income rupiah goes. Color is always paired with text; shortfall has a textual warning. The strip represents recorded amounts, never invented performance data.

FinCheck uses a reusable wallet/checkmark SVG mark, with matching favicon and PNG install icons. The longer wordmark uses a compact sidebar size to preserve the existing navigation width. ID | EN is a standard button group with a filled selected state and explicit accessible names. It appears on account entry, onboarding, the app header, and Settings. Long translations wrap naturally; user-entered form state is preserved when language changes. Monetary input controls have explicit names, with hints provided separately as descriptions.

## Do's and Don'ts
Desktop sidebar and two-column workspace; mobile scrollable navigation and stacked content. Persistent forms use visible labels and inline error/success feedback. Preview precedes income confirmation. Focus rings, reduced motion, offline banner, empty states, and pending controls are part of the interface.
