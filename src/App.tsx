import { Layout } from './components/Layout';
import { StoreProvider, useStore } from './context/StoreContext';
import { AboutContactPage } from './pages/AboutContactPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { CartPage } from './pages/CartPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { HomePage } from './pages/HomePage';
import { OrderConfirmationPage } from './pages/OrderConfirmationPage';
import { OrderPaymentPage } from './pages/OrderPaymentPage';
import { PaymentProofPage } from './pages/PaymentProofPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ProductsPage } from './pages/ProductsPage';
import { TrackOrderPage } from './pages/TrackOrderPage';

function AppRouter() {
  const { route, bootstrapError, refreshBootstrap } = useStore();

  const [pathname, search = ''] = route.split('?');
  const params = new URLSearchParams(search);

  if (pathname.startsWith('/admin')) {
    return <AdminDashboardPage />;
  }

  let page: React.ReactNode;

  if (pathname === '/' || pathname === '') {
    page = <HomePage />;
  } else if (pathname === '/products') {
    page = <ProductsPage />;
  } else if (pathname.startsWith('/products/')) {
    const slug = decodeURIComponent(pathname.replace('/products/', '').split('/')[0]);
    page = <ProductDetailPage slug={slug} />;
  } else if (pathname === '/categories') {
    page = <CategoriesPage />;
  } else if (pathname === '/cart') {
    page = <CartPage />;
  } else if (pathname === '/checkout') {
    page = <CheckoutPage />;
  } else if (/^\/orders\/[^/]+\/payment$/.test(pathname)) {
    const orderNumber = decodeURIComponent(pathname.split('/')[2]);
    page = <OrderPaymentPage orderNumber={orderNumber} token={params.get('token') || ''} />;
  } else if (/^\/orders\/[^/]+\/proof$/.test(pathname)) {
    const orderNumber = decodeURIComponent(pathname.split('/')[2]);
    page = (
      <PaymentProofPage
        orderNumber={orderNumber}
        token={params.get('token') || ''}
        methodIdParam={params.get('method') || undefined}
      />
    );
  } else if (/^\/orders\/[^/]+\/confirmation$/.test(pathname)) {
    const orderNumber = decodeURIComponent(pathname.split('/')[2]);
    page = <OrderConfirmationPage orderNumber={orderNumber} token={params.get('token') || ''} />;
  } else if (pathname === '/track') {
    page = <TrackOrderPage />;
  } else if (pathname === '/about') {
    page = <AboutContactPage />;
  } else {
    page = <HomePage />;
  }

  return (
    <Layout>
      {bootstrapError ? (
        <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
          <p className="text-base font-bold text-[#C83C3C]">{bootstrapError}</p>
          <button
            type="button"
            onClick={refreshBootstrap}
            className="px-5 py-2.5 rounded-[12px] bg-[#171717] text-[#FFFFFF] text-sm font-semibold"
          >
            إعادة المحاولة
          </button>
        </div>
      ) : (
        page
      )}
    </Layout>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <AppRouter />
    </StoreProvider>
  );
}
