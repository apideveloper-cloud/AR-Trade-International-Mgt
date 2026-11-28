// Values the page renderer, the sitemaps and the routes share.

export const LOGO = '/api/uploads/site/artrade-logo.png';

/** Pages of the signed-in or one-visitor kind: they exist, but are never offered to search engines. */
export const PRIVATE = /^\/(cart|checkout|success|account|login|track|wishlist|compare|reset|prefs|review|admin|hub|email|field)(\/|$)/;

/** A brand page with fewer products than this is thin content: noindex,follow and left out of the sitemap (the data has stray model names in the brand field). */
export const MIN_BRAND_PRODUCTS = 3;

/** The fixed public pages: path -> [title, description]. */
export const STATIC = {
  '/': ['AR Trade International | Printers, Toner & Copiers in Dhaka', 'Buy printer toner, ink, copiers, printers and computer accessories online in Bangladesh. Printer servicing and fast delivery in Dhaka.'],
  '/shop': ['Toner, Ink, Printers & Copiers in Bangladesh | AR Trade', 'Browse toner cartridges, ink, printers, photocopiers and parts with best prices in Bangladesh. Fast delivery in Dhaka.'],
  '/services': ['Printer & Photocopier Servicing in Dhaka | AR Trade', 'Printer, photocopier and office-machine repair, servicing and maintenance contracts in Dhaka, Bangladesh.'],
  '/about': ['About AR Trade International — Since 2011, Dhaka', 'AR Trade International supplies toner, printers, copiers and office equipment and offers servicing in Dhaka, Bangladesh since 2011.'],
  '/contact': ['Contact AR Trade International — Santinagar, Dhaka', 'Call, WhatsApp, email or visit AR Trade International at 159 Santinagar, Dhaka-1217 for quotes, orders and printer servicing.'],
  '/faq': ['Frequently Asked Questions | AR Trade International', 'Answers about ordering, delivery, payment, warranty and servicing at AR Trade International.'],
  '/offers': ['Offers & Deals on Toner and Printers | AR Trade International', 'Current offers and discounts on toner, ink, printers and copiers in Bangladesh.'],
  '/blog': ['Blog — Printer, Toner & Office Tips | AR Trade', 'Guides and articles on printers, toner cartridges, copiers and office equipment from AR Trade International.'],
  '/careers': ['Careers at AR Trade International', 'Open positions and internships at AR Trade International, Dhaka.']
};
