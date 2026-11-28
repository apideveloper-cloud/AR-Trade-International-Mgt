/** Empty product form values. */
export const BLANK_PRODUCT = { warranty: true, name: '', brand: '', cat: '', price: '', old: '', stock: 10, img: '', part: '', gtin: '', tech: '', color: '', yield: '', compat: '', spec: '', description: '', gallery: [], metaTitle: '', metaDesc: '', metaKeywords: '' };

/** The fields the product form really edits. Everything else on a product (stock, the SEO title, description, keywords and noindex, sale end, stock status ...)
 *  is changed elsewhere, also while this form is open, so the form must never send its old copy of them back. */
const FORM_FIELDS = ['name', 'brand', 'cat', 'part', 'gtin', 'price', 'old', 'warranty', 'tech', 'color', 'yield', 'spec', 'compat', 'description', 'gallery', 'img'];
/** Only what the person changed: { field: value }. */
export const changedFields = (form, saved) => Object.fromEntries(FORM_FIELDS.filter(k => k in form && JSON.stringify(form[k]) !== JSON.stringify(saved[k])).map(k => [k, form[k]]));

/** "Name: value" lines -> [{ name, value }] (lines without a colon are dropped). */
export const parseSpecs = text => text.split('\n').map(l => { const i = l.indexOf(':'); return i > 0 ? { name: l.slice(0, i), value: l.slice(i + 1) } : null; }).filter(Boolean);

/** [{ name, value }] -> "Name: value" lines for the specifications box. */
export const specsToText = specs => (specs || []).map(s => `${s.name}: ${s.value}`).join('\n');
