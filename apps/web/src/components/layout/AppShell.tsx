import React, { useState, useCallback, useEffect } from 'react';
import { guardShortcut } from '../../lib/shortcuts/guard';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { 
  Home,
  FolderOpen, 
  Layers, 
  FileText, 
  GitBranch, 
  BarChart3, 
  Settings, 
  Search, 
  Command, 
  Bell, 
  User, 
  LogOut,
  Menu,
  X
} from 'lucide-react';
import { cn } from '../../utils/cn';
import { useBrand, BRAND_ASSETS } from '../../hooks/useBrand';
import { CommandPalette } from '../ui/CommandPalette';
import { usePageAnnouncement, useSkipLinks } from '../../hooks/useAccessibility';

// Mock auth hook - replace with actual implementation
const useAuth = () => ({
  user: { name: 'Demo User', email: 'demo@autobotz.com' },
  logout: () => console.log('Logout')
});

interface NavigationItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  href: string;
  shortcut?: string;
  badge?: number;
}

const navigationItems: NavigationItem[] = [
  { id: 'home', label: 'Home', icon: Home, href: '/app', shortcut: 'G H' },
  { id: 'projects', label: 'Projects', icon: FolderOpen, href: '/app/projects', shortcut: 'G P' },
  { id: 'backlog', label: 'Backlog', icon: Layers, href: '/app/backlog', shortcut: 'G B' },
  { id: 'docs', label: 'Documents', icon: FileText, href: '/app/docs', shortcut: 'G D' },
  { id: 'flows', label: 'Flows', icon: GitBranch, href: '/app/flows', shortcut: 'G F' },
  { id: 'reports', label: 'Reports', icon: BarChart3, href: '/app/reports', shortcut: 'G R' },
  { id: 'admin', label: 'Admin', icon: Settings, href: '/app/admin', shortcut: 'G A' }
];

export interface AppShellProps {
  children?: React.ReactNode;
}

/**
 * Enterprise App Shell Component
 * 
 * Main application layout with persistent sidebar navigation, top bar,
 * and integrated command palette following the enterprise design system.
 */
export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const { user, logout } = useAuth();
  const brand = useBrand();
  const location = useLocation();
  const navigate = useNavigate();
  const { announcePageChange } = usePageAnnouncement();
  
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);

  // Initialize skip links
  useSkipLinks();

  // Handle navigation
  const handleNavigation = useCallback((href: string) => {
    navigate(href);
    setIsMobileMenuOpen(false);
    
    // Announce page change for screen readers
    const navItem = navigationItems.find(item => item.href === href);
    if (navItem) {
      announcePageChange(navItem.label);
    }
  }, [navigate, announcePageChange]);

  // Handle search
  const handleSearch = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      // TODO: Implement global search
      console.log('Search:', searchQuery);
    }
  }, [searchQuery]);

  // Handle logout
  const handleLogout = useCallback(() => {
    logout();
    navigate('/login');
  }, [logout, navigate]);

  // Check if current path matches navigation item
  const isActiveRoute = useCallback((href: string) => {
    if (href === '/app') {
      return location.pathname === '/app' || location.pathname === '/app/';
    }
    return location.pathname.startsWith(href);
  }, [location.pathname]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Use the global shortcut guard
      if (!guardShortcut(event)) return;
      
      // Normalize key to lowercase for consistent handling
      const key = event.key.toLowerCase();
      
      // Command palette (⌘K / Ctrl+K)
      if ((event.metaKey || event.ctrlKey) && key === 'k') {
        event.preventDefault();
        setIsCommandPaletteOpen(true);
        return;
      }

      // Navigation shortcuts (G + letter)
      if (key === 'g' && !event.metaKey && !event.ctrlKey && !event.altKey) {
        const handleSecondKey = (secondEvent: KeyboardEvent) => {
          // Use the global shortcut guard for second key too
          if (!guardShortcut(secondEvent)) {
            document.removeEventListener('keydown', handleSecondKey);
            return;
          }
          
          secondEvent.preventDefault();
          
          const shortcuts: Record<string, string> = {
            'h': '/app',
            'p': '/app/projects',
            'b': '/app/backlog',
            'd': '/app/docs',
            'f': '/app/flows',
            'r': '/app/reports',
            'a': '/app/admin'
          };
          
          const route = shortcuts[secondEvent.key.toLowerCase()];
          if (route) {
            navigate(route);
          }
          
          document.removeEventListener('keydown', handleSecondKey);
        };
        
        document.addEventListener('keydown', handleSecondKey);
        
        // Remove listener after 2 seconds if no second key is pressed
        setTimeout(() => {
          document.removeEventListener('keydown', handleSecondKey);
        }, 2000);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [navigate]);

  return (
    <div className="h-screen bg-brand-paper flex app-shell" data-testid="app-shell">
      {/* Desktop Sidebar */}
      <div className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:border-r lg:border-brand-gray/20 lg:bg-brand-primary">
        {/* Logo */}
        <div className="flex items-center h-16 px-6 border-b border-brand-gray/20">
          <img 
            src={BRAND_ASSETS.LOGO_LOCKUP_LIGHT}
            alt={`${brand.APP_NAME} logo`}
            className="h-8 w-auto filter brightness-0 invert"
            onError={(e) => {
              // Fallback to text if image fails to load
              const target = e.target as HTMLImageElement;
              target.style.display = 'none';
              const textElement = document.createElement('span');
              textElement.textContent = brand.APP_NAME;
              textElement.className = 'text-white font-bold text-lg';
              target.parentNode?.appendChild(textElement);
            }}
          />
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-4 py-6 space-y-1" role="navigation" aria-label="Main navigation">
          {navigationItems.map((item) => {
            const isActive = isActiveRoute(item.href);
            const Icon = item.icon;
            
            return (
              <button
                key={item.id}
                onClick={() => handleNavigation(item.href)}
                className={cn(
                  'w-full flex items-center px-3 py-2 text-sm font-medium rounded-lg',
                  'transition-all duration-base group',
                  'focus:outline-none focus:ring-2 focus:ring-brand-accent focus:ring-offset-2 focus:ring-offset-brand-primary',
                  isActive
                    ? 'bg-brand-accent/20 text-brand-accent border border-brand-accent/30'
                    : 'text-white/70 hover:text-white hover:bg-white/10'
                )}
                aria-current={isActive ? 'page' : undefined}
                aria-label={`Navigate to ${item.label}${item.shortcut ? ` (${item.shortcut})` : ''}`}
              >
                <Icon className={cn(
                  'mr-3 h-5 w-5',
                  isActive ? 'text-brand-accent' : 'text-white/70 group-hover:text-white'
                )} />
                {item.label}
                {item.badge && (
                  <span 
                    className="ml-auto bg-brand-accent text-brand-primary text-xs font-semibold px-2 py-1 rounded-full"
                    aria-label={`${item.badge} notifications`}
                  >
                    {item.badge}
                  </span>
                )}
                {item.shortcut && (
                  <span className="ml-auto text-xs text-white/40 font-mono" aria-hidden="true">
                    {item.shortcut}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* User Profile */}
        <div className="p-4 border-t border-brand-gray/20">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <div className="h-8 w-8 bg-brand-accent rounded-full flex items-center justify-center">
                <User className="h-4 w-4 text-brand-primary" />
              </div>
            </div>
            <div className="ml-3 flex-1 min-w-0">
              <p className="text-sm font-medium text-white truncate">
                {user?.name || 'User'}
              </p>
              <p className="text-xs text-white/60 truncate">
                {user?.email}
              </p>
            </div>
            <button
              onClick={handleLogout}
              className="ml-2 p-1 text-white/60 hover:text-white transition-colors focus:outline-none focus:ring-2 focus:ring-brand-accent focus:ring-offset-2 focus:ring-offset-brand-primary rounded"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Mobile menu overlay */}
      {isMobileMenuOpen && (
        <div 
          className="lg:hidden fixed inset-0 z-50 bg-black/50" 
          onClick={() => setIsMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Mobile sidebar */}
      <div className={cn(
        'lg:hidden fixed inset-y-0 left-0 z-50 w-64 bg-brand-primary transform transition-transform duration-300 ease-in-out',
        isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
      )}>
        {/* Mobile header */}
        <div className="flex items-center justify-between h-16 px-4 border-b border-brand-gray/20">
          <span className="text-white font-bold text-lg">
            {brand.APP_NAME}
          </span>
          <button
            onClick={() => setIsMobileMenuOpen(false)}
            className="p-2 text-white/60 hover:text-white focus:outline-none focus:ring-2 focus:ring-brand-accent focus:ring-offset-2 focus:ring-offset-brand-primary rounded"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mobile navigation */}
        <nav className="flex-1 px-4 py-6 space-y-1" role="navigation" aria-label="Mobile navigation">
          {navigationItems.map((item) => {
            const isActive = isActiveRoute(item.href);
            const Icon = item.icon;
            
            return (
              <button
                key={item.id}
                onClick={() => handleNavigation(item.href)}
                className={cn(
                  'w-full flex items-center px-3 py-2 text-sm font-medium rounded-lg',
                  'transition-all duration-base',
                  'focus:outline-none focus:ring-2 focus:ring-brand-accent focus:ring-offset-2 focus:ring-offset-brand-primary',
                  isActive
                    ? 'bg-brand-accent/20 text-brand-accent border border-brand-accent/30'
                    : 'text-white/70 hover:text-white hover:bg-white/10'
                )}
                aria-current={isActive ? 'page' : undefined}
                aria-label={`Navigate to ${item.label}`}
              >
                <Icon className={cn(
                  'mr-3 h-5 w-5',
                  isActive ? 'text-brand-accent' : 'text-white/70'
                )} />
                {item.label}
                {item.badge && (
                  <span 
                    className="ml-auto bg-brand-accent text-brand-primary text-xs font-semibold px-2 py-1 rounded-full"
                    aria-label={`${item.badge} notifications`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Main content area */}
      <div className="flex-1 lg:ml-64">
        {/* Top bar */}
        <header className="bg-white border-b border-brand-gray/20 h-16 flex items-center px-4 lg:px-6">
          {/* Left section - Mobile menu button */}
          <div className="flex items-center gap-3 min-w-[60px] lg:min-w-0">
            <button
              onClick={() => setIsMobileMenuOpen(true)}
              className="lg:hidden p-2 text-brand-gray hover:text-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-accent focus:ring-offset-2 rounded"
              aria-label="Open navigation menu"
              aria-expanded={isMobileMenuOpen}
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>

          {/* Center section - Search */}
          <div className="flex-1 px-4 max-w-lg mx-auto">
            <form onSubmit={handleSearch} className="relative" role="search">
              <label htmlFor="global-search" className="sr-only">
                Search across all content
              </label>
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-4 w-4 text-brand-gray" aria-hidden="true" />
              </div>
              <input
                id="global-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.currentTarget.value)}
                placeholder="Search... (⌘K)"
                className="block w-full pl-10 pr-16 py-2 border border-brand-gray/30 rounded-lg text-sm placeholder-brand-gray/60 focus:outline-none focus:ring-2 focus:ring-brand-accent focus:border-brand-accent"
                onFocus={() => setIsCommandPaletteOpen(true)}
                aria-describedby="search-shortcut"
              />
              <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                <kbd 
                  id="search-shortcut"
                  className="inline-flex items-center px-2 py-1 text-xs font-mono text-brand-gray/60 bg-brand-gray/10 rounded"
                  aria-label="Keyboard shortcut: Command K"
                >
                  ⌘K
                </kbd>
              </div>
            </form>
          </div>

          {/* Right section - Actions */}
          <div className="flex items-center gap-3 shrink-0">
            {/* Notifications */}
            <button 
              className="p-2 text-brand-gray hover:text-brand-primary relative focus:outline-none focus:ring-2 focus:ring-brand-accent focus:ring-offset-2 rounded"
              aria-label="View notifications (1 unread)"
            >
              <Bell className="h-5 w-5" />
              <span 
                className="absolute -top-1 -right-1 h-3 w-3 bg-state-danger rounded-full border-2 border-white"
                aria-hidden="true"
              ></span>
            </button>

            {/* Command palette */}
            <button 
              onClick={() => setIsCommandPaletteOpen(true)}
              className="hidden lg:flex items-center px-3 py-1.5 text-sm text-brand-gray hover:text-brand-primary border border-brand-gray/30 rounded-lg hover:border-brand-gray/50 transition-colors focus:outline-none focus:ring-2 focus:ring-brand-accent focus:ring-offset-2"
              aria-label="Open command palette (⌘K)"
            >
              <Command className="h-4 w-4 mr-2" aria-hidden="true" />
              Commands
            </button>

            {/* User menu (desktop) */}
            <div className="flex items-center">
              <button
                className="h-8 w-8 bg-brand-accent rounded-full flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-brand-accent focus:ring-offset-2"
                aria-label={`User menu for ${user?.name || 'User'}`}
              >
                <User className="h-4 w-4 text-brand-primary" />
              </button>
            </div>
          </div>
        </header>

        {/* Page content */}
        <main id="main-content" className="flex-1 overflow-auto bg-brand-paper" role="main" data-testid="main-content">
          {children || <Outlet />}
        </main>
      </div>

      {/* Command Palette */}
      <CommandPalette 
        open={isCommandPaletteOpen}
        onOpenChange={setIsCommandPaletteOpen}
        data-testid="command-palette"
      />
    </div>
  );
};

export default AppShell;