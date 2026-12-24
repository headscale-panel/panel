/*
 * Copyright (C) 2026
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as
 * published by the Free Software Foundation, either version 3 of the
 * License, or (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <http://www.gnu.org/licenses/>.
 */

import type { ReactNode } from 'react';
import { LoadingOutlined } from '@ant-design/icons';
import { Spin } from 'antd';
import { useEffect, useRef, useState } from 'react';
import { Route, Switch, useLocation, Router as WouterRouter } from 'wouter';
import NotFound from '@/pages/NotFound';
import { authApi, setupApi, statusApi } from './api';
import ErrorBoundary from './components/ErrorBoundary';
import GuideTour from './components/GuideTour';
import ProtectedRoute from './components/ProtectedRoute';
import { ThemeProvider } from './contexts/ThemeContext';
import { I18nProvider } from './i18n/I18nProvider';
import { useI18n } from './i18n/index';
import { ThemeMode } from './lib/enums';
import { DASHBOARD_PERMISSIONS, hasPermission, METRICS_PERMISSIONS, PermissionCode, SELF_DEVICE_PERMISSIONS } from './lib/permissions';
import { useAuthStore, useSystemStatusStore } from './lib/store';
import Accounts from './pages/Accounts';
import ACL from './pages/ACL';
import Dashboard from './pages/Dashboard';
import Devices from './pages/Devices';
import DNS from './pages/DNS';
import Login from './pages/Login';
import Metrics from './pages/Metrics';
import NetworkIdentities from './pages/NetworkIdentities';
import Profile from './pages/Profile';
import Resources from './pages/Resources';
import Routes from './pages/Routes';
import Settings from './pages/Settings';
import SetupWelcome from './pages/SetupWelcome';
import Unauthorized from './pages/Unauthorized';

const BASE = '/panel';

function SetupGuard({ children }: { children: ReactNode }) {
  const [checking, setChecking] = useState(true);
  const [initialized, setInitialized] = useState<boolean | null>(null);
  const [location, setLocation] = useLocation();

  const checkStatus = () => {
    return setupApi
      .getStatus()
      .then((data) => {
        return Boolean(data?.initialized);
      })
      .catch(() => true); // assume initialized on error
  };

  // Initial check on mount
  useEffect(() => {
    checkStatus().then((init) => {
      setInitialized(init);
      if (!init && !location.startsWith('/setup'))
        setLocation('/setup');
      if (init && location.startsWith('/setup'))
        setLocation('/login');
      setChecking(false);
    });
  }, []);

  // When navigating away from /setup, re-check status to pick up completed initialization
  useEffect(() => {
    if (checking || initialized === null)
      return;

    if (!initialized && !location.startsWith('/setup')) {
      // User navigated away from setup but we thought it wasn't initialized - re-check
      checkStatus().then((init) => {
        setInitialized(init);
        if (!init) {
          setLocation('/setup');
        }
      });
    }
    if (initialized && location.startsWith('/setup')) {
      setLocation('/login');
    }
  }, [location]);

  if (checking) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Spin indicator={<LoadingOutlined style={{ fontSize: 32 }} spin />} />
      </div>
    );
  }

  if (!initialized && !location.startsWith('/setup'))
    return null;

  return <>{children}</>;
}

/** Refreshes the signed-in user's profile and permissions once per mount. */
function SessionSyncLoader() {
  const { isAuthenticated, user, updateUser } = useAuthStore();
  const syncedRef = useRef(false);

  useEffect(() => {
    if (!isAuthenticated || !user) {
      syncedRef.current = false;
      return;
    }
    if (syncedRef.current)
      return;
    syncedRef.current = true;

    authApi
      .me()
      .then((me) => {
        if (me)
          updateUser(me);
      })
      .catch(() => { /* interceptor handles 401; ignore transient errors */ });
  }, [isAuthenticated, user, updateUser]);

  return null;
}

/** Fetches the global system status once after the user is authenticated. */
function SystemStatusLoader() {
  const { isAuthenticated, user } = useAuthStore();
  const { setStatus, setLoading, lastFetchedAt } = useSystemStatusStore();

  useEffect(() => {
    if (!isAuthenticated || !user || lastFetchedAt !== null)
      return;
    if (!hasPermission(user, PermissionCode.SystemHealthView))
      return;

    setLoading(true);
    statusApi
      .getSystemStatus()
      .then((data) => setStatus(data))
      .catch(() => { /* non-fatal – components handle missing status gracefully */ })
      .finally(() => setLoading(false));
  }, [isAuthenticated, user, lastFetchedAt, setStatus, setLoading]);

  return null;
}

function AppRoutes() {
  return (
    <Switch>
      <Route path="/login" component={Login} />
      <Route path="/setup" component={SetupWelcome} />

      <Route path="/">
        <ProtectedRoute requiredPermissions={[...DASHBOARD_PERMISSIONS]}><Dashboard /></ProtectedRoute>
      </Route>
      <Route path="/devices">
        <ProtectedRoute requiredPermissions={[...SELF_DEVICE_PERMISSIONS]}><Devices /></ProtectedRoute>
      </Route>
      <Route path="/network-identities">
        <ProtectedRoute requiredPermissions={[PermissionCode.NetworkIdentityList]}><NetworkIdentities /></ProtectedRoute>
      </Route>
      <Route path="/routes">
        <ProtectedRoute requiredPermissions={[PermissionCode.NetworkRouteList]}><Routes /></ProtectedRoute>
      </Route>
      <Route path="/resources">
        <ProtectedRoute requiredPermissions={[PermissionCode.ACLResourceList]}><Resources /></ProtectedRoute>
      </Route>
      <Route path="/acl">
        <ProtectedRoute requiredPermissions={[PermissionCode.ACLPolicyRead]}><ACL /></ProtectedRoute>
      </Route>
      <Route path="/metrics">
        <ProtectedRoute requiredPermissions={[...METRICS_PERMISSIONS]}><Metrics /></ProtectedRoute>
      </Route>
      <Route path="/settings">
        <ProtectedRoute requireAdmin><Settings /></ProtectedRoute>
      </Route>
      <Route path="/dns">
        <ProtectedRoute requiredPermissions={[PermissionCode.DNSRecordList]}><DNS /></ProtectedRoute>
      </Route>
      <Route path="/accounts">
        <ProtectedRoute requiredPermissions={[PermissionCode.AccountList]}><Accounts /></ProtectedRoute>
      </Route>
      <Route path="/profile">
        <ProtectedRoute><Profile /></ProtectedRoute>
      </Route>
      <Route path="/unauthorized">
        <ProtectedRoute><Unauthorized /></ProtectedRoute>
      </Route>
      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function ThemedApp({ children }: { children: ReactNode }) {
  const { locale } = useI18n();
  return (
    <ThemeProvider defaultMode={ThemeMode.System} locale={locale}>
      {children}
    </ThemeProvider>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <I18nProvider>
        <ThemedApp>
          <WouterRouter base={BASE}>
            <SetupGuard>
              <SessionSyncLoader />
              <SystemStatusLoader />
              <AppRoutes />
              <GuideTour />
            </SetupGuard>
          </WouterRouter>
        </ThemedApp>
      </I18nProvider>
    </ErrorBoundary>
  );
}

export default App;
