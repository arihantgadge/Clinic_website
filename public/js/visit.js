// The page of one visit: it is remembered on this phone, so it shows under "My visits".
import { save } from './saved.js';

save(document.querySelector('[data-visit]').dataset.visit);
// Loading the page again should not celebrate the booking again.
if (location.search === '?new') history.replaceState(null, '', location.pathname);
