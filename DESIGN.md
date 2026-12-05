---
name: AR Trade International
description: Toner, printers, copiers and servicing for offices and shops in Dhaka, sold plainly and honestly since 2011.
colors:
  counter-navy: "#0b1631"
  counter-navy-deep: "#13265a"
  ink: "#16181d"
  muted-slate: "#5d6270"
  faint-slate: "#646a78"
  warm-paper: "#f6f5f2"
  surface-white: "#ffffff"
  panel-mist: "#f7f9fc"
  price-mist: "#f1f4f9"
  hairline: "#e1e6ef"
  hairline-soft: "#eef1f6"
  signal-blue: "oklch(0.52 0.19 258)"
  link-blue: "oklch(0.5 0.15 252)"
  sale-rose: "oklch(0.57 0.22 350)"
  stock-green: "oklch(0.45 0.15 150)"
  alert-red: "oklch(0.48 0.17 25)"
  admin-canvas: "#f5f7fb"
typography:
  display:
    fontFamily: "'Bricolage Grotesque', Manrope, sans-serif"
    fontSize: "clamp(32px, 4vw, 52px)"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "'Bricolage Grotesque', Manrope, sans-serif"
    fontSize: "clamp(30px, 3.4vw, 44px)"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.025em"
  title:
    fontFamily: "'Bricolage Grotesque', Manrope, sans-serif"
    fontSize: "clamp(20px, 2.2vw, 26px)"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  price:
    fontFamily: "'Bricolage Grotesque', Manrope, sans-serif"
    fontSize: "30px"
    fontWeight: 800
    lineHeight: 1.1
    fontFeature: "'tnum'"
  body:
    fontFamily: "Manrope, 'Hind Siliguri', system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  body-bangla:
    fontFamily: "'Hind Siliguri', Manrope, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "'JetBrains Mono', monospace"
    fontSize: "12px"
    fontWeight: 400
    letterSpacing: "0.1em"
rounded:
  sm: "8px"
  md: "12px"
  lg: "14px"
  xl: "22px"
  pill: "999px"
spacing:
  xs: "6px"
  sm: "10px"
  md: "14px"
  lg: "22px"
  xl: "28px"
  section: "48px"
components:
  button-primary:
    backgroundColor: "{colors.counter-navy}"
    textColor: "{colors.surface-white}"
    rounded: "{rounded.sm}"
    height: "46px"
    padding: "0 18px"
  button-primary-hover:
    backgroundColor: "{colors.link-blue}"
    textColor: "{colors.surface-white}"
  button-outline:
    backgroundColor: "{colors.surface-white}"
    textColor: "{colors.counter-navy}"
    rounded: "{rounded.sm}"
    height: "46px"
    padding: "0 18px"
  button-ghost:
    backgroundColor: "{colors.surface-white}"
    textColor: "{colors.counter-navy}"
    rounded: "{rounded.sm}"
    padding: "11px 16px"
  info-chip:
    backgroundColor: "{colors.panel-mist}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    height: "36px"
    padding: "0 12px"
  input-field:
    backgroundColor: "{colors.warm-paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "12px 14px"
  panel:
    backgroundColor: "{colors.surface-white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "14px"
  price-box:
    backgroundColor: "{colors.price-mist}"
    textColor: "{colors.counter-navy}"
    rounded: "{rounded.sm}"
    padding: "8px 14px"
  admin-button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.surface-white}"
    rounded: "{rounded.pill}"
    padding: "8px 14px"
---

# Design System: AR Trade International

## Overview

**Creative North Star: "The Trusted Counter"**

The site behaves like the counter of a good printer-supply shop in Dhaka: the product is on the counter, the price is written plainly beside it, and the terms (delivery, payment, warranty) are spelled out without salesmanship. The owner's standing direction is "clear, not fancy" (2026-12-05). Decoration never stands between the shopper and the three facts they came for: is this the right part for my machine, what does it cost, and when will it arrive.

Navy is the shop's sign above the door. It marks the header, the main action and the prices, and little else. Everything else sits on white boxes with thin hairline borders on a warm paper background. Density is moderate: office buyers compare part numbers and specifications, so tables and lists are welcome, but every row keeps enough air to be read on a phone in daylight.

Both languages are first-class. Bangla text (Hind Siliguri) and English text (Manrope) share every layout, and no component may depend on English word lengths.

**Key Characteristics:**
- Navy for identity and action; white panels with hairline borders for everything else.
- Flat surfaces. Shadows only on things that float above the page.
- Information in a fixed order: name, price, stock, key specifications, buy, terms.
- Plain specification tables grouped by topic, the way a parts catalogue reads.
- Bangla and English treated as equals in every component.

## Colors

A restrained palette: one deep navy, warm neutrals, and a few signal colours that each carry one meaning.

### Primary
- **Counter Navy** (`counter-navy`): the brand. Header bar, primary buttons, prices, links that act, the selected state of tabs and chips.
- **Counter Navy Deep** (`counter-navy-deep`): the second stop in the header and footer; never used for text on white.

### Secondary
- **Signal Blue** (`signal-blue`): link hover, focus rings (lighter variant `oklch(0.62 0.17 255)`), active borders. A hint of action, never a fill for large areas.
- **Link Blue** (`link-blue`): hover state of primary buttons and inline links inside product content.

### Tertiary
- **Sale Rose** (`sale-rose`): discount badges and the wishlist "on" state only. Its meaning is "money off"; never use it for errors or decoration.
- **Stock Green** (`stock-green`): "In stock", "You save", Yes in warranty rows, WhatsApp contacts.
- **Alert Red** (`alert-red`): errors and required-field stars. Out-of-stock uses a muted grey, not red.

### Neutral
- **Ink** (`ink`): headings and body text on white.
- **Muted Slate** (`muted-slate`): secondary text, breadcrumbs, captions.
- **Faint Slate** (`faint-slate`): struck-through old prices, placeholders; still 4.5:1 or more on white and the light tints.
- **Warm Paper** (`warm-paper`): the page background and resting input fill.
- **Surface White** (`surface-white`): every panel, card, table and dialog body.
- **Panel Mist** (`panel-mist`): panel headers, table group cells, info chips.
- **Price Mist** (`price-mist`): the special-price box.
- **Hairline** / **Hairline Soft** (`hairline`, `hairline-soft`): panel borders and row dividers.

### Named Rules
**The Sign Above The Door Rule.** Navy marks identity and the one main action per view. If a screen has three navy buttons, two of them are wrong.

**The One Meaning Rule.** Rose means a discount, green means available or saved, red means a problem. A colour never borrows another's meaning.

## Typography

**Display Font:** Bricolage Grotesque (with Manrope, sans-serif)
**Body Font:** Manrope (with Hind Siliguri, system-ui)
**Bangla Font:** Hind Siliguri (with Manrope)
**Label/Mono Font:** JetBrains Mono, for codes, part numbers and data only

**Character:** a sturdy grotesque for headings and prices that reads like shop signage, over a calm humanist sans that stays legible at 13–14px on phones. Bangla runs in Hind Siliguri at a slightly taller line height.

### Hierarchy
- **Display** (800, `clamp(32px, 4vw, 52px)`, line-height 1): page titles on landing and category pages.
- **Headline** (800, `clamp(30px, 3.4vw, 44px)`, line-height 1): section headings on the home page.
- **Title** (700, `clamp(20px, 2.2vw, 26px)`, line-height 1.3): the product name on the product page, written as the full name in one heading.
- **Price** (800, 30px, tabular figures): the selling price. Old prices are 17px, struck through, in Faint Slate.
- **Body** (400, 14px, line-height 1.5): descriptions, lists, table cells (13–13.5px in dense tables and side lists).
- **Label** (mono, 12px, letter-spacing 0.1em): part numbers, SKUs and order numbers. Not for decorative section labels.

### Named Rules
**The Plain Name Rule.** A product name is shown exactly as written, in one heading, never split into styled halves.

**The Real Numbers Rule.** Prices, quantities and counts use tabular figures so columns line up.

## Layout

Content sits in a centred container up to 1600px wide with 28px side padding (14px on phones). Sections are separated by 48px.

The product page is the reference layout:
- **First row:** gallery on the left, information column on the right (two columns above 1000px).
- **Lower row:** specification tabs and reviews on the left, a 360px side column on the right with "Similar products" and then "How to order". Below 1100px it becomes one column, with the side column after the main content.
- **Bottom:** offer products as a card grid (two per row on phones), then best sellers.

Spacing steps are 6, 10, 14, 22 and 28px. Groups of related items use 8–10px gaps; separate groups use 18–22px. Lists of products are grids with `minmax` columns, never fixed counts, so Bangla and English names both fit.

## Elevation & Depth

The system is flat (owner decision, 2026-12-05). Surfaces rest on the page with a 1px hairline border and no shadow. Depth is shown by placement and tint (white panels on warm paper, mist headers on white panels), not by light. Shadows exist only for things that genuinely float above the page: dialogs, drawers, the sticky buy bar, dropdown suggestion lists and the floating cart and chat buttons.

### Shadow Vocabulary
- **Floating panel** (`box-shadow: 0 40px 90px -30px rgba(11,22,49,.6)`): admin dialogs and drawers.
- **Floating control** (`box-shadow: 0 10px 20px -10px rgba(11,22,49,.5)`): floating cart and chat buttons, the sticky buy bar.

### Named Rules
**The Flat Counter Rule.** Nothing that sits in the page flow casts a shadow, lifts on hover or glows. Hover is shown with a border colour change. Product cards, trust tiles and spec rows that still lift or glow are older work to be flattened, not a pattern to copy.

## Shapes

Gently rounded and consistent:
- **Small (8px):** buttons, chips, price boxes and thumbnails.
- **Medium (12–14px):** panels, tab boxes and side lists.
- **Large (22px):** only older product cards and dialogs.
- **Pill (999px):** status badges, discount badges, the language switch and admin buttons.

Borders are always 1px hairlines; a secondary button uses a 1.5px navy border. No one-sided accent bars, no cut corners, no decorative blobs.

## Components

### Buttons
- **Shape:** gently rounded (8px) in the storefront; pill (999px) in the admin.
- **Primary:** Counter Navy fill, white text, 46px tall in the buy box, 700–800 weight. One per view.
- **Secondary (outline):** white fill, 1.5px navy border, navy text ("Buy now" beside "Add to cart").
- **Ghost:** white fill, light grey border, navy text, for "Back", "Compare" and similar.
- **Hover / Focus:** hover brightens the fill slightly or tints the outline. No lift or glow. Keyboard focus shows a 2px Signal Blue outline with 2px offset.
- **Square icon buttons:** 46×46, white, hairline border (wishlist, compare); "on" uses the Sale Rose tint for wishlist and navy for compare.

### Chips
- **Info chips** ("Payment method", "Shipping & charge", "Order procedure"): Panel Mist fill, hairline border, 36px tall, 16px line icon plus text. They open the matching tab or section; they are never decoration.
- **Badges:** discount in Sale Rose pill, "New" in a warm yellow pill, stock text in Stock Green.

### Cards / Containers
- **Corner Style:** 12–14px.
- **Background:** Surface White on Warm Paper.
- **Shadow Strategy:** none (see The Flat Counter Rule).
- **Border:** 1px Hairline; panel headers in Panel Mist with a hairline below.
- **Internal Padding:** 12–20px.

### Inputs / Fields
- **Style:** 1px warm grey border (`#cfccc4`), 12px radius, Warm Paper fill at rest.
- **Focus:** border turns Counter Navy and the fill turns white.
- **Error:** pale red panel with Alert Red text that names the problem and the fix.

### Navigation
The navy header carries the logo, search and account. Below it is the category bar with dropdowns. On phones a left drawer lists the same categories as plain rows with chevrons. Breadcrumbs sit above the page title in Muted Slate.

### Specification Table (signature)
One table grouped by topic (General, Compatibility, Physical description, Warranty, Additional info):
- Each group name sits in a Panel Mist cell spanning its rows.
- Label column in bold Ink, value column in regular text.
- Rows separated by Hairline Soft.
- On phones each group becomes a heading row, followed by two-column label/value rows.
- The same fact never appears twice under two names.

### Price Block (signature)
"Special price" in a Price Mist box with the large navy price; "Regular price" beside it, struck through; "You save ৳X (Y%)" in Stock Green. One line below it gives VAT, delivery and the warranty claim, then the stock line.

### Similar Products List (signature)
A side panel with a Panel Mist header. Each row shows an 84×72 thumbnail, a two-line name, the price, a small navy "Add to cart" (or "View" when it cannot be bought online) and a compare toggle.

### Admin Console
The admin follows `client/src/admin/STYLE_GUIDE.md` for page structure (summary cards, filter card, slim toolbar, table, pager). Visually:
- **Canvas:** Admin Canvas (`admin-canvas`) behind white cards.
- **Buttons:** Ink pills; the main action uses the blue gradient `a-btn grad`, the one place a gradient remains by design.
- **Tables:** pale blue mono header band.
- **Dialogs:** centred, 22px radius, with the floating-panel shadow.

Staff screens are tools: speed and clarity come before decoration.

## Do's and Don'ts

### Do:
- **Do** show name, price, stock and key specifications before anything promotional on a product page.
- **Do** use 1px hairline borders (`#e1e6ef`) and white panels to separate content instead of shadows.
- **Do** keep one navy primary action per view, with an outline button for the second choice.
- **Do** use tabular figures for prices, quantities and counts.
- **Do** test every component with a long Bangla string and a long English product name on a 390px-wide screen.
- **Do** use drawn SVG line icons (1.8–1.9 stroke) for new icons, like `CartIcon` and the info-chip icons.

### Don't:
- **Don't** add gradients, glows, hover lifts or decorative blobs to storefront surfaces; the owner removed them as "fancy style".
- **Don't** add new mono uppercase kicker labels above headings; the heading carries itself. The existing `.kicker` labels are legacy.
- **Don't** use emoji or Unicode glyphs as icons in new work (the cart once showed a house symbol).
- **Don't** show testimonials, client logos, certificates or other proof until the owner sends the real files.
- **Don't** repeat a specification row under a second name, or split a product name into styled halves.
- **Don't** use Sale Rose for anything except discounts and the wishlist state.
