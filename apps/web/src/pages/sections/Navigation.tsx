import React, { useState } from 'react';
import { Menu, X, LogIn } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui';
import content from '../../content/content.json';
import { useBrand, BRAND_ASSETS } from '../../hooks/useBrand';

export const Navigation: React.FC = () => {
  const { navigation } = content;
  const brand = useBrand();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  const scrollToSection = (href: string) => {
    if (href.startsWith('#')) {
      const element = document.querySelector(href);
      element?.scrollIntoView({ behavior: 'smooth' });
    } else if (href.startsWith('/')) {
      navigate(href);
    }
    setMobileMenuOpen(false);
  };

  const handleSignIn = () => {
    navigate('/app/login');
  };

  const handleGetDemo = () => {
    navigate('/app/login?intent=demo');
  };

  return (
    <nav className="bg-brand-paper/95 backdrop-blur-sm border-b border-brand-gray/10 sticky top-0 z-50">
      <div className="max-w-8xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <div className="flex-shrink-0">
            <img 
              src={BRAND_ASSETS.LOGO_LOCKUP}
              alt={`${brand.APP_NAME} logo`}
              className="h-8 w-auto min-w-[180px]"
              style={{ minWidth: '180px' }}
            />
          </div>

          {/* Desktop Navigation */}
          <div className="hidden md:block">
            <div className="ml-10 flex items-baseline space-x-8">
              {navigation.links.map((link) => (
                <button
                  key={link.label}
                  onClick={() => scrollToSection(link.href)}
                  className="text-brand-gray hover:text-brand-primary px-3 py-2 text-sm font-medium transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-brand-accent focus:ring-offset-2 rounded-lg"
                >
                  {link.label}
                </button>
              ))}
            </div>
          </div>

          {/* CTA Buttons */}
          <div className="hidden md:flex items-center space-x-4">
            <Button
              onClick={handleSignIn}
              variant="ghost"
              size="sm"
              leftIcon={LogIn}
            >
              Sign In
            </Button>
            <Button
              onClick={handleGetDemo}
              variant="primary"
              size="sm"
            >
              {navigation.cta}
            </Button>
          </div>

          {/* Mobile menu button */}
          <div className="md:hidden">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="text-brand-gray hover:text-brand-primary p-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-accent"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-brand-gray/10 bg-brand-paper">
          <div className="px-2 pt-2 pb-3 space-y-1">
            {navigation.links.map((link) => (
              <button
                key={link.label}
                onClick={() => scrollToSection(link.href)}
                className="text-brand-gray hover:text-brand-primary block px-3 py-2 text-base font-medium w-full text-left rounded-lg transition-colors duration-200"
              >
                {link.label}
              </button>
            ))}
            <div className="mt-4 space-y-2">
              <Button
                onClick={handleSignIn}
                variant="ghost"
                size="sm"
                leftIcon={LogIn}
                className="w-full justify-start"
              >
                Sign In
              </Button>
              <Button
                onClick={handleGetDemo}
                variant="primary"
                size="sm"
                className="w-full"
              >
                {navigation.cta}
              </Button>
            </div>
          </div>
        </div>
      )}
    </nav>
  );
};