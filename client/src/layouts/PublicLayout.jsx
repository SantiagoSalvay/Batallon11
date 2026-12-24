import { Suspense } from 'react';
import { Outlet } from 'react-router';
import Navbar from '../components/Navbar.jsx';
import Footer from '../components/Footer.jsx';
import CookieNotice from '../components/CookieNotice.jsx';
import { CookieConsentProvider } from '../context/CookieConsentContext.jsx';
import { usePageBackground } from '../context/PageBackgroundContext.jsx';

export default function PublicLayout() {
  const { darkMode } = usePageBackground();

  return (
    <div
      className={`public-site flex min-h-screen flex-col overflow-x-clip transition-colors duration-300 ${
        darkMode ? 'page-dark bg-noche-950 text-white' : 'bg-papel text-petrol-950'
      }`}
    >
      <CookieConsentProvider>
        <CookieNotice />
        <Navbar />
        <main className="flex-1">
          <Suspense fallback={<div className="min-h-screen" />}>
            <Outlet />
          </Suspense>
        </main>
        <Footer />
      </CookieConsentProvider>
    </div>
  );
}
