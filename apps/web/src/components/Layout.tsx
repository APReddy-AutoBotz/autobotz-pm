import React, { useState, useCallback, memo, useMemo } from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useBrand, BRAND_ASSETS } from '../hooks/useBrand';
import { useCommandPalette } from '../hooks/useCommandPalette';
import PWAInstallPrompt from './PWAInstallPrompt';
import PWAUpdatePrompt from './PWAUpdatePrompt';
import OfflineIndicator from './OfflineIndicator';
import { CommandPalette } from './ui/CommandPalette';
import { 
  Menu, 
  X, 
  Zap, 
  FolderOpen, 
  FileText, 
  BarChart3, 
  Settings, 
  Download,
  User,
  LogOut,
  Sparkles,
  Plus,
  Command
} from 'lucide-react';

const LayoutComponent: React.FC = () => {
  const { user, logout } = useAuth();
  const brand = useBrand();
  const navigate = useNavigate();
  const location = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { isOpen: isCommandPaletteOpen, togglePalette, closePalette } = useCommandPalette();

  // Memoized handlers to prevent re-renders
  const handleLogout = useCallback(() => {
    logout();
    navigate('/app/login');
    setIsMobileMenuOpen(false);
  }, [logout, navigate]);

  const toggleMobileMenu = useCallback(() => {
    setIsMobileMenuOpen(prev => !prev);
  }, []);

  const closeMobileMenu = useCallback(() => {
    setIsMobileMenuOpen(false);
  }, []);

  // Memoized navigation items to prevent re-creation
  const navigationItems = useMemo(() => [
    { to: '/app/projects', label: 'Projects', icon: FolderOpen, gradient: 'bg-gradient-ocean' },
    { to: '/app/documents/studio', label: 'Documents', icon: FileText, gradient: 'bg-gradient-emerald' },
    { to: '/app/templates', label: 'Templates', icon: Sparkles, gradient: 'bg-gradient-royal' },
    { to: '/app/reports', label: 'Reports', icon: BarChart3, gradient: 'bg-gradient-sunset' },
    { to: '/app/admin', label: 'Admin', icon: Settings, gradient: 'bg-gradient-cosmic' },
    { to: '/app/import-export', label: 'Import/Export', icon: Download, gradient: 'bg-gradient-aurora' },
  ], []);

  // Memoized route checker to prevent re-computation
  const isActiveRoute = useCallback((path: string) => {
    return location.pathname.startsWith(path);
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-gradient-aurora relative">
      {/* Premium Navigation Header */}
      <header className="glass-nav sticky top-0 z-50 border-b premium-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            {/* Logo and Mobile Menu Button */}
            <div className="flex items-center">
              <Link to="/" className="flex items-center group">
                <img 
                  src={BRAND_ASSETS.LOGO_LOCKUP}
                  alt={`${brand.APP_NAME} logo`}
                  className="h-8 w-auto min-w-[180px] group-hover:scale-105 transition-transform"
                  style={{ minWidth: '180px' }}
                />
              </Link>
              
              {/* Mobile Menu Button */}
              {user && (
                <button
                  onClick={toggleMobileMenu}
                  className="md:hidden ml-4 p-2 rounded-xl glass-morphism hover-lift focus:outline-none"
                  aria-label="Toggle mobile menu"
                >
                  {isMobileMenuOpen ? (
                    <X className="h-6 w-6 text-gray-700" />
                  ) : (
                    <Menu className="h-6 w-6 text-gray-700" />
                  )}
                </button>
              )}
            </div>

            {/* Desktop Navigation */}
            {user && (
              <nav className="hidden md:flex space-x-2">
                {navigationItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = isActiveRoute(item.to);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      className={`group relative px-4 py-2 rounded-xl font-medium transition-all duration-300 ${
                        isActive
                          ? 'glass-morphism text-gray-800 shadow-lg'
                          : 'text-gray-600 hover:text-gray-800 hover:glass-morphism'
                      }`}
                    >
                      <div className="flex items-center">
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center mr-2 ${
                          isActive ? item.gradient : 'bg-gray-100 group-hover:' + item.gradient
                        } transition-all duration-300`}>
                          <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-gray-600 group-hover:text-white'}`} />
                        </div>
                        <span className="hidden lg:inline">{item.label}</span>
                      </div>
                      {isActive && (
                        <div className="absolute -bottom-1 left-1/2 transform -translate-x-1/2 w-1 h-1 bg-gradient-hero rounded-full"></div>
                      )}
                    </Link>
                  );
                })}
              </nav>
            )}

            {/* User Menu */}
            {user && (
              <div className="flex items-center space-x-3">
                <OfflineIndicator />
                
                {/* Command Palette Button */}
                <button
                  onClick={togglePalette}
                  className="hidden sm:flex items-center space-x-2 px-3 py-2 rounded-xl glass-morphism hover:bg-white/20 hover:scale-105 transition-all duration-200"
                  title="Open command palette (⌘K)"
                >
                  <Command className="w-4 h-4 text-gray-600" />
                  <span className="text-sm text-gray-600">⌘K</span>
                </button>
                
                {/* User Profile */}
                <div className="hidden sm:flex items-center glass-morphism rounded-xl px-3 py-2">
                  <div className="w-8 h-8 bg-gradient-ocean rounded-lg flex items-center justify-center mr-2">
                    <User className="w-4 h-4 text-white" />
                  </div>
                  <span className="text-sm font-medium text-gray-700 truncate max-w-32">
                    {user.name}
                  </span>
                </div>
                
                {/* Logout Button */}
                <button
                  onClick={handleLogout}
                  className="p-2 rounded-xl bg-white/10 backdrop-blur-sm border border-white/20 hover:bg-white/20 hover:scale-105 transition-all duration-200"
                  title="Logout"
                >
                  <LogOut className="w-5 h-5 text-gray-600" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Premium Mobile Navigation Menu */}
        {user && isMobileMenuOpen && (
          <div className="md:hidden glass-morphism border-t premium-border">
            <div className="px-4 pt-4 pb-6 space-y-2">
              {navigationItems.map((item) => {
                const Icon = item.icon;
                const isActive = isActiveRoute(item.to);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={closeMobileMenu}
                    className={`group flex items-center px-4 py-3 rounded-xl font-medium transition-all ${
                      isActive
                        ? 'glass-morphism text-gray-800 shadow-lg'
                        : 'text-gray-600 hover:text-gray-800 hover:glass-morphism'
                    }`}
                  >
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center mr-3 ${
                      isActive ? item.gradient : 'bg-gray-100 group-hover:' + item.gradient
                    } transition-all duration-300`}>
                      <Icon className={`w-5 h-5 ${isActive ? 'text-white' : 'text-gray-600 group-hover:text-white'}`} />
                    </div>
                    <span className="text-base">{item.label}</span>
                  </Link>
                );
              })}
              
              {/* Mobile User Info */}
              <div className="border-t premium-border pt-4 mt-4">
                <div className="flex items-center px-4 py-3 glass-morphism rounded-xl">
                  <div className="w-10 h-10 bg-gradient-ocean rounded-xl flex items-center justify-center mr-3">
                    <User className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <div className="text-sm font-medium text-gray-800">{user.name}</div>
                    <div className="text-xs text-gray-500">Signed in</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="relative z-10">
        <Outlet />
      </main>

      {/* Premium Mobile Bottom Navigation */}
      {user && (
        <div className="md:hidden fixed bottom-0 left-0 right-0 glass-nav border-t premium-border px-4 py-3 safe-area-pb">
          <div className="flex justify-around items-center">
            <Link
              to="/app/projects"
              className={`flex flex-col items-center py-2 px-3 rounded-xl transition-all ${
                isActiveRoute('/app/projects')
                  ? 'glass-morphism text-blue-600'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
            >
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center mb-1 ${
                isActiveRoute('/app/projects') ? 'bg-gradient-ocean' : 'bg-gray-100'
              }`}>
                <FolderOpen className={`w-4 h-4 ${isActiveRoute('/app/projects') ? 'text-white' : 'text-gray-600'}`} />
              </div>
              <span className="text-xs font-medium">Projects</span>
            </Link>
            
            <Link
              to="/app/documents/studio"
              className={`flex flex-col items-center py-2 px-3 rounded-xl transition-all ${
                isActiveRoute('/app/documents')
                  ? 'glass-morphism text-emerald-600'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
            >
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center mb-1 ${
                isActiveRoute('/app/documents') ? 'bg-gradient-emerald' : 'bg-gray-100'
              }`}>
                <FileText className={`w-4 h-4 ${isActiveRoute('/app/documents') ? 'text-white' : 'text-gray-600'}`} />
              </div>
              <span className="text-xs font-medium">Docs</span>
            </Link>
            
            <button
              onClick={() => navigate('/app/projects')}
              className="flex flex-col items-center py-2 px-3 rounded-xl glass-morphism hover-lift"
            >
              <div className="w-10 h-10 bg-gradient-sunset rounded-xl flex items-center justify-center mb-1 animate-pulse-glow">
                <Plus className="w-5 h-5 text-white" />
              </div>
              <span className="text-xs font-bold text-gray-800">New</span>
            </button>
            
            <Link
              to="/app/reports"
              className={`flex flex-col items-center py-2 px-3 rounded-xl transition-all ${
                isActiveRoute('/app/reports')
                  ? 'glass-morphism text-purple-600'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
            >
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center mb-1 ${
                isActiveRoute('/app/reports') ? 'bg-gradient-sunset' : 'bg-gray-100'
              }`}>
                <BarChart3 className={`w-4 h-4 ${isActiveRoute('/app/reports') ? 'text-white' : 'text-gray-600'}`} />
              </div>
              <span className="text-xs font-medium">Reports</span>
            </Link>
          </div>
        </div>
      )}

      {/* Mobile Menu Overlay */}
      {isMobileMenuOpen && (
        <div
          className="md:hidden fixed inset-0 bg-black bg-opacity-25 z-40"
          onClick={closeMobileMenu}
        />
      )}

      {/* Command Palette */}
      {user && (
        <CommandPalette
          open={isCommandPaletteOpen}
          onOpenChange={closePalette}
          placeholder="Type a command or search..."
        />
      )}

      {/* PWA Components */}
      <PWAInstallPrompt />
      <PWAUpdatePrompt />
    </div>
  );
};

// Memoize the entire Layout component to prevent unnecessary re-renders
export const Layout = memo(LayoutComponent);