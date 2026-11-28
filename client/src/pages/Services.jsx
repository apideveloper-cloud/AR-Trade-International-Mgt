import './services/services-base.css'; // must stay the first import: these rules come before every other stylesheet of this page
// Thin entry: App.jsx lazy-loads the default export and ServiceDetail from here. Code lives in ./services/.
export { default } from './services/ServicesPage.jsx';
export { ServiceDetail } from './services/ServiceDetailPage.jsx';
