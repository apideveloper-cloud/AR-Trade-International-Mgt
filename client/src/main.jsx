import './visit.js';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { ErrorBoundary } from './pages/ErrorPages.jsx';
import { StoreProvider } from './store.jsx';
import { LangProvider } from './storeLang.jsx';
import { hideSplash } from './splash.js';
import './styles.css';
import './styles/policy-footer-rails.css';
import './styles/popups-toasts.css';
import './styles/error-pages-loader.css';
import './styles/live-search-clients.css';
import './styles/mobile-nav.css';
import './styles/pd-best-sellers.css'; // shared bits (the chat button, best sellers on the home page); the rest of the product-page styles load with the product page
import './blog.css';
import './flat.css';

createRoot(document.getElementById('root')).render(
  <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
    <ErrorBoundary><StoreProvider><LangProvider><App /></LangProvider></StoreProvider></ErrorBoundary>
  </BrowserRouter>
);

// App.jsx hides the splash as soon as there is something to show; this is only the way out if that never happens (a very slow network)
setTimeout(hideSplash, 6000);
