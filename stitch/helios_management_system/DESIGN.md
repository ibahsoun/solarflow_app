---
name: Helios Management System
colors:
  surface: '#f7f9fb'
  surface-dim: '#d8dadc'
  surface-bright: '#f7f9fb'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f2f4f6'
  surface-container: '#eceef0'
  surface-container-high: '#e6e8ea'
  surface-container-highest: '#e0e3e5'
  on-surface: '#191c1e'
  on-surface-variant: '#40493d'
  inverse-surface: '#2d3133'
  inverse-on-surface: '#eff1f3'
  outline: '#707a6c'
  outline-variant: '#bfcaba'
  surface-tint: '#1b6d24'
  primary: '#0d631b'
  on-primary: '#ffffff'
  primary-container: '#2e7d32'
  on-primary-container: '#cbffc2'
  inverse-primary: '#88d982'
  secondary: '#795900'
  on-secondary: '#ffffff'
  secondary-container: '#fec330'
  on-secondary-container: '#6f5100'
  tertiary: '#434ca5'
  on-tertiary: '#ffffff'
  tertiary-container: '#5c65c0'
  on-tertiary-container: '#f1efff'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#a3f69c'
  primary-fixed-dim: '#88d982'
  on-primary-fixed: '#002204'
  on-primary-fixed-variant: '#005312'
  secondary-fixed: '#ffdfa0'
  secondary-fixed-dim: '#f8bd2a'
  on-secondary-fixed: '#261a00'
  on-secondary-fixed-variant: '#5c4300'
  tertiary-fixed: '#e0e0ff'
  tertiary-fixed-dim: '#bdc2ff'
  on-tertiary-fixed: '#000767'
  on-tertiary-fixed-variant: '#343d96'
  background: '#f7f9fb'
  on-background: '#191c1e'
  surface-variant: '#e0e3e5'
typography:
  display-lg:
    fontFamily: IBM Plex Sans
    fontSize: 48px
    fontWeight: '700'
    lineHeight: 56px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: IBM Plex Sans
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 40px
    letterSpacing: -0.01em
  headline-lg-mobile:
    fontFamily: IBM Plex Sans
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  headline-md:
    fontFamily: IBM Plex Sans
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  title-lg:
    fontFamily: IBM Plex Sans
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
  body-lg:
    fontFamily: IBM Plex Sans
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: IBM Plex Sans
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  label-md:
    fontFamily: IBM Plex Sans
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 20px
    letterSpacing: 0.01em
  label-sm:
    fontFamily: IBM Plex Sans
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.02em
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  base: 8px
  container-padding-desktop: 32px
  container-padding-mobile: 16px
  gutter: 24px
  stack-xs: 4px
  stack-sm: 8px
  stack-md: 16px
  stack-lg: 24px
  stack-xl: 40px
---

## Brand & Style
The design system is engineered for the Middle Eastern solar energy sector, prioritizing a balance of industrial reliability and modern ecological growth. The brand personality is **Authoritative, Sustainable, and Highly Efficient**. 

The visual style follows a **Corporate / Modern** aesthetic with a focus on "Precision Utility." It leverages heavy whitespace and clear information density to manage complex client data and energy metrics. The interface must evoke confidence in high-value solar investments through structured layouts, high-fidelity iconography, and a disciplined application of the solar color palette.

## Colors
The palette is rooted in environmental stability and energy production. 
- **Primary (Solar Green):** Used for primary actions, success states, and growth-related metrics.
- **Secondary (Sun Yellow):** Reserved for highlighting active energy production, warnings, and high-attention callouts.
- **Tertiary (Deep Navy):** Applied to navigation backgrounds, headers, and professional typography to ground the interface in corporate stability.
- **Background:** A crisp, cool-toned white ensures readability and a modern SaaS feel, while subtle grey borders (#E2E8F0) provide structural definition without visual noise.

## Typography
This design system utilizes **IBM Plex Sans** to ensure exceptional clarity and technical sophistication. It is chosen for its excellent bilingual support (Arabic/English), which is critical for the Lebanese market. 

Headlines use a tighter letter-spacing and semi-bold weights to convey strength. Body text maintains a generous line height (1.5x) to ensure legibility when viewing dense technical data or client contracts. Labels and small metadata should utilize medium weights to remain distinct even at 12px.

## Layout & Spacing
The layout follows a **Fixed-Fluid Hybrid** model. The side navigation is fixed at 280px, while the main content area fluidly expands to a maximum width of 1440px to prevent excessive line lengths on wide monitors.

A strict **8px grid system** governs all dimensions. 
- **Desktop:** 12-column grid with 24px gutters.
- **Tablet:** 8-column grid with 20px gutters.
- **Mobile:** 4-column grid with 16px margins.

Spacing is categorized by "Stacks" (vertical) and "Inlines" (horizontal) to ensure consistent rhythm between dashboard widgets and form elements.

## Elevation & Depth
Depth is created using **Tonal Layers** and extremely soft **Ambient Shadows**. This design system avoids heavy shadows to maintain a clean, flat-modern professional look.

- **Level 0 (Base):** #F8FAFC - The canvas.
- **Level 1 (Cards):** White background with a 1px border (#E2E8F0) and a subtle 4px blur shadow at 0.05 opacity. Used for dashboard widgets.
- **Level 2 (Dropdowns/Modals):** White background with an 12px blur shadow at 0.1 opacity. This creates a clear physical separation for temporary UI overlays.
- **Interaction:** On hover, interactive cards should lift slightly by increasing shadow density and applying a subtle 1px Primary Color border.

## Shapes
The shape language is **Soft (0.25rem / 4px)**. This radius is applied to input fields, buttons, and card containers. It provides a contemporary feel that is less aggressive than sharp corners but more professional and "engineered" than high-radius curves. Large components like modals or main dashboard containers may scale up to `rounded-lg` (8px) to soften the overall interface composition.

## Components

### Buttons
Primary buttons use the Solar Green (#2E7D32) with white text. They feature a subtle gradient (top-to-bottom) of 5% to add a sense of physical "pressability." Secondary buttons use a Deep Navy outline.

### Cards & Widgets
Dashboard cards are the primary vessel for data. They must include a consistent padding of 24px. Headers within cards should use `title-lg` with a bottom divider. Data visualizations (charts) within cards should utilize the Primary and Secondary colors for contrast.

### Input Fields & Forms
Forms follow a "Structured Step" approach. Input fields have a 1px border (#CBD5E1) and use a subtle light-grey fill (#F1F5F9) to denote the interactive area. Focused states transition the border to Primary Green with a 2px soft outer glow.

### Data Tables
Tables are high-density. Rows alternate with a very faint tint for readability. Headers are sticky and use the Deep Navy background with white text for maximum structural contrast.

### Status Chips
Used for project status (e.g., "Installation," "Pending," "Active"). Chips use a "Light-on-Dark" or "Tone-on-Tone" approach: a desaturated background color with a high-contrast text version of the same hue.