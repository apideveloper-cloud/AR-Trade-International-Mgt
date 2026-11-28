import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import './services.css';
import { api } from '../../api.js';
import { cleanHtml } from '../../sanitize.js';
import { NotFound } from '../info/NotFound.jsx';
import { LoadFailed } from '../info/LoadFailed.jsx';
import { Spinner } from '../../components/PageLoader.jsx';

/** Loads a servicing page by slug and keeps document.title in sync (stale responses ignored). */
function useServicePage(slug) {
  const [pg, setPg] = useState(null);
  const [missing, setMissing] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setPg(null); setMissing(false); setFailed(false); window.scrollTo(0, 0);
    let live = true;
    api.get('/pages/' + slug)
      .then(p => { if (!live) return; setPg(p); document.title = p.metaTitle || p.title + ' | AR Trade International'; })
      .catch(e => { if (!live) return; if (e.status === 404) setMissing(true); else setFailed(true); });
    return () => { live = false; document.title = 'AR Trade International'; };
  }, [slug]);
  return { pg, missing, failed };
}

/** Servicing detail pages (imported from the website, editable in Admin → Site pages). */
export function ServiceDetail() {
  const { slug } = useParams();
  const { pg, missing, failed } = useServicePage(slug);
  if (missing) return <NotFound />;
  if (failed) return <LoadFailed what="this page" />;
  if (!pg) return <div className="sv-loading"><Spinner /></div>;
  return (
    <section className="bpost sv-detail">
      <div className="crumbs"><Link to="/">Home</Link><span>/</span><Link to="/services">Servicing</Link><span>/</span><span className="sv-crumb-cur">{pg.title}</span></div>
      <header className="bp-hd"><h1>{pg.title}</h1></header>
      {pg.cover && <img className="svc-cover" src={pg.cover} alt={pg.title} />}
      <div className="bp-body" dangerouslySetInnerHTML={{ __html: cleanHtml(pg.body) }} />
      <div className="bp-cta"><div><b>Need a technician?</b><span>Book a visit — we reply within working hours.</span></div><Link to="/services"><button>Book servicing →</button></Link></div>
    </section>
  );
}
