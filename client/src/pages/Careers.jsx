import './careers/careers-base.css'; // must stay the first import: these rules come before every other stylesheet of this page
// Thin entry: App.jsx lazy-loads Careers and Job from here. Code lives in ./careers/.
export { Careers } from './careers/CareersPage.jsx';
export { Job } from './careers/JobPage.jsx';
