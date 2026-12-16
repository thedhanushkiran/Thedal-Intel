import React, { useState, useRef, useEffect } from 'react';
import {
  JurisdictionUnit,
  NavSectionId,
  SystemNotification,
  TimeframeOption,
} from '../types/intelligence';
import cyberCrimeWingLogo from '../assets/images/tamilnadu-cyber-crime-wing.jpg';
import { SessionUser } from '../services/api';
import { Icon } from './Icon';

interface ShellLayoutProps {
  currentUser: SessionUser;
  onLogout: () => void;
  activeNav: NavSectionId;
  onNavigate: (nav: NavSectionId) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  jurisdiction: JurisdictionUnit;
  onJurisdictionChange: (j: JurisdictionUnit) => void;
  timeframe: TimeframeOption;
  onTimeframeChange: (t: TimeframeOption) => void;
  showTopFilters: boolean;
  verificationCount: number;
  notifications: SystemNotification[];
  onMarkAllRead: () => void;
  onNotificationInspect: (complaintId: string, notifId: string) => void;
  children: React.ReactNode;
}

interface NavItem {
  id: NavSectionId;
  label: string;
  icon: string;
  badgeCount?: number;
  badgeTone?: 'warning' | 'error';
}

export const ShellLayout: React.FC<ShellLayoutProps> = ({
  currentUser,
  onLogout,
  activeNav,
  onNavigate,
  searchQuery,
  onSearchChange,
  jurisdiction,
  onJurisdictionChange,
  timeframe,
  onTimeframeChange,
  showTopFilters,
  verificationCount,
  notifications,
  onMarkAllRead,
  onNotificationInspect,
  children,
}) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const mainContentRef = useRef<HTMLElement>(null);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const initials = currentUser.full_name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const mainContent = mainContentRef.current;
    if (!mainContent) return;

    mainContent.classList.remove('motion-enter');
    void mainContent.offsetWidth;
    mainContent.classList.add('motion-enter');
  }, [activeNav]);

  const navItems: NavItem[] = [
    { id: 'overview', label: 'Overview', icon: 'dashboard' },
    { id: 'ncrp-complaints', label: 'NCRP Complaints', icon: 'assignment' },
    { id: 'indicator-explorer', label: 'Indicator Explorer', icon: 'manage_search' },
    { id: 'domain-intelligence', label: 'Domain Intelligence', icon: 'dns' },
    { id: 'website-analysis', label: 'Website Analysis', icon: 'web' },
    { id: 'payment-intelligence', label: 'Payment Intelligence', icon: 'account_balance_wallet' },
    { id: 'risk-assessment', label: 'Risk Assessment', icon: 'assessment' },
    { id: 'infrastructure-correlation', label: 'Infrastructure Correlation', icon: 'hub' },
    { id: 'evidence-vault', label: 'Evidence Vault', icon: 'folder_managed' },
    {
      id: 'human-verification',
      label: 'Human Verification',
      icon: 'fact_check',
      badgeCount: verificationCount,
      badgeTone: 'warning',
    },
    {
      id: 'monitoring-alerts',
      label: 'Monitoring & Alerts',
      icon: 'notifications_active',
      badgeCount: unreadCount > 0 ? unreadCount : undefined,
      badgeTone: 'error',
    },
    { id: 'reports-notices', label: 'Reports & Notices', icon: 'description' },
    { id: 'settings', label: 'Settings', icon: 'settings' },
  ];

  const effectiveActiveNav: NavSectionId =
    activeNav === 'investigation-details' ? 'ncrp-complaints' : activeNav;

  const handleNavClick = (id: NavSectionId) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-light-surface text-light-on-surface">
      {/* Mobile Drawer Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 lg:hidden motion-backdrop-enter"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Collapsible Dark Navy Sidebar */}
      <aside
        id="app-sidebar"
        className={`${
          sidebarCollapsed ? 'w-16' : 'w-64'
        } fixed lg:sticky top-0 left-0 z-40 h-screen shrink-0 bg-navy-surface text-on-navy-surface border-r border-navy-border flex flex-col transition-all duration-surface-enter ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Brand Header */}
        <div
          className={`min-h-14 px-gutter-md py-2 border-b border-navy-border flex items-center gap-gutter-sm shrink-0 ${
            sidebarCollapsed ? 'justify-between lg:justify-center' : 'justify-between'
          }`}
        >
          {!sidebarCollapsed && (
            <div className="flex flex-1 items-center gap-gutter-sm min-w-0">
              <button
                type="button"
                onClick={() => handleNavClick('overview')}
                className="w-8 h-8 rounded-full bg-white flex items-center justify-center shrink-0 overflow-hidden focus-visible:outline-2 focus-visible:outline-white transition-transform duration-state-change hover:scale-105"
                title="Thedal Intelligence — Tamil Nadu Cyber Crime Wing"
              >
                <img
                  src={cyberCrimeWingLogo}
                  alt="Tamil Nadu Cyber Crime Wing logo"
                  className="h-full w-full object-contain"
                />
              </button>
              <div className="sidebar-label min-w-0 flex-1">
                <p className="font-headline text-title-md text-on-navy-surface leading-tight truncate">
                  Thedal Intelligence
                </p>
                <p className="font-label text-label-sm text-on-navy-surface-elevated opacity-90 whitespace-normal break-words leading-tight">
                  Tamil Nadu Cyber Crime Wing
                </p>
              </div>
            </div>
          )}
          <button
            id="sidebar-toggle"
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label="Toggle navigation sidebar"
            aria-expanded={!sidebarCollapsed}
            aria-controls="app-sidebar-navigation"
            className="hidden lg:inline-flex w-8 h-8 shrink-0 items-center justify-center rounded text-on-navy-surface-elevated hover:bg-navy-surface-elevated transition-[background-color,transform] duration-state-change hover:scale-105 active:scale-95"
          >
            <Icon
              name={sidebarCollapsed ? 'menu' : 'menu_open'}
              className="shrink-0 text-[20px]"
            />
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation sidebar"
            className="lg:hidden w-8 h-8 shrink-0 inline-flex items-center justify-center rounded text-on-navy-surface-elevated hover:bg-navy-surface-elevated"
          >
            <Icon name="close" className="text-[20px]" />
          </button>
        </div>

        {/* Primary Navigation */}
        <nav
          id="app-sidebar-navigation"
          aria-label="Main navigation"
          className="flex-1 overflow-y-auto py-gutter-md px-gutter-sm flex flex-col gap-gutter-xs"
        >
          {navItems.map((item) => {
            const isActive = effectiveActiveNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                aria-current={isActive ? 'page' : undefined}
                title={sidebarCollapsed ? item.label : undefined}
                className={`w-full text-left flex items-center justify-between gap-gutter-sm px-gutter-sm py-2 rounded transition-[color,background-color,transform] duration-state-change hover:-translate-y-px active:translate-y-0 ${
                  isActive
                    ? 'bg-light-primary-container text-light-on-primary-container font-label text-label-lg'
                    : 'text-on-navy-surface-elevated hover:bg-navy-surface-elevated font-body text-body-sm'
                }`}
              >
                <span className="flex items-center gap-gutter-sm min-w-0">
                  <Icon name={item.icon} className="text-[18px] shrink-0" />
                  {!sidebarCollapsed && <span className="sidebar-label truncate">{item.label}</span>}
                </span>
                {!sidebarCollapsed && item.badgeCount !== undefined && (
                  <span
                    className={`sidebar-label inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full font-label text-label-sm tabular-nums ${
                      item.badgeTone === 'error'
                        ? 'bg-light-error text-light-on-error'
                        : 'bg-warning text-on-warning'
                    }`}
                  >
                    {item.badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Analyst Identity Footer */}
        <div
          className={`p-gutter-md border-t border-navy-border flex items-center gap-gutter-sm shrink-0 ${
            sidebarCollapsed ? 'flex-col' : ''
          }`}
        >
          <div className="w-8 h-8 rounded-full bg-navy-surface-elevated border border-navy-border flex items-center justify-center shrink-0 font-label text-label-sm text-on-navy-surface">
            {initials}
          </div>
          {!sidebarCollapsed && (
            <div className="sidebar-label min-w-0 flex-1">
              <p className="font-label text-label-lg text-on-navy-surface truncate">
                {currentUser.full_name}
              </p>
              <p className="mt-1 inline-flex max-w-full rounded bg-navy-surface-elevated px-1.5 py-0.5 font-label text-label-sm text-on-navy-surface whitespace-normal break-words leading-tight">
                {currentUser.role === 'admin'
                  ? 'Administrator'
                  : currentUser.role === 'intern'
                    ? 'CyberSecurity Intern'
                    : 'Analyst'}
              </p>
            </div>
          )}
          {!sidebarCollapsed && (
            <img
              src={cyberCrimeWingLogo}
              alt="Tamil Nadu Cyber Crime Wing logo"
              title="Tamil Nadu Cyber Crime Wing"
              className="h-7 w-7 shrink-0 rounded-full bg-white p-0.5 object-contain"
            />
          )}
          <button
            type="button"
            onClick={onLogout}
            aria-label="Sign out"
            title="Sign out"
            className={`w-8 h-8 shrink-0 inline-flex items-center justify-center rounded text-on-navy-surface-elevated hover:bg-navy-surface-elevated ${
              sidebarCollapsed ? '' : 'ml-auto'
            }`}
          >
            <Icon name="logout" className="text-[18px]" />
          </button>
        </div>
      </aside>

      {/* Main Workspace Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Navigation Bar */}
        <header className="h-14 bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-md lg:px-gutter-lg flex items-center justify-between gap-gutter-md sticky top-0 z-20">
          <div className="flex items-center gap-gutter-sm flex-1 max-w-lg">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low"
            >
              <Icon name="menu" className="text-[18px]" />
            </button>

            <div className="flex-1 relative flex items-center">
              <Icon
                name="search"
                className="text-[18px] text-light-outline absolute left-3 pointer-events-none"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                aria-label="Search complaints, domains, IPs, hashes, or UPI IDs"
                placeholder="Search NCRP ID, domain, IP, SHA-256, or UPI ID..."
                className="w-full rounded border border-light-outline-variant bg-light-surface pl-9 pr-gutter-md py-1.5 font-body text-body-sm text-light-on-surface placeholder:text-light-outline focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </div>
          </div>

          <div className="flex items-center gap-gutter-sm shrink-0">
            {showTopFilters && (
              <>
                <select
                  aria-label="Filter by jurisdiction"
                  value={jurisdiction}
                  onChange={(e) => onJurisdictionChange(e.target.value as JurisdictionUnit)}
                  className="hidden sm:block rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-1.5 font-body text-body-sm text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                >
                  <option value="All Tamil Nadu Units">All Tamil Nadu Units</option>
                  <option value="Chennai Cyber Cell">Chennai Cyber Cell</option>
                  <option value="Coimbatore City">Coimbatore City</option>
                  <option value="Madurai Range">Madurai Range</option>
                  <option value="Salem Range">Salem Range</option>
                  <option value="Tiruchirappalli Unit">Tiruchirappalli Unit</option>
                  <option value="Erode Unit">Erode Unit</option>
                </select>
                <select
                  aria-label="Filter by timeframe"
                  value={timeframe}
                  onChange={(e) => onTimeframeChange(e.target.value as TimeframeOption)}
                  className="hidden md:block rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-1.5 font-body text-body-sm text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                >
                  <option value="Last 24 Hours">Last 24 Hours</option>
                  <option value="Last 7 Days">Last 7 Days</option>
                  <option value="Last 30 Days">Last 30 Days</option>
                  <option value="All Time">All Time</option>
                </select>
              </>
            )}

            <div className="hidden xl:flex items-center gap-gutter-xs px-gutter-sm py-1 rounded bg-success-container text-on-success-container font-label text-label-sm whitespace-nowrap shrink-0">
              <Icon name="check_circle" className="text-[14px]" />
              <span>NCRP Sync: Active</span>
            </div>

            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label={`View system notifications (${unreadCount} unread)`}
                aria-expanded={notifOpen}
                className="relative p-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-light-surface-container-low transition-colors duration-state-change"
              >
                <Icon name="notifications" className="text-[18px]" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-light-error text-light-on-error font-label text-label-sm tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-lg z-50 overflow-hidden motion-menu-enter">
                  <div className="px-gutter-md py-gutter-sm border-b border-light-outline-variant bg-light-surface-container-low flex items-center justify-between">
                    <span className="font-title text-title-md text-light-on-surface">
                      Intelligence Alerts ({unreadCount} unread)
                    </span>
                    <button
                      type="button"
                      onClick={onMarkAllRead}
                      className="font-label text-label-sm text-light-primary hover:underline"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-light-outline-variant">
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        className={`p-gutter-sm flex flex-col gap-1 ${
                          !n.read ? 'bg-light-surface-container/40' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-label text-label-lg text-light-on-surface leading-snug">
                            {n.title}
                          </p>
                          <span
                            className={`font-label text-label-sm shrink-0 ${
                              n.severity === 'error'
                                ? 'text-light-error'
                                : n.severity === 'warning'
                                ? 'text-warning'
                                : 'text-info'
                            }`}
                          >
                            {n.severity.toUpperCase()}
                          </span>
                        </div>
                        <p className="font-body text-body-sm text-light-on-surface-variant">
                          {n.detail}
                        </p>
                        <div className="flex items-center justify-between mt-1">
                          <span className="font-mono text-mono-sm text-light-outline tabular-nums">
                            {n.timestamp}
                          </span>
                          {n.complaintId && (
                            <button
                              type="button"
                              onClick={() => {
                                setNotifOpen(false);
                                onNotificationInspect(n.complaintId!, n.id);
                              }}
                              className="font-label text-label-sm text-light-primary hover:underline"
                            >
                              Inspect Case
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main
          ref={mainContentRef}
          className="flex-1 p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-lg motion-enter"
        >
          {children}
        </main>
      </div>
    </div>
  );
};
