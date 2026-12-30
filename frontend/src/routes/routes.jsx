import { LoadingScreen } from '../components/common/LoadingScreen.jsx';
import { ADMIN_SECTIONS } from '../constants/adminSections.js';
import { PATHS } from '../constants/paths.js';
import { ROLES } from '../constants/roles.js';
import { AuthLayout } from '../layouts/AuthLayout.jsx';
import { DashboardLayout } from '../layouts/DashboardLayout.jsx';
import { PublicLayout } from '../layouts/PublicLayout.jsx';
import { AdminSectionPage } from '../pages/admin/AdminSectionPage.jsx';
import { ErrorPage } from '../pages/errors/ErrorPage.jsx';
import { NotFoundPage } from '../pages/errors/NotFoundPage.jsx';
import { UnauthorizedPage } from '../pages/errors/UnauthorizedPage.jsx';
import { AdminSignIn } from './AdminSignIn.jsx';
import { ProtectedRoute } from './ProtectedRoute.jsx';

/** Loads a page in its own chunk, so visitors do not download the dashboards. */
const page = (load) => async () => ({ Component: (await load()).default });

const dashboard = (path, title, role, load, { signInPage, sections = [], pages = [] } = {}) => ({
  path,
  element: <ProtectedRoute allowedRoles={[role]} signInPage={signInPage} />,
  children: [
    {
      element: <DashboardLayout title={title} homePath={path} sections={sections} />,
      children: [
        { index: true, lazy: page(load) },
        ...pages,
        ...sections
          .flatMap(({ items }) => items)
          .filter(({ pages: ownPages, isBuilt }) => !ownPages && !isBuilt)
          .map((section) => ({
            path: section.path,
            element: <AdminSectionPage section={section} />,
          })),
        { path: '*', element: <NotFoundPage /> },
      ],
    },
  ],
});

const ADMIN_PAGES = [
  {
    path: 'legalization/:page?/:itemId?',
    lazy: page(() => import('../pages/admin/legalization/LegalizationAdminPage.jsx')),
  },
  {
    path: 'navigation',
    lazy: page(() => import('../pages/admin/navigation/NavigationPage.jsx')),
  },
];

const STAFF_PAGES = ['applications', 'enquiries'].map((list) => ({
  path: `${list}/:id`,
  lazy: async () => {
    const { StaffCasePage } = await import('../pages/staff/StaffCasePage.jsx');
    return { element: <StaffCasePage list={list} /> };
  },
}));

export const routes = [
  {
    errorElement: <ErrorPage />,
    hydrateFallbackElement: <LoadingScreen />,
    children: [
      {
        element: <PublicLayout />,
        children: [
          { path: PATHS.HOME, lazy: page(() => import('../pages/public/HomePage.jsx')) },
          {
            path: PATHS.LEGALIZATION,
            lazy: page(() => import('../pages/public/legalization/LegalizationPage.jsx')),
          },
          {
            // The places are filled in on the page of a combination.
            path: `${PATHS.LEGALIZATION}/:slug/:destination?/:originCountry?/:state?/:city?`,
            lazy: page(() => import('../pages/public/legalization/LegalizationServicePage.jsx')),
          },
          ...[`${PATHS.DESTINATIONS}/:country`, `${PATHS.ISSUED_IN}/:state/:city?`].map((path) => ({
            path,
            lazy: page(() => import('../pages/public/legalization/PlacePage.jsx')),
          })),
          {
            path: PATHS.APPLY,
            lazy: page(() => import('../pages/public/legalization/ApplyPage.jsx')),
          },
          {
            path: PATHS.CONTACT,
            lazy: page(() => import('../pages/public/ContactPage.jsx')),
          },
          {
            path: PATHS.TRACK,
            lazy: page(() => import('../pages/public/TrackPage.jsx')),
          },
          {
            path: PATHS.REVIEW,
            lazy: page(() => import('../pages/public/ReviewPage.jsx')),
          },
          {
            // Shown inside the page builder, so it looks exactly like the website.
            element: <ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN]} />,
            children: [
              {
                path: PATHS.PAGE_PREVIEW,
                lazy: page(() => import('../pages/admin/legalization/pageEditor/PagePreview.jsx')),
              },
            ],
          },
          { path: PATHS.UNAUTHORIZED, element: <UnauthorizedPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
      {
        element: <AuthLayout />,
        children: [
          { path: PATHS.LOGIN, lazy: page(() => import('../pages/auth/LoginPage.jsx')) },
          { path: PATHS.REGISTER, lazy: page(() => import('../pages/auth/RegisterPage.jsx')) },
        ],
      },
      dashboard(
        PATHS.ADMIN,
        'Super Admin',
        ROLES.SUPER_ADMIN,
        () => import('../pages/admin/AdminDashboardPage.jsx'),
        { signInPage: <AdminSignIn />, sections: ADMIN_SECTIONS, pages: ADMIN_PAGES },
      ),
      dashboard(PATHS.PARTNER, 'Travel Partner', ROLES.TRAVEL_PARTNER, () =>
        import('../pages/partner/PartnerDashboardPage.jsx'),
      ),
      dashboard(PATHS.CUSTOMER, 'Customer', ROLES.CUSTOMER, () =>
        import('../pages/customer/CustomerDashboardPage.jsx'),
      ),
      dashboard(
        PATHS.STAFF,
        'Staff',
        ROLES.STAFF,
        () => import('../pages/staff/StaffDashboardPage.jsx'),
        { pages: STAFF_PAGES },
      ),
    ],
  },
];
