---
name: jozmoz
description: Desktop profile manager and browser new tab
colors:
  bg: "#101619"
  bg-soft: "#131d20"
  card: "#192327"
  card-hover: "#1c292d"
  text: "#eff6f6"
  text-muted: "#afc0c4"
  primary: "#9ae5cf"
  primary-hover: "#b1efde"
  primary-soft: "#91e3cd1a"
  on-primary: "#0d3029"
  danger: "#ff9398"
  warning: "#efc079"
  success: "#6ddbb5"
typography:
  heading: {fontSize: "28px", fontWeight: 600, lineHeight: 1.25}
  profile: {fontSize: "16px", fontWeight: 600}
  body: {fontFamily: "Segoe UI Variable Text, Segoe UI, Tahoma, sans-serif", fontSize: "14px", lineHeight: 1.7}
  body-fa: {fontFamily: "Vazirmatn, Segoe UI, Tahoma, sans-serif", fontSize: "14px", lineHeight: 1.7}
  action: {fontSize: "13px", fontWeight: 600}
  status: {fontSize: "12px", fontWeight: 500}
rounded:
  radius-xs: "8px"
  radius-sm: "10px"
  radius: "14px"
  radius-lg: "18px"
spacing:
  control-gap: "8px"
  grid-gap: "16px"
  card-inset: "18px"
components:
  button-primary: {backgroundColor: "{colors.primary}", textColor: "{colors.on-primary}", rounded: "{rounded.radius-sm}", padding: "8px 16px"}
  button-primary-hover: {backgroundColor: "{colors.primary-hover}"}
  button-secondary: {textColor: "{colors.text}", rounded: "{rounded.radius-sm}", padding: "8px 16px"}
  launch: {backgroundColor: "{colors.primary-soft}", textColor: "{colors.primary}", padding: "6px 14px"}
  navigation-active: {backgroundColor: "{colors.primary-soft}", textColor: "{colors.primary}", rounded: "{rounded.radius-xs}", padding: "6px 8px"}
  search: {backgroundColor: "{colors.bg-soft}", textColor: "{colors.text}", height: "42px", rounded: "{rounded.radius-sm}"}
  profile-card: {backgroundColor: "{colors.card}", rounded: "{rounded.radius}", padding: "{spacing.card-inset}"}
  specification: {backgroundColor: "{colors.bg-soft}", textColor: "{colors.text-muted}", padding: "5px 9px", rounded: "6px"}
---

# Design System: jozmoz

## Overview

**Creative North Star: "A timetable at night"**

The manager borrows a timetable’s alignment. Each profile puts its name, status and last launch in predictable positions so the eye can move down a column.

On a new tab, the clock and address field sit above moonlit mountains. The same mint controls and dark sidebar connect the two surfaces.

**Key characteristics**

- Aligned times and counts
- One-click access to profile specifications
- Thin SVG strokes with rounded ends

## Colors

Charcoal frames the workspace. Deep teal separates the sidebar and cards. Mint marks the main action, focus and current selection. Use amber for pinned items, green for success and rose for errors.

## Typography

Use Segoe UI Variable Text for English and Vazirmatn for Persian where available. Preserve natural Persian letter spacing. The profile name sits between the workspace heading and body copy in size. Use tabular figures for the clock and counts.

## Layout

The manager pairs a sticky sidebar (186–236px) with a flexible grid. List view aligns four columns when its container reaches 740px. At window widths up to 640px, filters wrap above profiles. The new tab sidebar overlays the scene at 860px and below.

## Elevation & Depth

Cards have a fine border and a small shadow. The address field and profile panel use a deeper shadow and blur to keep text legible over the landscape.

## Shapes

Use the smallest control corners for navigation, medium corners for buttons and broader corners for cards. Pair the small circular status marker with a text label.

## Components

**Profile card.** Keep launch visible. Expand specifications across the full width and rotate the disclosure arrow when open.

**Actions.** Fill the primary button with mint. Use a translucent tint for repeated launch buttons, switching to solid mint on hover. Halve disabled button opacity.

**Search and navigation.** Put the keyboard hint at the trailing edge of profile search. Hide it on focus or entry. Mark the active filter with mint text and a tinted background.

## Do's and Don'ts

### Do

- **Do** preserve the reading order when controls wrap.
- **Do** keep focus visible in both writing directions.

### Don't

- **Don't** rely on color alone to communicate status.
- **Don't** let long names displace launch controls.
