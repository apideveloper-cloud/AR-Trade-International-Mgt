import { AutoRail } from '../../components/CategoryRails.jsx';
import './product-extra.css';
import { useLang } from '../../storeLang.jsx';

/** Bottom of the product page: discounted products in a row that scrolls by itself, with a link to every offer. */
export default function OfferProducts({ items }) {
  const { t } = useLang();
  if (!items.length) return null;
  return (
    <div className="pfx-related pfx-offers">
      <AutoRail items={items} moreTo="/offers" moreText={t('All offers →', 'সব অফার →')} head={<h2>{t('Offer products', 'অফারের পণ্য')}</h2>} />
    </div>
  );
}
