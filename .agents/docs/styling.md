# Styling - Tailwind CSS v4 & Accessible UI

## Main Rules
- This project uses **Tailwind CSS v4** with `@import "tailwindcss";` and `@theme inline` inside `app/globals.css`. Do not add a legacy v3 `tailwind.config.js` or mix v3/v4 configuration syntax.
- Define shared design tokens (colors, typography, semantic hazard/safety tokens) in `app/globals.css` under `@theme` so styling stays consistent across components.
- Use Tailwind CSS utility classes for layout, spacing, typography, colors, and responsive styling (`sm:`, `md:`, `lg:`, `xl:`).
- Use `next/font` (configured in `app/layout.tsx`) for web fonts, `next/image` for images, and `next/link` (`<Link>`) for internal navigation.
- Prefer component reuse over repeating large blocks of markup.
- Avoid inline `style` props for static styling. Dynamic values (such as computed map overlay dimensions or coordinates) may use inline styles when necessary.
- Avoid `!important` and conflicting utility classes.
- Respect `prefers-reduced-motion: reduce` for all non-essential animations.
- Do not add styling or animation dependencies without a clear need.
- Follow `/antislop` rules (and `DESIGN.md`, if present) when designing or editing UI.

## Example: React + TypeScript + Tailwind

```tsx
interface ActionButtonProps {
  children: React.ReactNode;
  disabled?: boolean;
  onClick?: () => void;
}

export function ActionButton({
  children,
  disabled = false,
  onClick,
}: ActionButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="min-h-11 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition
                 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2
                 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {children}
    </button>
  );
}
```

Use the example as a structural reference, not as a requirement to use this exact color or component.

## HTML, Navigation, and Disaster-Grade Accessibility
- Use semantic elements: `header`, `nav`, `main`, `section`, `aside`, and `footer`.
- Use `<button>` for actions, `<Link>` (`next/link`) for internal navigation, and `<a rel="noopener noreferrer" target="_blank">` for external links.
- Associate every form field with a visible `<label>` and clear validation feedback.
- Ensure keyboard focus is always visible and all text meets WCAG AA contrast (at least 4.5:1 for normal text, 3:1 for large text), including overlays rendered on top of maps.
- Meet minimum 44x44px touch targets on mobile and tablet screens, especially for emergency confirmation buttons and map controls.
- **Never convey disaster alert levels or family safety statuses with color alone**: always pair color with a clear text label and distinct icon (for example, MAGMA alert levels Normal / Waspada / Siaga / Awas, and family states Aman / Butuh Bantuan / Belum Konfirmasi).
- Add descriptive `alt` text to meaningful images; use `alt=""` for decorative images and `aria-hidden="true"` on decorative icons.
