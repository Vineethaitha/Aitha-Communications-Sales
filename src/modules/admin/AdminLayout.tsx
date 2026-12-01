import { AppShell } from '@/components/AppShell';
import { SegmentedNav } from '@/components/ui/segmented';
import { useCatalogRealtime } from '@/features/catalog/hooks';

export { PageHeader } from '@/components/AppShell';

const NAV = [
  { to: '/admin', label: 'Overview', end: true },
  { to: '/admin/products', label: 'Products' },
  { to: '/admin/recommendations', label: 'Recommend' },
  { to: '/admin/inventory', label: 'Inventory' },
  { to: '/admin/online-prices', label: 'Prices' },
  { to: '/admin/analytics', label: 'Analytics' },
  { to: '/admin/staff', label: 'Staff' },
];

/** Same Aitha shell as the sales desk; widens on tablets/desktop for dense admin data. */
export function AdminLayout() {
  useCatalogRealtime();
  return <AppShell sub="Owner desk" width="max-w-md md:max-w-3xl" nav={<SegmentedNav layoutId="admin-tab" items={NAV} scroll />} />;
}
