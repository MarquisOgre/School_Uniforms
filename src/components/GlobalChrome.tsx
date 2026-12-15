import { useEffect, useState, type ReactNode } from 'react'
import { loadSiteBranding, applySiteFavicon, DEFAULT_LOGO_URL } from '../lib/branding'
import {
  ArrowLeft,
  LogOut,
  ShoppingCart,
  Home,
  Package,
  ShoppingBag,
  ClipboardList,
  UserRound,
} from 'lucide-react'

type GlobalHeaderProps = {
  portal: 'customer' | 'admin'
  title: string
  subtitle?: string
  onBack?: () => void
  backLabel?: string
  onLogout?: () => void
  cartCount?: number
  onCart?: () => void
  branchName?: string
  userLabel?: string
}

export function GlobalHeader({
  portal,
  title,
  subtitle,
  onBack,
  backLabel,
  onLogout,
  cartCount = 0,
  onCart,
  branchName,
  userLabel,
}: GlobalHeaderProps) {
  const [logo, setLogo] = useState(() => localStorage.getItem('school_uniform_selected_school_logo') || DEFAULT_LOGO_URL)
  const [logoSize, setLogoSize] = useState(() => ({ width: Number(localStorage.getItem('school_uniform_selected_school_logo_width')) || 175, height: Number(localStorage.getItem('school_uniform_selected_school_logo_height')) || 48 }))
  useEffect(() => {
    const savedFavicon = localStorage.getItem('school_uniform_selected_school_favicon')
    const savedSchoolName = localStorage.getItem('school_uniform_selected_school_name')
    if (savedSchoolName) document.title = savedSchoolName
    if (savedFavicon) applySiteFavicon(savedFavicon)
    const load = () => {
      void loadSiteBranding().then((branding) => {
        if (!localStorage.getItem('school_uniform_selected_school_logo')) setLogo(branding.logoUrl)
        applySiteFavicon(localStorage.getItem('school_uniform_selected_school_favicon') || branding.faviconUrl)
      })
    }
    load()
    const onUpdate = (event: Event) => {
      const detail = (event as CustomEvent<{ logoUrl?: string; faviconUrl?: string }>).detail
      if (detail?.logoUrl) setLogo(detail.logoUrl)
      if (detail?.faviconUrl && !localStorage.getItem('school_uniform_selected_school_favicon')) applySiteFavicon(detail.faviconUrl)
    }
    const onSchoolChange = (event: Event) => {
      const school = (event as CustomEvent<{ name?: string; logo_url?: string; favicon_url?: string; logo_width_px?: number; logo_height_px?: number }>).detail
      setLogo(school?.logo_url || DEFAULT_LOGO_URL)
      const nextSize = { width: school?.logo_width_px || 175, height: school?.logo_height_px || 48 }
      setLogoSize(nextSize)
      localStorage.setItem('school_uniform_selected_school_logo_width', String(nextSize.width))
      localStorage.setItem('school_uniform_selected_school_logo_height', String(nextSize.height))
      if (school?.name) {
        localStorage.setItem('school_uniform_selected_school_name', school.name)
        document.title = school.name
      }
      if (school?.favicon_url) applySiteFavicon(school.favicon_url)
      else void loadSiteBranding().then((branding) => applySiteFavicon(branding.faviconUrl))
    }
    window.addEventListener('site-branding:updated', onUpdate)
    window.addEventListener('school:changed', onSchoolChange)
    return () => {
      window.removeEventListener('site-branding:updated', onUpdate)
      window.removeEventListener('school:changed', onSchoolChange)
    }
  }, [])
  return (
    <header className={`global-header global-header-${portal}`}>
      <div className="global-header-inner">
        <div className="global-brand">
          <img src={logo} alt={localStorage.getItem("school_uniform_selected_school_name") || "Selected school"} style={{ width: `${logoSize.width}px`, height: `${logoSize.height}px`, maxHeight: 'none', objectFit: 'contain' }} />
          {portal === 'customer' && (
            <div className="customer-header-account-actions">
              <button
                type="button"
                className="customer-header-icon"
                aria-label="Profile"
                title="Profile"
                onClick={() => {
                  window.location.href = '/app/profile'
                }}
              >
                <UserRound size={18} />
              </button>
              <button
                type="button"
                className="customer-header-icon"
                aria-label="Logout"
                title="Logout"
                onClick={onLogout}
              >
                <LogOut size={18} />
              </button>
            </div>
          )}
          {portal === 'admin' && (
            <div>
              <strong>{title}</strong>
              {subtitle && <span>{subtitle}</span>}
            </div>
          )}
        </div>
        <div className="global-header-actions">
          {onCart && (
            <button className="global-button global-button-light" onClick={onCart}>
              <ShoppingCart size={16} /> Cart{cartCount > 0 && <b>{cartCount}</b>}
            </button>
          )}
          {portal === 'admin' && onBack && (
            <button className="global-button" onClick={onBack}>
              <ArrowLeft size={16} /> {backLabel || 'Back to Dashboard'}
            </button>
          )}
          {portal === 'admin' && onLogout && (
            <button className="global-button global-button-outline" onClick={onLogout}>
              <LogOut size={16} /> Logout
            </button>
          )}
        </div>
      </div>
    </header>
  )
}

export function GlobalFooter({ portal = 'customer' }: { portal?: 'customer' | 'admin' }) {
  const [logo, setLogo] = useState(() => localStorage.getItem('school_uniform_selected_school_logo') || DEFAULT_LOGO_URL)
  const [logoSize, setLogoSize] = useState(() => ({ width: Number(localStorage.getItem('school_uniform_selected_school_logo_width')) || 175, height: Number(localStorage.getItem('school_uniform_selected_school_logo_height')) || 48 }))
  useEffect(() => {
    void loadSiteBranding().then((branding) => {
      if (!localStorage.getItem('school_uniform_selected_school_logo')) setLogo(branding.logoUrl)
    })
    const onSchoolChange = (event: Event) => {
      const school = (event as CustomEvent<{ logo_url?: string; logo_width_px?: number; logo_height_px?: number }>).detail
      setLogo(school?.logo_url || DEFAULT_LOGO_URL)
      setLogoSize({ width: school?.logo_width_px || 175, height: school?.logo_height_px || 48 })
    }
    window.addEventListener('school:changed', onSchoolChange)
    return () => window.removeEventListener('school:changed', onSchoolChange)
  }, [])
  return (
    <footer className={`global-footer global-footer-${portal}`}>
      <div className="global-footer-inner">
        <div>
          <img src={logo} alt="Selected school" style={{ width: `${logoSize.width}px`, height: `${logoSize.height}px`, maxHeight: 'none', objectFit: 'contain' }} />
          <p>School uniforms, made simple.</p>
        </div>
        <div className="global-footer-meta">
          <span>© 2026 Artisan. All rights reserved.</span>
          <span>Developed by Dexorzo Creations.</span>
          <span>School-specific shopping • Secure access</span>
        </div>
      </div>
    </footer>
  )
}

export function CustomerPageFrame({
  title,
  subtitle,
  onBack,
  onLogout,
  cartCount,
  onCart,
  branchName,
  userLabel,
  children,
}: {
  title: string
  subtitle?: string
  onBack: () => void
  onLogout: () => void
  cartCount: number
  onCart: () => void
  branchName: string
  userLabel: string
  children: ReactNode
}) {
  const nav = [
    ['dashboard', 'Dashboard', Home],
    ['packages', 'Uniform Packages', Package],
    ['products', 'Individual Products', ShoppingBag],
    ['orders', 'My Orders', ClipboardList],
    ['profile', 'Profile', UserRound],
  ] as const

  return (
    <div className="portal">
      <GlobalHeader
        portal="customer"
        title=""
        subtitle={subtitle}
        onLogout={onLogout}
        cartCount={cartCount}
        onCart={onCart}
        branchName={branchName}
        userLabel={userLabel}
      />
      <div className="portal-layout">
        <aside className="sidebar">
          <nav>
            {nav.map(([key, label, Icon]) => (
              <button
                key={key}
                onClick={() => {
                  if (key === 'dashboard') window.location.href = '/app'
                  else window.location.href = '/app/' + key
                }}
              >
                <Icon size={18} />
                {label}
              </button>
            ))}
          </nav>
          <button className="sidebar-logout" onClick={onLogout}>
            <LogOut size={17} /> Logout
          </button>
        </aside>
        <main className="portal-main">
          <div className="portal-header checkout-portal-header">
            <div>
              <p className="eyebrow">{branchName}</p>
              <h1>{title}</h1>
            </div>
            <div className="header-user">
              <div className="avatar">{(userLabel || 'U').slice(0, 1).toUpperCase()}</div>
              <div>
                <strong>{userLabel || 'Parent / Student'}</strong>
                <span>Parent / Student</span>
              </div>
            </div>
          </div>
          <div className="customer-page-frame-content">{children}</div>
        </main>
      </div>
    </div>
  )
}
