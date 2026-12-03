import { lazy, Suspense, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuditInsightsDrawer } from './components/AuditInsightsDrawer';
import { CartDrawer } from './components/CartDrawer';
import { CatalogSection } from './components/CatalogSection';
import { CheckoutModal } from './components/CheckoutModal';
import { Header } from './components/Header';
import { HeroEditorial } from './components/HeroEditorial';
import { LookbookEditorial } from './components/LookbookEditorial';
import { ProductDetailModal } from './components/ProductDetailModal';
import { TestimonialsAndFooter } from './components/TestimonialsAndFooter';
import { ToastAndFloatingActions } from './components/ToastNotification';
import { VirtualFittingRoomModal } from './components/VirtualFittingRoomModal';
import { ShopProvider } from './context/ShopContext';
import { CategorySlug } from './types/shop';

const AdminDashboardPage = lazy(() =>
  import('./admin/AdminDashboardPage').then((m) => ({
    default: m.AdminDashboardPage,
  }))
);

const CustomerOrdersPage = lazy(() =>
  import('./pages/CustomerOrdersPage').then((m) => ({
    default: m.CustomerOrdersPage,
  }))
);

function StorefrontPage() {
  const [selectedCategory, setSelectedCategory] =
    useState<CategorySlug>('todos');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showOnlyFavorites, setShowOnlyFavorites] = useState<boolean>(false);

  const handleToggleFavoritesView = () => {
    setShowOnlyFavorites((prev) => !prev);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2] text-[#1B1715]">
      <Header
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        showOnlyFavorites={showOnlyFavorites}
        onToggleFavoritesView={handleToggleFavoritesView}
      />

      <main className="flex-1">
        <HeroEditorial />

        <CatalogSection
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          showOnlyFavorites={showOnlyFavorites}
          onToggleFavoritesView={handleToggleFavoritesView}
        />

        <LookbookEditorial />
      </main>

      <TestimonialsAndFooter onSelectCategory={setSelectedCategory} />

      <ProductDetailModal />
      <VirtualFittingRoomModal />
      <CartDrawer />
      <CheckoutModal />
      <AuditInsightsDrawer />
      <ToastAndFloatingActions />
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <ShopProvider>
        <Suspense
          fallback={
            <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center text-xs uppercase tracking-widest text-[#6E655F]">
              Carregando VC Closet...
            </div>
          }
        >
          <Routes>
            <Route path="/" element={<StorefrontPage />} />
            <Route path="/meus-pedidos" element={<CustomerOrdersPage />} />
            <Route path="/admin/*" element={<AdminDashboardPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </ShopProvider>
    </BrowserRouter>
  );
}

export default App;
