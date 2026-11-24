# Typography & Visual Theme Guidelines

Apply these rules across all existing and future components, views, modals, tables, and reports:

1. **Brand Theme**:
   - Standard / Rich Orange-Yellow theme (warm amber, gold, and burnt orange accents).
   - Active navigation tab: `bg-gradient-to-r from-amber-500 to-orange-600 text-white font-medium` with white icon.
   - Inactive tabs: `text-slate-600 hover:text-amber-700 hover:bg-amber-50/60 font-normal`.
   - Top brand accent line: `h-1 w-full bg-gradient-to-r from-amber-400 via-orange-500 to-amber-500`.

2. **Font Family & Base Size**:
   - Primary: `"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`
   - Monospace: `"JetBrains Mono", monospace`
   - Base root: `16.5px` on `html`

3. **Card Labels**:
   - Card labels must NEVER be bold: use `font-normal text-[12px] sm:text-[12.5px] text-slate-600`.
   - Units: `font-normal text-[11px] sm:text-[11.5px] text-slate-400`.
   - Figures: `font-semibold text-[26.5px] sm:text-[28.5px] text-slate-900 tabular-nums`.
