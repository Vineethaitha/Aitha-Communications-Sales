// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import App from './App';
import { qk } from '@/lib/queryClient';
import { CompareProvider } from '@/modules/sales/compareStore';
import { SearchPage } from '@/modules/sales/SearchPage';
import { makeProduct } from '@/test/fixtures';

describe('UI smoke', () => {
  it('boots to the login screen when signed out', async () => {
    window.history.pushState({}, '', '/');
    render(<App />);
    expect(await screen.findByRole('button', { name: /sign in/i })).toBeTruthy();
  });

  it('salesperson search shows the owner-prioritised phone first and hides out-of-stock', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
    qc.setQueryData(qk.catalog, [
      makeProduct({ id: 'a', model: 'Phone A', selling_price: 18999, recommendation_rating: 3 }),
      makeProduct({ id: 'b', model: 'Phone B', selling_price: 19499, recommendation_rating: 5 }),
      makeProduct({ id: 'c', model: 'Phone C', selling_price: 17999, recommendation_rating: 2 }),
      makeProduct({ id: 'd', model: 'Phone D', selling_price: 19000, recommendation_rating: 5, stock_qty: 0 }),
    ]);
    qc.setQueryData(qk.brands, [{ id: 'samsung', name: 'Samsung' }]);

    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/sales?max=20000']}>
          <CompareProvider>
            <Routes>
              <Route path="/sales" element={<SearchPage />} />
            </Routes>
          </CompareProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const cards = await screen.findAllByRole('article');
    expect(cards.map((c) => within(c).getByRole('heading').textContent)).toEqual(['Samsung Phone B', 'Samsung Phone A', 'Samsung Phone C']);
    expect(within(cards[0]).getByText('Top Pick')).toBeTruthy();
    expect(screen.getByText(/1 out of stock/)).toBeTruthy();
    expect(screen.queryByText(/Phone D/)).toBeNull();
  });
});
