import React, { useSyncExternalStore } from 'react';
import type { NavTab } from './components/BottomNav';

/**
 * Minimal History-API router: every page has a real URL, so the browser back
 * button, refresh and shared links land on the right screen.
 *
 *   /                      home
 *   /store                 stores
 *   /products              products
 *   /map  /map?type=22     map / list, optionally filtered by facility type
 *   /map?view=list         the map's list view
 *   /map?radius=50         search range in km (0 = everywhere; default 1, widened step by step until a facility is found)
 *   /map?view=list&sort=discount   biggest discount first (also sort=visits most visited, sort=newest newest first)
 *   /card                  my card (the «كارتي» tab: the card, relatives, subscription)
 *   /card/members          the card's relatives
 *   /card/pay              pay for the card with Paymob (card or mobile wallet)
 *   /card/physical         order physical (plastic) cards for the member and the family
 *   /account               the account list («حسابي» tab): one row per page
 *   /account/personal  /account/addresses  /account/support  /account/theme  /account/wallet  /account/invite  /account/share   the account's pages
 *                          (the old /card/personal etc. still open the same pages)
 *   /products/:slug        one product
 *   /cart  /checkout       the basket / the payment page
 *   /orders  /orders/:code my orders / one order
 *   /facilities/:slug      one facility
 *   /stores/:slug          one store
 *   /quiz                  the quiz game: /quiz (game types and the sections), /quiz/mcq/<section> (a section: start screen and play),
 *                          /quiz/history, /quiz/badges, /quiz/leaderboard, /quiz/friends, /quiz/moods and /quiz/moods/<score> (the points screens)
 */
/** List orders the backend knows: biggest discount, most visited, newest (nearest is the default, null). */
export type SortKey = 'discount' | 'visits' | 'newest';
const SORT_KEYS: readonly string[] = ['discount', 'visits', 'newest'];

export interface Route {
  tab: NavTab;
  /** Facility type filter on the map. */
  typeId: number | null;
  /** Set when a facility page is open. */
  facility: string | null;
  /** Set when a product page is open. */
  product: string | null;
  /** Slug of the open store page (/stores/:slug); null/undefined on the stores list. */
  store?: string | null;
  /** The stores map (/store/map), a third page of the stores tab. */
  storeMap?: boolean;
  /** Store category pre-picked on the stores map (/store/map?category=5). */
  storeCategory?: number | null;
  /** Set on the orders screens: `code` is null on the list. */
  orders: { code: string | null } | null;
  /** Set on the basket and the payment page. */
  checkout: 'cart' | 'checkout' | null;
  /** Set on the kids' quiz game page (/quiz...). */
  quiz?: boolean;
  /** What follows `/quiz/` (`mcq/football`, `history`...); empty on /quiz itself. */
  quizPath?: string;
  /** Map display: the default map, or the list. */
  view: 'map' | 'list';
  /** Profile section; null = the card itself. */
  section: ProfileSection | null;
  /** Map search range in km; 0 = no limit, null/undefined = the default. */
  radius?: number | null;
  /** Map list order; null/undefined = nearest first. */
  sort?: SortKey | null;
  /** Order pre-picked on the stores map (/store/map?sort=visits). */
  storeSort?: SortKey | null;
}

/** Pages of the «كارتي» tab. */
export const CARD_SECTIONS = ['members', 'pay', 'physical'] as const;
/** Pages of the account list. */
export const ACCOUNT_SECTIONS = ['personal', 'addresses', 'support', 'theme', 'wallet', 'invite', 'share'] as const;
export const PROFILE_SECTIONS = [...CARD_SECTIONS, ...ACCOUNT_SECTIONS] as const;
export type ProfileSection = (typeof PROFILE_SECTIONS)[number];

/** The tab a profile page belongs to. */
export const tabOfSection = (section: ProfileSection): NavTab => ((CARD_SECTIONS as readonly string[]).includes(section) ? 'mycard' : 'profile');

const TAB_PATHS: Record<NavTab, string> = { home: '/', store: '/store', products: '/products', map: '/map', mycard: '/card', profile: '/account' };

const sortOf = (v: string | null): SortKey | null => (v && SORT_KEYS.includes(v) ? (v as SortKey) : null);

export function parseRoute(pathname: string, search: string): Route {
  const path = pathname.replace(/\/+$/, '') || '/';
  const quiz = path.match(/^\/quiz(?:\/(.+))?$/);

  if (quiz) return { tab: 'home', typeId: null, facility: null, product: null, orders: null, checkout: null, view: 'map', section: null, quiz: true, quizPath: quiz[1] ?? '' };

  const facility = path.match(/^\/facilities\/([^/]+)$/);

  if (facility) return { tab: 'map', typeId: null, facility: decodeURIComponent(facility[1]), product: null, orders: null, checkout: null, view: 'map', section: null };

  if (path === '/store/map') {
    const category = Number(new URLSearchParams(search).get('category'));

    return { tab: 'store', typeId: null, facility: null, product: null, orders: null, checkout: null, view: 'map', section: null, storeMap: true, storeCategory: category > 0 ? category : null, storeSort: sortOf(new URLSearchParams(search).get('sort')) };
  }

  const store = path.match(/^\/stores\/([^/]+)$/);

  if (store) return { tab: 'store', typeId: null, facility: null, product: null, store: decodeURIComponent(store[1]), orders: null, checkout: null, view: 'map', section: null };

  const product = path.match(/^\/products\/([^/]+)$/);

  if (product) return { tab: 'products', typeId: null, facility: null, product: decodeURIComponent(product[1]), orders: null, checkout: null, view: 'map', section: null };

  if (path === '/cart' || path === '/checkout') {
    return { tab: 'store', typeId: null, facility: null, product: null, orders: null, checkout: path === '/cart' ? 'cart' : 'checkout', view: 'map', section: null };
  }

  const orders = path.match(/^\/orders(?:\/([^/]+))?$/);

  if (orders) return { tab: 'profile', typeId: null, facility: null, product: null, orders: { code: orders[1] ? decodeURIComponent(orders[1]).toUpperCase() : null }, checkout: null, view: 'map', section: null };

  const profile = path.match(/^\/(?:card|account)\/([^/]+)$/);
  const section = profile && (PROFILE_SECTIONS as readonly string[]).includes(profile[1]) ? (profile[1] as ProfileSection) : null;

  const tab = profile && section ? tabOfSection(section) : ((Object.keys(TAB_PATHS) as NavTab[]).find((t) => TAB_PATHS[t] === path) ?? 'home');
  const params = new URLSearchParams(search);
  const type = Number(params.get('type'));
  const rawRadius = params.get('radius');
  const radius = tab === 'map' && rawRadius !== null && [1, 2, 3, 4, 5, 10, 20, 30, 50, 100, 0].includes(Number(rawRadius)) ? Number(rawRadius) : null;

  return {
    tab,
    typeId: tab === 'map' && type > 0 ? type : null,
    facility: null,
    product: null,
    orders: null,
    checkout: null,
    view: tab === 'map' && params.get('view') === 'list' ? 'list' : 'map',
    section,
    radius,
    sort: tab === 'map' ? sortOf(params.get('sort')) : null,
  };
}

export function routeHref(route: Partial<Route> & { tab?: NavTab }): string {
  if (route.quiz) return route.quizPath ? `/quiz/${route.quizPath}` : '/quiz';
  if (route.facility) return `/facilities/${encodeURIComponent(route.facility)}`;
  if (route.product) return `/products/${encodeURIComponent(route.product)}`;
  if (route.store) return `/stores/${encodeURIComponent(route.store)}`;
  if (route.storeMap) {
    const query = new URLSearchParams();
    if (route.storeCategory) query.set('category', String(route.storeCategory));
    if (route.storeSort) query.set('sort', route.storeSort);
    return query.size ? `/store/map?${query}` : '/store/map';
  }
  if (route.checkout) return route.checkout === 'cart' ? '/cart' : '/checkout';
  if (route.orders) return route.orders.code ? `/orders/${encodeURIComponent(route.orders.code)}` : '/orders';

  const base = TAB_PATHS[route.tab ?? 'home'];

  if ((route.tab === 'profile' || route.tab === 'mycard') && route.section) return `${TAB_PATHS[tabOfSection(route.section)]}/${route.section}`;

  if (route.tab === 'map') {
    const query = new URLSearchParams();
    if (route.typeId) query.set('type', String(route.typeId));
    if (route.view === 'list') query.set('view', 'list');
    if (route.radius !== null && route.radius !== undefined) query.set('radius', String(route.radius));
    if (route.sort) query.set('sort', route.sort);
    return query.size ? `${base}?${query}` : base;
  }

  return base;
}

const listeners = new Set<() => void>();

export function navigate(to: string, opts: { replace?: boolean } = {}): void {
  if (to !== location.pathname + location.search) {
    // A replace (the map widening its range, a filter changing) keeps the open popup named in the URL (`#new-visit-popup`).
    const popup = opts.replace && !to.includes('#') && location.hash.endsWith('-popup') ? location.hash : '';
    // The same page with other filters (a replace that keeps the path) leaves the reader where they are, e.g. down in the list under the map.
    const samePage = opts.replace && to.split(/[?#]/)[0] === location.pathname;
    history[opts.replace ? 'replaceState' : 'pushState'](null, '', to + popup);
    if (!samePage) window.scrollTo({ top: 0 });
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener('popstate', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('popstate', listener);
  };
}

const snapshot = () => location.pathname + location.search;

export function useRoute(): Route {
  const url = useSyncExternalStore(subscribe, snapshot);
  const [pathname, search = ''] = url.split('?');
  return React.useMemo(() => parseRoute(pathname, search ? `?${search}` : ''), [pathname, search]);
}

/** A real `<a href>`: ctrl/cmd-click and "open in new tab" work; a plain click navigates in-app. */
export const Link: React.FC<Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & { to: Partial<Route> & { tab?: NavTab } }> = ({ to, onClick, children, ...rest }) => {
  const href = routeHref(to);

  return (
    <a
      {...rest}
      href={href}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        navigate(href);
      }}
    >
      {children}
    </a>
  );
};
