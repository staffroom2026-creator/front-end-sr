import { createElement, useEffect, useRef, useState } from 'react';
import { MdMenu, MdClose, MdNotificationsNone } from 'react-icons/md';
import { FiLogOut } from 'react-icons/fi';
import { API_ORIGIN } from '../../services/api';
import BrandLogo from '../BrandLogo';
import './AdminFrame.css';

function AdminIdentity({ user, role }) {
  const name = user?.full_name || user?.email || 'Internal Admin';
  const initials = name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  const photo = user?.avatar_url || user?.profile_photo || user?.photo_url;
  const [failedImage, setFailedImage] = useState(null);
  const src = photo && (/^https?:\/\//i.test(photo) ? photo : API_ORIGIN + '/' + String(photo).replace(/^\//, ''));

  return (
    <div className="ia-identity">
      <div className="ia-identity-copy">
        <strong>{name}</strong>
        <span>{role || 'Internal Administration'}</span>
      </div>
      <span className="ia-avatar" title={name}>
        {src && failedImage !== src
          ? <img src={src} alt="" onError={() => setFailedImage(src)} />
          : initials}
      </span>
    </div>
  );
}

export default function AdminFrame({
  children, user, role, navItems, activeTab, currentSection, onNavigate, onLogout,
  hasUnread, hasReports,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuToggle = useRef(null);
  const canReadNotifications = navItems.some(([key]) => key === 'notifications');

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [activeTab]);

  function closeMenu() {
    setMenuOpen(false);
    menuToggle.current?.focus();
  }

  function navigate(key) {
    if (menuOpen) closeMenu();
    onNavigate(key);
  }

  return (
    <div className="internal-admin-frame"
      onKeyDown={event => { if (menuOpen && event.key === 'Escape') closeMenu(); }}>
      <header className="internal-admin-header">
        <div className="ia-topbar">
          <button type="button" className="ia-menu-toggle" ref={menuToggle}
            aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
            aria-expanded={menuOpen} aria-controls="admin-navigation"
            onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <MdClose size={24} /> : <MdMenu size={24} />}
          </button>
          <BrandLogo />
          {canReadNotifications && (
            <button type="button" className="ia-notifications" aria-label={hasUnread ? 'Notifications, unread' : 'Notifications'}
              onClick={() => navigate('notifications')}>
              <MdNotificationsNone size={24} />
              {hasUnread && <span className="ia-dot" />}
            </button>
          )}
          <AdminIdentity user={user} role={role} />
        </div>
      </header>
      {menuOpen && <button type="button" className="ia-scrim" onClick={closeMenu} aria-label="Dismiss menu" />}
      <aside className={'internal-admin-sidebar' + (menuOpen ? ' is-open' : '')} id="admin-navigation">
        <nav className="internal-admin-nav" aria-label="Internal administration">
          {navItems.map(([key, label, Icon]) => (
            <button key={key} type="button" className="internal-admin-nav-item"
              onClick={() => navigate(key)} title={label}
              aria-current={key === currentSection ? 'page' : undefined}>
              {createElement(Icon, { size: 18, 'aria-hidden': true })}
              <span>{label}</span>
              {key === 'reports' && hasReports && <span className="ia-dot" />}
            </button>
          ))}
        </nav>
        <div className="ia-logout-wrap">
          <button type="button" className="internal-admin-logout" onClick={onLogout}>
            <FiLogOut size={17} aria-hidden="true" /> Log out
          </button>
        </div>
      </aside>
      <main className={'internal-admin-content' + (activeTab === 'overview' ? ' is-overview' : '')}>
        {children}
      </main>
    </div>
  );
}
