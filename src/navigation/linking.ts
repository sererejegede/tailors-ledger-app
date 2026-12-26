import * as Linking from 'expo-linking';
import {
  findFocusedRoute,
  getPathFromState,
  getStateFromPath,
  type LinkingOptions,
  type NavigationState,
} from '@react-navigation/native';
import type { RootStackParamList } from './types';

/** What follows the `#` in the browser's address bar. The phone app has none. */
const addressHash = () => (typeof window === 'undefined' ? '' : (window.location?.hash ?? '')).slice(1);

/**
 * URL / browser-history integration. On web this is what makes each in-app navigation push a
 * real history entry, so the PWA's back gesture (Android system back → `history.back()`)
 * walks back through the app instead of closing it, and only exits at the Clients index.
 * Pressing back on a detail screen pops the stack — the same action as its top-left back
 * arrow. Harmless on native, where it also enables `tailorsledger://` deep links.
 *
 * Screens with complex/union params (MeasurementEntry) keep a plain base path; their params
 * ride along as query string, which is all we need for history to work.
 *
 * A shared set's link (`/import#1.…`, spec §9b) is the exception. Its set stays after the
 * `#`, never in the path or query, because those are sent to the server on a refresh.
 */
export const linking: LinkingOptions<RootStackParamList> = {
  prefixes: [Linking.createURL('/')],
  getStateFromPath: (path, options) => {
    const [page, data] = path.split('#');
    const state = getStateFromPath(page, options);
    const route = state && findFocusedRoute(state);
    if (route?.name === 'ImportSet') {
      // The navigator leaves the `#` out of the path on the web, but not on a phone.
      Object.assign(route, { params: { data: data ?? addressHash() }, path: undefined });
    }
    return state;
  },
  getPathFromState: (state, options) => {
    const route = findFocusedRoute(state as NavigationState);
    if (route?.name !== 'ImportSet') return getPathFromState(state, options);
    const data = (route.params as { data?: string } | undefined)?.data ?? '';
    // The navigator keeps a `#` that's already in the address, so adding it again would double it.
    return addressHash() === data ? '/import' : `/import#${data}`;
  },
  config: {
    // Opening a link (or refreshing) puts the Clients home underneath, so Back has somewhere to go.
    initialRouteName: 'Tabs',
    screens: {
      Tabs: {
        screens: {
          Clients: '', // index — back here exits the app
          Jobs: 'jobs',
          Settings: 'settings',
        },
      },
      MeasurementEntry: 'measure',
      ClientDetail: 'client/:clientId',
      ClientJobs: 'client/:clientId/jobs',
      SetDetail: 'set/:setId',
      ShareSet: 'set/:setId/share',
      ImportSet: 'import',
      ShopProfile: 'settings/shop',
      PaymentDetails: 'settings/payment',
      Templates: 'templates',
      TemplateEditor: 'template',
      NewJob: 'client/:clientId/new-job',
      JobDetail: 'job/:jobId',
      Receipt: 'receipt/:paymentId',
      Invoice: 'invoice/:jobId',
    },
  },
};
