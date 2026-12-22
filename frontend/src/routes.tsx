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
import { SignInGate } from './features/sign-in/SignInGate';

// The routes (spec 3.4). Every route has its page, and every page sits behind the sign-in gate.
export const routeObjects: RouteObject[] = [
  { path: '/', element: <Navigate to="/dashboard" replace /> },
  {
    // Signed out, every route shows the sign-in screen in place of its page (spec 2.9).
    element: (
      <SignInGate>
        <AppShell />
      </SignInGate>
    ),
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
