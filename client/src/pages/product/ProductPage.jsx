import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { productIdOf, productPath } from '../../slug.js';
import { offPct, waLink } from '../../api.js';
import { deliveryOf } from '../../data.js';
import Reviews from '../../components/Reviews.jsx';
import Lightbox from '../../components/Lightbox.jsx';
import ProductVideo from '../../components/ProductVideo.jsx';
import { useStore } from '../../store.jsx';
import { useLang } from '../../storeLang.jsx';
import { NotFound } from '../info/NotFound.jsx';
import Gallery, { currentImage } from './Gallery.jsx';
import ProductSummary from './ProductSummary.jsx';
import BuyBox from './BuyBox.jsx';
import InfoLinks from './InfoLinks.jsx';
import SimilarProducts from './SimilarProducts.jsx';
import ShareRow from './ShareRow.jsx';
import SpecTabs from './SpecTabs.jsx';
import OfferProducts from './OfferProducts.jsx';
import HowToOrder from './HowToOrder.jsx';
import StickyBuyBar from './StickyBuyBar.jsx';
import { galleryViews, genuineClaim, hasWarranty, partNumber, sameTypeProducts, specRows, stockInfo } from './productHelpers.js';
import { useFullRecordStatus, useProductSeo, useReviews, useRevealed, useScrolledPast } from './useProductEffects.js';
import '../../productStyles.css';
import './product-extra.css';

/** Product detail page: gallery, buy box, specs, how-to-order, reviews, similar products in the side column, offer products at the bottom (no best sellers here: the critique chose Similar + Offers) and the sticky buy bar. */
export default function Product() {
  const { id: segment } = useParams();
  const here = useLocation().pathname;
  const { find, products, cats, site, addToCart, user, setLoginOpen } = useStore();
  const dlv = deliveryOf(site);
  const nav = useNavigate();
  const { t } = useLang();
  const [qty, setQty] = useState(1);
  const [view, setView] = useState(0);
  const [box, setBox] = useState(false);
  const [tab, setTab] = useState('spec');
  const tabsRef = useRef(null);
  const buyRef = useRef(null);
  const howRef = useRef(null);
  const p = products.find(x => x.slug === segment) || find(productIdOf(segment) || segment); // /product/hp-230a-toner, and the old /product/hp-230a-toner-21554 or /product/21554
  const id = p ? p.id : productIdOf(segment) || segment;
  // the address holds words (hp-05a-…); the server's detail and review routes are keyed by the product's number
  const pid = p?.id;
  const { full, failed, retry } = useFullRecordStatus(pid);
  const [rv, loadRv] = useReviews(pid, user?.id);

  useEffect(() => { setQty(1); setView(0); setBox(false); setTab('spec'); }, [id]);
  // an old or mistyped address (/product/21554) is replaced by the real one, so the address bar and shared links always show the keyword address
  useEffect(() => { if (p && here !== productPath(p)) nav(productPath(p), { replace: true }); }, [p, here, nav]);
  useProductSeo(p, full);
  const barOn = useScrolledPast(buyRef, [id, p]);
  const howIn = useRevealed(howRef, [id, p]);

  if (!p) return <NotFound />;
  const warranty = hasWarranty(full && 'warranty' in full ? full : p); // admin: Product Entry > Warranty (Yes | No)
  const genuine = genuineClaim(p.name);
  const views = galleryViews(full);
  const vi = Math.min(view, views.length - 1); // the full record can arrive with fewer photos than the 4 placeholder views the shopper already clicked on
  const cat = cats.find(c => c.id === p.cat);
  const buyable = !!p.price && p.stock > 0;
  const rows = specRows(p, full);
  const sib = products.filter(x => x.cat === p.cat);
  const si = Math.max(0, sib.findIndex(x => x.id === p.id));
  const prev = sib[(si - 1 + sib.length) % sib.length], next = sib[(si + 1) % sib.length];
  const offers = products.filter(x => x.id !== p.id && x.old && x.price && x.old > x.price).slice(0, 12);
  const related = sameTypeProducts(p, products, 6);
  const wa = waLink(site, 'Hi, I want to order: ' + p.name);
  const stock = stockInfo(p);
  const openDelivery = () => { setTab('ship'); tabsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  const openHowTo = () => howRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <section className="pdp2">
      <div className="crumbs pfx-crumbs"><Link to="/">{t('Home', 'হোম')}</Link><span>/</span>{cat && <Link to={'/shop/' + cat.id}>{cat.t}</Link>}<span>/</span><span className="pfx-crumb-cur">{p.name}</span></div>

      <div className="pdp2-grid">
        <div className="pdp2-gal">
          <Gallery p={p} views={views} view={vi} setView={setView} stock={stock} off={offPct(p)} onExpand={() => setBox(true)} />
        </div>

        <div className="pdp2-info">
          <ProductSummary p={p} cat={cat} prev={prev} next={next} rv={rv} off={offPct(p)} stock={stock} rows={rows} dlv={dlv} warranty={warranty} full={full} />
          <BuyBox ref={buyRef} p={p} buyable={buyable} qty={qty} setQty={setQty} wa={wa} part={partNumber(p, rows)} />
          <InfoLinks onDelivery={openDelivery} onHowTo={openHowTo} />
          <ShareRow name={p.name} />
        </div>
      </div>

      <div className="pd-lower">
        <div className="pd-left">
          <SpecTabs ref={tabsRef} full={full} rows={rows} dlv={dlv} site={site} genuine={genuine} tab={tab} setTab={setTab} warranty={warranty} cat={cat} name={p.name} loadError={failed} onRetry={retry} />
          <ProductVideo key={'video-' + p.id} video={full?.video || p.video || null} />
          <Reviews key={'reviews-' + p.id} pid={p.id} data={rv} user={user} onLogin={() => setLoginOpen(true)} onSubmitted={loadRv} />
          <OfferProducts items={offers} />
        </div>
        <aside className="pd-side">
          <SimilarProducts items={related} more={cat && { to: '/shop/' + cat.id, label: t('See all →', 'সব দেখুন →') }} />
          <HowToOrder ref={howRef} shown={howIn} />
        </aside>
      </div>

      {box && p.img && createPortal(<Lightbox img={currentImage(p, views, vi)} name={p.name} views={views} start={vi} onClose={() => setBox(false)} onView={setView} />, document.body)}
      {buyable && <StickyBuyBar p={p} on={barOn} stockText={stock.text} qty={qty} onAdd={addToCart} />}
    </section>
  );
}
