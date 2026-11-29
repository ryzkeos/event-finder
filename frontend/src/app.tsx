import { lazy, Suspense, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from './components/layout/app_shell';
import { ConfirmProvider } from './components/ui/modal';
import { SkeletonRows } from './components/ui/states';
import { ProfilePage } from './pages/profile_page';
import { AlertsPage } from './pages/alerts_page';
import { AuthPage } from './pages/auth_page';
import { ExplorePage } from './pages/explore_page';
import { PlacesPage } from './pages/places_page';
import { PlansPage } from './pages/plans_page';
import { TripPage } from './pages/trip_page';
import { AuthProvider, use_auth } from './state/auth';
import { OriginProvider } from './state/origin';
import { ThemeProvider } from './state/theme';
import { ToastProvider } from './state/toast';
import { UnreadProvider } from './state/unread';

const AdminLayout = lazy(() => import('./pages/admin/admin_layout'));

function Loading() {
  return (
    <div className="page">
      <SkeletonRows count={4} height="4rem" />
    </div>
  );
}

function RequireAuth({ children, admin }: { children: ReactNode; admin?: boolean }) {
  const { user, loading } = use_auth();
  const location = useLocation();
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (admin && user.role !== 'admin') return <Navigate to="/" replace />;
  return <>{children}</>;
}

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <ConfirmProvider>
          <AuthProvider>
            <UnreadProvider>
              <OriginProvider>
                <BrowserRouter>
                  <Suspense fallback={<Loading />}>
                    <Routes>
                      <Route path="/login" element={<AuthPage mode="login" />} />
                      <Route path="/signup" element={<AuthPage mode="signup" />} />
                      <Route
                        element={
                          <RequireAuth>
                            <AppShell />
                          </RequireAuth>
                        }
                      >
                        <Route index element={<ExplorePage />} />
                        <Route path="events/:id" element={<ExplorePage />} />
                        <Route path="plans" element={<PlansPage />} />
                        <Route path="trip" element={<TripPage />} />
                        <Route path="places" element={<PlacesPage />} />
                        <Route path="alerts" element={<AlertsPage />} />
                        <Route path="profile" element={<ProfilePage />} />
                        <Route
                          path="admin/*"
                          element={
                            <RequireAuth admin>
                              <AdminLayout />
                            </RequireAuth>
                          }
                        />
                      </Route>
                      <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                  </Suspense>
                </BrowserRouter>
              </OriginProvider>
            </UnreadProvider>
          </AuthProvider>
        </ConfirmProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
