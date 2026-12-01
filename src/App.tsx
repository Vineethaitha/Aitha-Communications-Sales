import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/lib/toast';
import { queryClient } from '@/lib/queryClient';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { LoginPage } from '@/features/auth/LoginPage';
import { FullScreenLoader, RequireRole, RoleRedirect } from '@/features/auth/RequireRole';
import { SalesLayout } from '@/modules/sales/SalesLayout';
import { SearchPage } from '@/modules/sales/SearchPage';
import { ProductDetailPage } from '@/modules/sales/ProductDetailPage';
import { ComparePage } from '@/modules/sales/ComparePage';
import { MySalesPage } from '@/modules/sales/MySalesPage';

// Admin module is lazy-loaded: salespeople on phones never download it (or Recharts).
const named = <K extends string>(loader: () => Promise<Record<K, React.ComponentType>>, key: K) =>
  lazy(() => loader().then((m) => ({ default: m[key] })));
const AdminLayout = named(() => import('@/modules/admin/AdminLayout'), 'AdminLayout');
const OverviewPage = named(() => import('@/modules/admin/OverviewPage'), 'OverviewPage');
const ProductsPage = named(() => import('@/modules/admin/ProductsPage'), 'ProductsPage');
const ProductFormPage = named(() => import('@/modules/admin/ProductFormPage'), 'ProductFormPage');
const RecommendationsPage = named(() => import('@/modules/admin/RecommendationsPage'), 'RecommendationsPage');
const InventoryPage = named(() => import('@/modules/admin/InventoryPage'), 'InventoryPage');
const OnlinePricesPage = named(() => import('@/modules/admin/OnlinePricesPage'), 'OnlinePricesPage');
const AnalyticsPage = named(() => import('@/modules/admin/AnalyticsPage'), 'AnalyticsPage');
const StaffPage = named(() => import('@/modules/admin/StaffPage'), 'StaffPage');

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<RoleRedirect />} />
            <Route path="/login" element={<LoginPage />} />
            <Route
              path="/sales"
              element={
                <RequireRole role="salesperson">
                  <SalesLayout />
                </RequireRole>
              }
            >
              <Route index element={<SearchPage />} />
              <Route path="product/:id" element={<ProductDetailPage />} />
              <Route path="compare" element={<ComparePage />} />
              <Route path="my-sales" element={<MySalesPage />} />
            </Route>
            <Route
              path="/admin"
              element={
                <RequireRole role="admin">
                  <Suspense fallback={<FullScreenLoader />}>
                    <AdminLayout />
                  </Suspense>
                </RequireRole>
              }
            >
              <Route index element={<OverviewPage />} />
              <Route path="products" element={<ProductsPage />} />
              <Route path="products/new" element={<ProductFormPage />} />
              <Route path="products/:id" element={<ProductFormPage />} />
              <Route path="recommendations" element={<RecommendationsPage />} />
              <Route path="inventory" element={<InventoryPage />} />
              <Route path="online-prices" element={<OnlinePricesPage />} />
              <Route path="analytics" element={<AnalyticsPage />} />
              <Route path="staff" element={<StaffPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
        <Toaster />
      </AuthProvider>
    </QueryClientProvider>
  );
}
