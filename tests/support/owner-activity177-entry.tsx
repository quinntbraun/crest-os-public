import '../../src/app/globals.css';
import '../../src/app/workspace-design.css';
import '../../src/app/workspace-materials.css';
import {createRoot} from 'react-dom/client';
import ReportsPage from '../../src/app/reports/page';
import ReviewPage from '../../src/app/reports/review/page';
import DepositsPage from '../../src/app/settings/accounts/clearing/page';

createRoot(document.getElementById('review-root')!).render(
  location.pathname === '/reports/review' ? <ReviewPage/> :
    location.pathname === '/settings/accounts/clearing' ? <DepositsPage/> : <ReportsPage/>,
);
