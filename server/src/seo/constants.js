// Values the page renderer, the sitemaps and the routes share.

export const LOGO = '/api/uploads/site/artrade-logo.png';
/** The picture shown when a link to a page without its own picture is shared (client/public, 1200x630). */
export const SHARE_IMAGE = '/share-image.jpg';

/** Pages of the signed-in or one-visitor kind: they exist, but are never offered to search engines. */
export const PRIVATE = /^\/(cart|checkout|success|account|login|track|wishlist|compare|reset|prefs|review|admin|hub|email|field)(\/|$)/;

/** A brand page with fewer products than this is thin content: noindex,follow and left out of the sitemap (the data has stray model names in the brand field). */
export const MIN_BRAND_PRODUCTS = 3;

/** The fixed public pages: path -> [title, description]. */
export const STATIC = {
  '/': ['AR Trade International | Printers, Toner & Copiers in Dhaka', 'Shop printer toner, ink, copiers, printers and computer accessories in Bangladesh. Printer servicing and fast delivery in Dhaka. Order online or call today.'],
  '/shop': ['Toner, Ink, Printers & Copiers in Bangladesh | AR Trade', 'Browse toner cartridges, ink, printers, photocopiers and spare parts in Bangladesh. Order online from AR Trade International, with fast delivery in Dhaka.'],
  '/services': ['Printer & Photocopier Servicing in Dhaka | AR Trade', 'Printer, photocopier and office-machine repair, servicing and maintenance contracts in Dhaka. Call AR Trade International or book your service online.'],
  '/about': ['About AR Trade International — Since 2011, Dhaka', 'AR Trade International has supplied toner, printers, copiers and office equipment, with servicing, in Dhaka, Bangladesh since 2011. Learn more about us.'],
  '/contact': ['Contact AR Trade International — Santinagar, Dhaka', 'Call, WhatsApp, email or visit AR Trade International at 159 Santinagar, Dhaka-1217 for price quotes, product orders and printer servicing. Talk to us.'],
  '/faq': ['Frequently Asked Questions | AR Trade International', 'Answers about ordering, delivery, payment, warranty and servicing at AR Trade International, Dhaka. Check them before you order, or call with a question.'],
  '/offers': ['Offers & Deals on Toner and Printers | AR Trade International', 'See current offers and discounts on toner, ink, printers and copiers in Bangladesh from AR Trade International, Dhaka. Order online or call for details.'],
  '/blog': ['Blog — Printer, Toner & Office Tips | AR Trade', 'Guides and articles on printers, toner cartridges, copiers and office equipment from AR Trade International. Read buying advice and tips to save costs.'],
  '/careers': ['Careers at AR Trade International', 'Open positions and internships at AR Trade International in Dhaka. See the roles we are hiring for, what each job involves and how to apply online today.']
};
