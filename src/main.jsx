import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ApolloProvider } from '@apollo/client';
import { apolloClient } from './graphql';
import { createBrowserRouter, Link, RouterProvider } from 'react-router-dom';
import { App } from 'antd'; // Import App from antd

import './index.css';

import Home from './routes/Home';
import HomeContent from './components/HomeContent';
import ReconcileYourReturns from './components/ReconcileYourReturns';
import ReturnDetails from './components/ReturnDetails';
import Funding from './components/Funding';
import CreateFunding from './components/CreateFunding';
import GetStarted from './components/GetStarted';
import SetUpReturns from './components/SetUpReturns';
import SetUpDor from './components/SetUpDor';
import SelectStates from './components/SelectStates';
import Authentication from './components/Authentication';
import Provisioning from './components/Provisioning';
import DataIngest from './components/DataIngest';
import LinkAccount from './components/LinkAccount';
import CustomBrandingSettings from './components/CustomBrandingSettings';
import NotFound from './routes/NotFound';
import ErrorPage from './routes/Error';
import SetUpStateReturns from './components/SetUpRegionReturns';
import ExistingReturns from './components/ExistingReturns';
import EuProvisioning from './components/EuProvisioning';
import EuRegistrations from './components/EuRegistrations';
import EuDataDrafts from './components/EuDataDrafts';

const router = createBrowserRouter([
  {
    path: '/',
    element: <Home />,
    errorElement: <ErrorPage />,
    children: [
      {
        path: '/',
        element: <HomeContent />,
        handle: { crumb: () => <Link to="/">Home</Link> },
      },
      {
        path: 'returns',
        children: [
          {
            index: true,
            element: <ReconcileYourReturns />,
            handle: { crumb: () => <Link to="/returns">Returns</Link> },
          },
          {
            path: 'reconcile',
            handle: {
              crumb: () => <Link to="/returns/reconcile">Reconcile</Link>,
            },
            children: [
              {
                index: true,
                element: <ReconcileYourReturns />,
              },
              {
                path: 'return/:filingReturnId',
                element: <ReturnDetails />,
              },
            ],
          },
          {
            path: 'funding',
            element: <Funding />,
            handle: {
              crumb: () => <Link to="/returns/funding">Funding</Link>,
            },
          },
          {
            path: 'create-funding',
            element: <CreateFunding />,
            handle: {
              crumb: () => <Link to="/returns/create-funding">Funding</Link>,
            },
          },
          {
            path: 'set-up-returns',
            element: <SetUpReturns />,
            handle: {
              crumb: () => (
                <Link to="/returns/set-up-returns">Set up returns</Link>
              ),
            },
          },
          {
            path: 'set-up-dor',
            element: <SetUpDor />,
            handle: {
              crumb: () => <Link to="/returns/set-up-dor">Set up DoR</Link>,
            },
          },
          {
            path: 'select-states',
            element: <SelectStates />,
            handle: {
              crumb: () => (
                <Link to="/returns/select-states">Select states</Link>
              ),
            },
          },
          {
            path: 'set-up-returns/:region',
            element: <SetUpStateReturns />,
          },
          {
            path: 'existing-returns',
            element: <ExistingReturns />,
            handle: {
              crumb: () => (
                <Link to="/returns/existing-returns">
                  Manage and add returns
                </Link>
              ),
            },
          },
          {
            path: 'get-started',
            element: <GetStarted />,
            handle: {
              crumb: () => <Link to="/returns/get-started">Get started</Link>,
            },
          },
        ],
      },
      {
        path: 'eu-returns',
        children: [
          {
            path: 'registrations',
            element: <EuRegistrations />,
            handle: {
              crumb: () => (
                <Link to="/eu-returns/registrations">EU registrations</Link>
              ),
            },
          },
          {
            path: 'data-drafts',
            element: <EuDataDrafts />,
            handle: {
              crumb: () => (
                <Link to="/eu-returns/data-drafts">EU data & drafts</Link>
              ),
            },
          },
          {
            path: 'provisioning',
            element: <EuProvisioning />,
            handle: {
              crumb: () => (
                <Link to="/eu-returns/provisioning">EU provisioning</Link>
              ),
            },
          },
        ],
      },
      {
        path: 'developer-tools',
        children: [
          {
            path: 'authentication',
            element: <Authentication />,
            handle: {
              crumb: () => (
                <Link to="/developer-tools/authentication">Authentication</Link>
              ),
            },
          },
          {
            path: 'provisioning',
            element: <Provisioning />,
            handle: {
              crumb: () => (
                <Link to="/developer-tools/provisioning">Provisioning</Link>
              ),
            },
          },
          {
            path: 'data-ingest',
            element: <DataIngest />,
            handle: {
              crumb: () => (
                <Link to="/developer-tools/data-ingest">Data ingest</Link>
              ),
            },
          },
          {
            path: 'link-account',
            element: <LinkAccount />,
            handle: {
              crumb: () => (
                <Link to="/developer-tools/link-account">Link account</Link>
              ),
            },
          },
          {
            path: 'branding-settings',
            element: <CustomBrandingSettings />,
            handle: {
              crumb: () => (
                <Link to="/developer-tools/branding-settings">Theme</Link>
              ),
            },
          },
        ],
      },
      {
        path: '*',
        element: <NotFound />,
      },
    ],
  },
]);

createRoot(document.getElementById('root')).render(
  <ApolloProvider client={apolloClient}>
    <StrictMode>
      <App>
        <RouterProvider router={router} />
      </App>
    </StrictMode>
  </ApolloProvider>
);
