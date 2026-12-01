import { AppShell } from '@/components/AppShell';
import { SegmentedNav } from '@/components/ui/segmented';
import { useCatalogRealtime } from '@/features/catalog/hooks';
import { CompareProvider, useCompare } from './compareStore';

function SalesNav() {
  const { ids } = useCompare();
  return (
    <SegmentedNav
      layoutId="sales-tab"
      items={[
        { to: '/sales', label: 'Find phone', end: true, alsoActive: /^\/sales\/product\// },
        { to: '/sales/compare', label: 'Compare', badge: ids.length },
        { to: '/sales/my-sales', label: 'My sales' },
      ]}
    />
  );
}

export function SalesLayout() {
  useCatalogRealtime();
  return (
    <CompareProvider>
      <AppShell sub="Sales desk" nav={<SalesNav />} />
    </CompareProvider>
  );
}
