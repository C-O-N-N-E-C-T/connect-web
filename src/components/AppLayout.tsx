import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { ACCESS_DENIED_MESSAGE, isAccessDeniedState } from '../auth/accessDenied';
import { SupplementaryDisclaimer } from './SupplementaryDisclaimer';
import { BrandMark } from './BrandMark';
import { ProfileAvatar } from './ProfileAvatar';
import { SeismographBackground } from './SeismographBackground';
import { roleLabel } from '../admin/labels';

/**
 * Shared shell for every authenticated panel view. Same look as the login screen (docs/DESIGN.md §4):
 * gradient + grid background with the seismograph trace, a white card with the red top stripe, the
 * CONNECT mark and the signed-in user with the profile symbol used in the mobile app. The disclaimer lives here so
 * no main view can omit it (AC-29: 100% of main layout views).
 */
export function AppLayout({
  title,
  wide = false,
  children,
}: {
  title: string;
  /** OSP-72: wider container for the admin tables. */
  wide?: boolean;
  children?: ReactNode;
}) {
  const navigate = useNavigate();
  const { logout, session, role } = useAuth();
  const email = session?.user?.email ?? null;
  const [loggingOut, setLoggingOut] = useState(false);
  const loggingOutRef = useRef(false);
  const location = useLocation();
  // OSP-71: yetkisiz bir sayfadan (ör. coordinator -> /admin) buraya yönlendirildiysek uyarı
  // gösterilir. Değer ilk render'da navigation state'inden okunur ve bileşen yaşadıkça kalır.
  const [accessDenied] = useState(() => isAccessDeniedState(location.state));

  // State aşağıdaki efektte geçmişten silinir: BrowserRouter state'i history'de tuttuğu için,
  // silinmezse sayfa yenilendiğinde uyarı yeniden çıkardı. Okumayı başlangıç değerinde, silmeyi
  // efektte yapmak StrictMode'un çift çalıştırmasında da uyarıyı görünür bırakır.
  useEffect(() => {
    if (isAccessDeniedState(location.state)) {
      navigate(
        { pathname: location.pathname, search: location.search, hash: location.hash },
        { replace: true, state: null },
      );
    }
  }, [location, navigate]);

  // Logout flow D1/D2 (see src/auth/logout.ts): never gets stuck, always ends on /login.
  async function handleLogout() {
    if (loggingOutRef.current) return; // ignore double clicks
    loggingOutRef.current = true;
    setLoggingOut(true);
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="panel-screen">
      <SeismographBackground />
      <main className={wide ? 'main-wide' : undefined}>
        <header className="panel-header">
          <div className="panel-brand">
            <BrandMark />
            <div>
              <p className="panel-system">CONNECT · Afet Koordinasyon Bilgi Sistemi</p>
              <h1>{title}</h1>
            </div>
          </div>
          <div className="panel-user">
            <ProfileAvatar />
            <div className="panel-user-text">
              {email && <span className="panel-user-email">{email}</span>}
              {role && <span className="panel-user-role">{roleLabel(role)}</span>}
            </div>
            <button type="button" onClick={handleLogout} disabled={loggingOut}>
              {loggingOut ? 'Çıkış yapılıyor…' : 'Çıkış yap'}
            </button>
          </div>
        </header>
        <SupplementaryDisclaimer />
        {accessDenied && (
          <div role="alert" className="banner-error panel-banner">
            {ACCESS_DENIED_MESSAGE}
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
