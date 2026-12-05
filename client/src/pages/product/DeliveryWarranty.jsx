import { fmt } from '../../api.js';
import { useLang } from '../../storeLang.jsx';

const TRACK = [['Order placed', 'অর্ডার দেওয়া হয়েছে'], ['Confirmation call', 'কনফার্মেশন কল'], ['Packed & dispatched', 'প্যাক করে পাঠানো হয়েছে'], ['Delivered', 'ডেলিভারি সম্পন্ন']];

/** The "Delivery & warranty" tab: fee table, order tracker and warranty cover. `warranty` false: the item has none, so no cover list. */
export default function DeliveryWarranty({ dlv, site, genuine, warranty = true }) {
  const { t } = useLang();
  return (
    <div className="dw">
      <section className="dw-card">
        <header><h3>{t('Delivery options', 'ডেলিভারির ধরন')}</h3><span>{t('Cash on delivery available', 'ক্যাশ অন ডেলিভারি আছে')}</span></header>
        <table>
          <thead><tr><th>{t('Destination', 'গন্তব্য')}</th><th>{t('Delivery time', 'ডেলিভারির সময়')}</th><th>{t('Fee', 'চার্জ')}</th></tr></thead>
          <tbody>
            <tr><td><b>{t('Inside Dhaka', 'ঢাকার ভেতরে')}</b><small>{t('Order before 2 PM for same-day', 'একই দিনে পেতে দুপুর ২টার আগে অর্ডার করুন')}</small></td><td>{t('Same day', 'একই দিনে')}</td><td><em className="free">{t('FREE', 'ফ্রি')}</em> {t(`within ${dlv.freeKm} km`, `${dlv.freeKm} কিমির মধ্যে`)}<small>{t(`then ${fmt(dlv.tiers[0].fee)} up to ${fmt(dlv.maxFee)} by distance`, `এরপর দূরত্ব অনুযায়ী ${fmt(dlv.tiers[0].fee)} থেকে ${fmt(dlv.maxFee)} পর্যন্ত`)}</small></td></tr>
            <tr><td><b>{t('Outside Dhaka', 'ঢাকার বাইরে')}</b><small>{t('Courier, on condition', 'কুরিয়ার, কন্ডিশনে')}</small></td><td>{t('1–3 working days', '১–৩ কর্মদিবস')}</td><td>{fmt(site.outsideFee)}</td></tr>
          </tbody>
        </table>
        <ol className="dw-track">
          {TRACK.map(([en, bn], i) => <li key={en}><i>{i + 1}</i><span>{t(en, bn)}</span></li>)}
        </ol>
      </section>
      <section className="dw-card">
        <header><h3>{t('Warranty & returns', 'ওয়ারেন্টি ও রিটার্ন')}</h3>{genuine && <span>{t('100% original product', '১০০% আসল পণ্য')}</span>}</header>
        {!warranty ? <p className="dw-none">{t('No warranty on this item.', 'এই পণ্যে কোনো ওয়ারেন্টি নেই।')}</p> : <div className="dw-cols">
          <div><h4 className="ok">{t('Covered', 'যা কভার করে')}</h4><ul><li>{t('Manufacturer defects', 'উৎপাদনজনিত ত্রুটি')}</li><li>{t('Warranty per manufacturer & BCS policy', 'নির্মাতা ও BCS নীতিমালা অনুযায়ী ওয়ারেন্টি')}</li>{genuine && <li>{t('Genuine, sealed original stock', 'আসল, সিল করা অরিজিনাল স্টক')}</li>}</ul></div>
          <div><h4 className="no">{t('Not covered', 'যা কভার করে না')}</h4><ul><li>{t('Physical damage', 'ভেঙে যাওয়া বা শারীরিক ক্ষতি')}</li><li>{t('Water damage', 'পানিতে ক্ষতি')}</li><li>{t('Burn damage', 'পুড়ে যাওয়া')}</li></ul></div>
        </div>}
        <div className="dw-foot"><i>i</i>{t('Prices of tech products may change without notice due to market volatility.', 'বাজারের ওঠানামার কারণে প্রযুক্তি পণ্যের দাম আগাম নোটিশ ছাড়াই বদলাতে পারে।')}</div>
      </section>
    </div>
  );
}
