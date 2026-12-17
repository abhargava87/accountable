import { Navigate, type RouteObject } from 'react-router';
import { AppShell } from './components/AppShell';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { OrganizationPage } from './features/organizations/OrganizationPage';
import { OrganizationsPage } from './features/organizations/OrganizationsPage';
import { ContactPage } from './features/contacts/ContactPage';
import { ContactsPage } from './features/contacts/ContactsPage';
import { DealPage } from './features/deals/DealPage';
import { DealsPage } from './features/deals/DealsPage';
import { PipelinePage } from './features/pipeline/PipelinePage';

// The routes (spec 3.4). Every route has its page.
export const routeObjects: RouteObject[] = [
  { path: '/', element: <Navigate to="/dashboard" replace /> },
  {
    element: <AppShell />,
    children: [
      { path: '/dashboard', element: <DashboardPage /> },
      { path: '/organizations', element: <OrganizationsPage /> },
      { path: '/organizations/:id', element: <OrganizationPage /> },
      { path: '/contacts', element: <ContactsPage /> },
      { path: '/contacts/:id', element: <ContactPage /> },
      { path: '/deals', element: <DealsPage /> },
      { path: '/deals/:id', element: <DealPage /> },
      { path: '/pipeline', element: <PipelinePage /> },
    ],
  },
];
