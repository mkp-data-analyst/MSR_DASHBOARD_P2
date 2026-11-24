# Auto Xperts MSR BI Design, Typography & Theme Rules

## 1. Brand Theme: Standard / Rich Orange-Yellow Theme (CRITICAL RULE)
Whenever creating, editing, or styling ANY views, modals, charts, cards, tables, or UI components:
- **Theme Palette**: Rich Orange-Yellow theme (warm amber, gold, and vibrant burnt/tangerine orange tokens combined with crisp high-contrast white or deep slate).
- **Active Navigation Pill Tab**: Always style active tabs in rich Orange-Yellow with crisp white text and white icon:
  `bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-xs font-medium text-[12.5px] sm:text-[13.5px]`.
- **Inactive Navigation Tabs**: Clean slate text with warm hover states:
  `text-slate-600 hover:text-amber-700 hover:bg-amber-50/60 font-normal text-[12.5px] sm:text-[13.5px]`.
- **Top Brand Accent Line**: Subtle top gradient strip on the main header: `h-1 w-full bg-gradient-to-r from-amber-400 via-orange-500 to-amber-500`.
- **Pills, Badges & Focus Rings**: Use warm amber/orange accents (`bg-amber-50 text-amber-900 border-amber-200`, `focus:ring-amber-500/20 focus:border-amber-500`).

## 2. Global Typography & Font Family Standards
- **Primary Font Family**: Always use `"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`.
- **Monospace Font Family**: Always use `"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace` for numbers, invoice IDs, and timestamps.
- **Global Base Font Size**: Set `html { font-size: 16.5px; }` in `src/index.css` for a subtle, crisp ~3% magnification across all `rem` units.
- **Rendering & Smoothing**: Always maintain `-webkit-font-smoothing: antialiased`, `-moz-osx-font-smoothing: grayscale`, `text-rendering: optimizeLegibility`, and `font-feature-settings: "cv02", "cv03", "cv04", "cv11", "tnum" 0`.

## 3. Card Labels & Metrics Rules (DO NOT USE BOLD LABELS)
- **Card Titles & Metric Labels**: MUST NOT BE BOLD. Always use `font-normal text-[12px] sm:text-[12.5px] text-slate-600 tracking-tight`. Never use `font-bold` on KPI card labels.
- **Metric Unit Labels**: Always use subtle, non-bold text: `font-normal text-[11px] sm:text-[11.5px] text-slate-400 ml-1`.
- **Main Metric Figures**: Clean, sharp semi-bold tabular figures: `font-semibold text-[26.5px] sm:text-[28.5px] text-slate-900 tracking-tight leading-none mt-1.5 mb-1.5 tabular-nums`.
- **Delta Percentage Lines**: Crisp medium weight: `text-[11.5px] sm:text-[12px] font-medium leading-none` (`text-[#059669]` for positive, `text-[#dc2626]` for negative).

## 4. Headers, Tables & Status Badges
- **Section Headers (h2)**: `text-[17.5px] sm:text-[18.5px] font-semibold text-slate-900 tracking-tight leading-snug`.
- **Subheaders**: `text-[12px] sm:text-[12.5px] text-slate-500 font-normal tracking-tight`.
- **Status Pills / Indicators**: `text-[11px] sm:text-[11.5px] font-medium px-2.5 py-0.5 rounded-full`.
- **Action Buttons**: `text-[12.5px] font-medium px-3.5 py-1.5 rounded-lg`.
- **Table Headers (th)**: `text-[11.5px] font-medium text-slate-600 uppercase tracking-wider bg-slate-50`.
- **Table Rows (td)**: Primary text `font-medium text-[12.5px] sm:text-[13px] text-slate-800/90`, secondary `text-[11.5px] text-slate-400 font-normal`.

## 5. Layout Constraints
- **Full Edge-to-Edge**: Always use full-bleed layouts (`w-full px-4 sm:px-6`). Never add `max-w-7xl` or wide centering side margins on the main dashboard.
- **Browser Window Title**: Web tab title MUST remain `AUTO XPERTS 𝗠𝗦𝗥 BI` (with bold Unicode `𝗠𝗦𝗥`).
