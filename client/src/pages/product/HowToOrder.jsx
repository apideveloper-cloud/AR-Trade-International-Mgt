import { forwardRef } from 'react';
import { useStore } from '../../store.jsx';
import { useLang } from '../../storeLang.jsx';

// step pictures: simple line icons drawn in the text colour (cart, checkout form with a card, delivery van)
const svg = p => ({ width: 26, height: 26, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, ...p });
const ICONS = [
  <svg key="cart" className="i-cart" {...svg()}><path d="M3 4h2l2.2 10.2a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.5-1.1L20.5 8H6.2" /><circle cx="9.5" cy="19.5" r="1.3" /><circle cx="17" cy="19.5" r="1.3" /><path d="M12.5 9.5v3.5M10.8 11.2h3.4" /></svg>,
  <svg key="pay" {...svg()}><rect x="3" y="5.5" width="18" height="13" rx="2" /><path d="M3 9.5h18M7 14.5h4" /><path className="i-chk" pathLength="1" d="M15 14.5l1.4 1.4 2.6-2.8" /></svg>,
  <svg key="van" className="i-van" {...svg()}><path d="M2.5 6.5h11v9h-11zM13.5 9.5h4l3 3v3h-7" /><circle cx="6.5" cy="17.5" r="1.6" /><circle cx="17" cy="17.5" r="1.6" /></svg>
];

const STEPS = [
  ['Add to cart', 'Choose the quantity and press Add to cart.', 'কার্টে যোগ করুন', 'পরিমাণ বেছে নিয়ে "কার্টে যোগ করুন" চাপুন।'],
  ['Checkout', 'Enter your address, then pay cash on delivery or online.', 'চেকআউট', 'ঠিকানা দিন, তারপর ক্যাশ অন ডেলিভারি বা অনলাইনে পেমেন্ট করুন।'],
  ['We confirm and deliver', 'We call to confirm the delivery time, then deliver to your door.', 'আমরা কনফার্ম করে পৌঁছে দিই', 'ডেলিভারির সময় কনফার্ম করতে আমরা কল করি, তারপর আপনার দরজায় পৌঁছে দিই।']
];

/** Animated 3-step "How to order" infographic: when the block scrolls into view (`shown`) the steps come in one by one,
 *  the joining line draws down and a small dot then keeps travelling along it. Still for people who ask for reduced motion for the product page side column. `shown` is kept for ProductPage but no longer used: the content is always visible. */
const HowToOrder = forwardRef(function HowToOrder({ shown }, ref) {
  const { site } = useStore();
  const { t } = useLang();
  const phone = site?.phone ? String(site.phone) : '';
  const tel = phone.replace(/[^\d+]/g, '');
  return (
    <section className={'howblock anim' + (shown ? ' in' : '')} ref={ref} aria-labelledby="howblock-h">
      <h2 id="howblock-h">{t('How to order', 'কীভাবে অর্ডার করবেন')}</h2>
      <ol className="howblock-steps">
        {STEPS.map(([title, line, titleBn, lineBn], i) => (
          <li key={title} style={{ '--i': i }}>
            <span className="ic" aria-hidden="true">{ICONS[i]}<em>{i + 1}</em></span>
            <div><b>{t(title, titleBn)}</b><p>{t(line, lineBn)}</p></div>
          </li>
        ))}
      </ol>
      {phone && <p className="howblock-help">{t('Need help ordering? Call', 'অর্ডারে সাহায্য লাগবে? কল করুন')} <a href={'tel:' + tel}>{phone}</a></p>}
    </section>
  );
});

export default HowToOrder;
