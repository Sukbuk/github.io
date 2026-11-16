# Design System
> **Superseded.** The palette, typography, radii and shadows below describe the original plan and no longer match the build. The shipped design system is defined in `source/src/styles/globals.css` and documented in `docs/tasks/todo.md` (section 3). It adapts the APS Configurator for Inventor token set, with WCAG-corrected colours, a light and dark theme, Inter plus JetBrains Mono, and 2px radii.

**Suko Sulaimon Professional Portfolio**

---

## 1. Brand Identity

### Logo & Wordmark
- **Primary:** "SUKO SULAIMON" (stacked)
- **Tagline:** "Solutioning. Process. Execution."
- **Style:** Clean, modern, geometric
- **Usage:** Top-left corner of all pages

### Brand Voice & Tone
- **Tone:** Professional yet approachable
- **Voice:** Expertise-driven but not arrogant
- **Style Guide:** 
  - Use clear, concise language
  - Avoid jargon without explanation
  - Lead with impact and outcomes
  - Example: "Turned manual workflows into scalable solutions" (not "leveraged technologies")

---

## 2. Color Palette

### Primary Colors
```
Brand Blue:      #1E40AF (Tailwind blue-800)
Accent Teal:     #0D9488 (Tailwind teal-600)
Light Blue:      #DBEAFE (Tailwind blue-100)
```

### Neutral Colors
```
Dark Background: #0F172A (Tailwind slate-950)
Lighter BG:      #1E293B (Tailwind slate-800)
Light Text:      #F1F5F9 (Tailwind slate-100)
Dark Text:       #0F172A (Tailwind slate-950)
Muted:           #64748B (Tailwind slate-500)
```

### Semantic Colors
```
Success:  #10B981 (Tailwind emerald-500)
Warning:  #F59E0B (Tailwind amber-500)
Error:    #EF4444 (Tailwind red-500)
Info:     #3B82F6 (Tailwind blue-500)
```

### Dark Mode (Default)
- Background: Dark slate (#0F172A)
- Text: Light (#F1F5F9)
- Accents: Brand Blue (#1E40AF) + Teal (#0D9488)
- Borders: Slate-700 (#334155)

### Light Mode (Optional)
- Background: Off-white (#F8FAFC)
- Text: Dark slate (#0F172A)
- Accents: Brand Blue (#1E40AF) + Teal (#0D9488)
- Borders: Slate-200 (#E2E8F0)

---

## 3. Typography

### Font Family
- **Primary:** Inter (Google Fonts)
- **Monospace:** Fira Code (code samples, technical content)
- **Fallback:** -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif

### Type Scale

| Usage | Size | Weight | Line Height |
|-------|------|--------|-------------|
| H1 (Page Title) | 56px | 700 (Bold) | 1.2 (67px) |
| H2 (Section Title) | 42px | 700 | 1.25 (53px) |
| H3 (Subsection) | 28px | 600 (SemiBold) | 1.35 (38px) |
| H4 (Card Title) | 20px | 600 | 1.4 (28px) |
| Body (Content) | 16px | 400 (Regular) | 1.6 (26px) |
| Small Text (UI) | 14px | 500 (Medium) | 1.5 (21px) |
| Caption (Labels) | 12px | 500 | 1.5 (18px) |
| Code (Inline) | 14px | 400 | 1.5 (21px) |

### Text Styles (CSS)

```css
/* Heading Styles */
.h1 { font-size: 56px; font-weight: 700; line-height: 1.2; }
.h2 { font-size: 42px; font-weight: 700; line-height: 1.25; }
.h3 { font-size: 28px; font-weight: 600; line-height: 1.35; }
.h4 { font-size: 20px; font-weight: 600; line-height: 1.4; }

/* Body Text */
.body-lg { font-size: 18px; font-weight: 400; line-height: 1.6; }
.body { font-size: 16px; font-weight: 400; line-height: 1.6; }
.body-sm { font-size: 14px; font-weight: 400; line-height: 1.6; }

/* UI Text */
.ui { font-size: 14px; font-weight: 500; line-height: 1.5; }
.caption { font-size: 12px; font-weight: 500; line-height: 1.5; }

/* Code */
.code { font-family: 'Fira Code', monospace; font-size: 14px; }
```

---

## 4. Spacing & Grid

### Base Unit
- **Spacing Unit:** 4px
- **Grid System:** 4-column on mobile, 12-column on desktop

### Spacing Scale
```
xs:  4px    (0.25rem)
sm:  8px    (0.5rem)
md:  16px   (1rem)
lg:  24px   (1.5rem)
xl:  32px   (2rem)
2xl: 48px   (3rem)
3xl: 64px   (4rem)
4xl: 96px   (6rem)
```

### Common Margins
- **Section padding:** 2xl (48px) vertical, xl (32px) horizontal
- **Card padding:** lg (24px)
- **Component padding:** md (16px)
- **Component gap:** md (16px) to lg (24px)

---

## 5. Shadows & Elevation

### Shadow System (Tailwind)
```
Shadow 1 (hover):     0 1px 2px 0 rgba(0, 0, 0, 0.05)
Shadow 2 (card):      0 4px 6px -1px rgba(0, 0, 0, 0.1)
Shadow 3 (modal):     0 10px 15px -3px rgba(0, 0, 0, 0.1)
Shadow 4 (dropdown):  0 20px 25px -5px rgba(0, 0, 0, 0.1)
Shadow 5 (focus):     0 25px 50px -12px rgba(0, 0, 0, 0.25)
```

### Elevation Usage
- **Base:** No shadow
- **Hover state:** Shadow 1-2
- **Cards/Panels:** Shadow 2
- **Modals/Dropdowns:** Shadow 3-4
- **Focus/Active:** Shadow 4-5

---

## 6. Buttons

### Button Styles

#### Primary Button
```
State: Default
  Background: Brand Blue (#1E40AF)
  Text: White (#F1F5F9)
  Padding: 12px 24px
  Border Radius: 6px
  Font: 500, 16px
  
State: Hover
  Background: Blue 900 (#1E3A8A)
  Shadow: Shadow 2
  
State: Active
  Background: Blue 950 (#172554)
  
State: Disabled
  Background: Slate 700 (#334155)
  Text: Slate 500 (#64748B)
```

#### Secondary Button
```
State: Default
  Background: Transparent
  Border: 2px Slate 600 (#475569)
  Text: Light (#F1F5F9)
  
State: Hover
  Background: Slate 800 (#1E293B)
  Border Color: Brand Blue (#1E40AF)
  
State: Active
  Background: Slate 700 (#334155)
```

#### Tertiary Button (Ghost)
```
State: Default
  Background: Transparent
  Text: Brand Blue (#1E40AF)
  
State: Hover
  Background: Slate-100 (light mode) / Slate-900 (dark mode)
  Text: Blue 600 (#2563EB)
```

#### Sizes
- **Large:** 16px 32px, font-size 16px
- **Medium:** 12px 24px, font-size 14px (default)
- **Small:** 8px 16px, font-size 12px

---

## 7. Form Elements

### Input Fields
```
Default State:
  Background: Slate-800 (#1E293B)
  Border: 1px Slate-700 (#334155)
  Text: Light (#F1F5F9)
  Padding: 12px 16px
  Border Radius: 6px
  Font: 16px

Focus State:
  Border: 2px Brand Blue (#1E40AF)
  Shadow: 0 0 0 3px rgba(30, 64, 175, 0.1)
  
Error State:
  Border: 2px Error Red (#EF4444)
  Helper Text: Red (#EF4444)
```

### Labels
```
Font Size: 14px (ui class)
Font Weight: 500
Color: Light (#F1F5F9)
Margin Bottom: 8px (sm)
Required Indicator: Red (#EF4444) "*"
```

### Placeholders
```
Color: Slate-500 (#64748B)
Font Style: Regular
Opacity: 0.7
```

---

## 8. Cards & Containers

### Card Style
```
Default:
  Background: Slate-900 (#1E293B)
  Border: 1px Slate-800 (#0F172A)
  Border Radius: 8px
  Padding: 24px (lg)
  Shadow: Shadow 2
  
Hover:
  Border Color: Slate-700 (#334155)
  Shadow: Shadow 3
  Transform: translateY(-4px)
  Transition: 200ms ease-out
```

### Container Width
```
Mobile (< 640px):   100% - 32px padding
Tablet (640px):     640px
Desktop (1024px):   1024px
Large (1280px):     1280px
```

---

## 9. Animations & Transitions

### Duration Standards
```
Instant:    50ms
Quick:      150ms
Base:       200ms
Slow:       300ms
Slower:     500ms
```

### Easing Functions
```
Linear:     cubic-bezier(0, 0, 1, 1)
Ease-In:    cubic-bezier(0.4, 0, 1, 1)
Ease-Out:   cubic-bezier(0, 0, 0.2, 1)
Ease-In-Out: cubic-bezier(0.4, 0, 0.2, 1)
```

### Common Animations
```
Fade In:           opacity 0 → 1 (200ms ease-out)
Slide Up:          translateY(20px) → 0 (300ms ease-out)
Bounce Hover:      scale(1) → 1.05 (150ms ease-out)
Rotate (Loader):   rotate(0deg) → 360deg (1.5s linear infinite)
Pulse:             opacity 1 → 0.5 → 1 (2s ease-in-out infinite)
```

### Hover Transitions
- All interactive elements: 200ms ease-out
- Micro-interactions: 150ms ease-out
- No animations under 50ms (feels instant)

---

## 10. Responsive Breakpoints

| Breakpoint | Width | Device |
|------------|-------|--------|
| Mobile (xs) | 320px - 639px | iPhone, small Android |
| Tablet (sm) | 640px - 767px | iPad Mini |
| Tablet (md) | 768px - 1023px | iPad, Tablet |
| Desktop (lg) | 1024px - 1279px | Laptop |
| Desktop (xl) | 1280px - 1535px | Desktop Monitor |
| 2K+ (2xl) | 1536px+ | Large Monitor |

### Responsive Strategy
- **Mobile-first:** Build for mobile, enhance for desktop
- **Touch-friendly:** Minimum 48px tap targets
- **Flexible layouts:** Use Flexbox/Grid, avoid fixed widths
- **Font scaling:** Slightly larger on desktop (16px → 18px body)
- **Container queries:** Use for component-level responsiveness

---

## 11. Accessibility (a11y) Standards

### Color Contrast
- **Normal Text:** 4.5:1 ratio (WCAG AA)
- **Large Text:** 3:1 ratio (WCAG AA)
- **UI Components:** 3:1 ratio

### Focus States
```
Default: 2px solid Brand Blue (#1E40AF)
Outline Offset: 2px
Applies to: Links, Buttons, Form inputs, Interactive elements
```

### Icons
- All icons paired with text labels or aria-labels
- Icon size: 24px (standard), 16px (inline), 32px (hero)
- Color: Match text color for accessibility

### Motion
- Respect `prefers-reduced-motion` media query
- Provide static alternative for essential animations
- Avoid auto-play for content

---

## 12. Component Library Checklist

### To Create
- [ ] Buttons (Primary, Secondary, Tertiary, sizes)
- [ ] Forms (Input, Textarea, Select, Checkbox, Radio)
- [ ] Cards (Standard, Interactive, Image)
- [ ] Headers (H1-H4, hero, section)
- [ ] Timeline (Vertical, Horizontal)
- [ ] Chips/Tags
- [ ] Badges
- [ ] Modals/Dialogs
- [ ] Dropdowns/Menus
- [ ] Tabs
- [ ] Accordion
- [ ] Toast/Notifications
- [ ] Skeleton Loaders
- [ ] Pagination
- [ ] Breadcrumbs
- [ ] Hero Section
- [ ] Footer
- [ ] Navigation Bar

---

## 13. Design Tokens (CSS Variables)

```css
:root {
  /* Colors */
  --color-primary: #1E40AF;
  --color-accent: #0D9488;
  --color-bg-dark: #0F172A;
  --color-bg-light: #1E293B;
  --color-text-light: #F1F5F9;
  --color-text-dark: #0F172A;
  --color-border: #334155;
  
  /* Typography */
  --font-family-sans: 'Inter', sans-serif;
  --font-family-mono: 'Fira Code', monospace;
  --font-size-body: 16px;
  --line-height-base: 1.6;
  
  /* Spacing */
  --space-xs: 4px;
  --space-sm: 8px;
  --space-md: 16px;
  --space-lg: 24px;
  --space-xl: 32px;
  --space-2xl: 48px;
  
  /* Shadows */
  --shadow-sm: 0 1px 2px 0 rgba(0, 0, 0, 0.05);
  --shadow-md: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
  --shadow-lg: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
  
  /* Transitions */
  --transition-quick: 150ms ease-out;
  --transition-base: 200ms ease-out;
  --transition-slow: 300ms ease-out;
  
  /* Border Radius */
  --radius-sm: 4px;
  --radius-md: 6px;
  --radius-lg: 8px;
  --radius-xl: 12px;
  --radius-full: 9999px;
}

@media (prefers-color-scheme: light) {
  :root {
    --color-bg-dark: #F8FAFC;
    --color-bg-light: #F1F5F9;
    --color-text-light: #0F172A;
    --color-text-dark: #F8FAFC;
    --color-border: #E2E8F0;
  }
}

@media (prefers-reduced-motion: reduce) {
  * {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
```

---

## 14. Usage Examples

### Component: Feature Card
```tsx
<Card className="hover:shadow-lg">
  <div className="flex items-center gap-lg mb-lg">
    <Icon size={32} className="text-primary" />
    <h4 className="h4">{title}</h4>
  </div>
  <p className="body text-slate-400">{description}</p>
  <Button variant="primary" size="sm" className="mt-lg">
    Learn More
  </Button>
</Card>
```

### Component: Timeline Item
```tsx
<div className="flex gap-lg">
  <div className="flex flex-col items-center">
    <div className="w-4 h-4 bg-primary rounded-full" />
    <div className="w-1 h-24 bg-border" />
  </div>
  <div>
    <h4 className="h4">{title}</h4>
    <p className="caption text-slate-500">{date}</p>
    <p className="body mt-sm">{description}</p>
  </div>
</div>
```

---

**Design System Status:** ✅ Complete  
**Figma/Adobe XD File:** (To be created)  
**Last Updated:** 2026-11-11
