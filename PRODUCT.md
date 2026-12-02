# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Two customer groups matter equally (confirmed by the owner):

- **Office buyers:** admin and procurement staff at companies and offices in Dhaka. They buy toner, printers, copier supplies and servicing, often in bulk or by quotation.
- **Individuals and small shops:** people buying one cartridge, ink bottle or printer at a time.

There are also internal users:

- **Staff:** they run the admin console (`/admin`) every day for orders, catalogue, inventory, quotations, customers, content, marketing and SEO. Access depends on the role; see `ROLE_MATRIX.md`.
- **Riders and dispatchers:** they use the delivery hub (`/hub`).
- **Field staff:** they use a separate Flutter app through `/api/field/*`.

## Product Purpose

AR Trade International sells and services office printing equipment in Bangladesh. This one codebase has four parts:

- the storefront (`/`): catalogue, cart, checkout with map-priced delivery, customer accounts, blog and chat assistant;
- the admin console (`/admin`);
- the delivery hub (`/hub`) and email marketing (`/email`);
- the field-app API.

Success means a visitor quickly finds the right genuine consumable for their machine, then orders it or asks for a quotation, and staff can process that order fast.

## Positioning

All four points are confirmed by the owner:

- **Genuine products:** original supplies.
- **Service and repair:** printer and copier servicing by its own technicians, not only selling.
- **Fast delivery in Dhaka:** the company's own riders.
- **Trusted since 2011:** in Dhaka since 2011, with corporate clients.

## Operating Context

- **Two kinds of buying:** customers order through the cart and checkout. Offices often go through quotations, and the admin console has a quotation flow with shareable links.
- **Delivery:** riders handle it, and dispatch runs from the hub board. Order tracking covers riders and couriers.
- **Staff work:** staff spend long sessions in admin data grids. The grids show 15 rows per page and have filters and exports.

## Capabilities and Constraints

- **Stack:** React 18 and Vite on the client; Express 4 and MySQL 8 on the server.
- **Languages:** every customer-facing and staff screen must work in both Bangla and English.
- **Phones first:** most visitors use phones, often on slow mobile data, so page weight and speed matter.
- **Admin screens:** speed and clarity come before decoration.
- **SEO:** the site is search-optimised, with slug URLs, JSON-LD and sitemaps. Products without an image are not published.
- **Bot block:** AI crawlers, SEO crawlers and scraping tools are blocked by a switch (`block_Val`).

## Brand Commitments

- **Name:** "AR Trade International". The short form "AR Trade" is used in titles.
- **Logo and colours:** keep the current logo and brand colours (owner decision). The assets are in `client/public/` (`brand/`, `ar-icon-round.png`, `admin-logo-light.png`, `icon-*.png`, `share-image.jpg`).

## Evidence on Hand

- **Real catalogue:** about 2,100 products with images, prices, brands and categories, stored in the database.
- **Real company facts:** "Since 2011 · Dhaka" and the about-page copy.
- **Missing:** no confirmed testimonials, client logos, certifications or press. Do not invent them. Claims such as "genuine" must stay accurate for each product.

## Product Principles

1. **Find the right part fast.** Model, part number and brand search come first, for both customer groups.
2. **Earn trust with true facts:** genuine supply, servicing, the company's own delivery and the 2011 history. Never use invented proof.
3. **Design for a phone on slow data.** Assume a phone screen and a slow connection first, then widen.
4. **Treat both languages equally.** Bangla and English layouts are tested, not translated as an afterthought.
5. **Staff screens are tools.** Fast, plain and consistent beats expressive.

## Accessibility & Inclusion

- **Text:** must stay readable in both Bangla and English script, and work with Bangla fonts.
- **Small screens:** touch targets and contrast must suit small phones used outdoors.
- **Owner's minimum:** no formal standard has been named. WCAG 2.1 AA contrast and keyboard focus are the working minimum, set in earlier audits.
