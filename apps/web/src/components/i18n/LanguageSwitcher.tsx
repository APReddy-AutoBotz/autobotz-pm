import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SUPPORTED_LANGUAGES, changeLanguage, isRTL } from '../../i18n';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { Globe } from 'lucide-react';

interface LanguageSwitcherProps {
  variant?: 'dropdown' | 'modal' | 'inline';
  showFlags?: boolean;
  showNativeNames?: boolean;
}

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({
  variant = 'dropdown',
  showFlags = true,
  showNativeNames = true
}) => {
  const { t, i18n } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [isChanging, setIsChanging] = useState(false);

  const currentLanguage = SUPPORTED_LANGUAGES.find(lang => lang.code === i18n.language) || SUPPORTED_LANGUAGES[0];

  const handleLanguageChange = async (languageCode: string) => {
    if (languageCode === i18n.language) return;

    setIsChanging(true);
    try {
      await changeLanguage(languageCode);
      
      // Announce language change to screen readers
      const newLanguage = SUPPORTED_LANGUAGES.find(lang => lang.code === languageCode);
      if (newLanguage) {
        const announcement = t('settings.languageChanged', { language: newLanguage.name });
        
        // Create temporary live region for announcement
        const liveRegion = document.createElement('div');
        liveRegion.setAttribute('aria-live', 'polite');
        liveRegion.className = 'sr-only';
        liveRegion.textContent = announcement;
        document.body.appendChild(liveRegion);
        
        setTimeout(() => {
          document.body.removeChild(liveRegion);
        }, 1000);
      }
      
      setIsOpen(false);
    } catch (error) {
      console.error('Failed to change language:', error);
    } finally {
      setIsChanging(false);
    }
  };

  const LanguageOption: React.FC<{ language: typeof SUPPORTED_LANGUAGES[0] }> = ({ language }) => (
    <button
      className={`
        w-full text-left px-3 py-2 rounded-md hover:bg-gray-100 focus:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500
        ${language.code === i18n.language ? 'bg-blue-50 text-blue-700' : 'text-gray-700'}
        ${isRTL(language.code) ? 'text-right' : 'text-left'}
      `}
      onClick={() => handleLanguageChange(language.code)}
      disabled={isChanging}
      aria-current={language.code === i18n.language ? 'true' : 'false'}
      lang={language.code}
      dir={isRTL(language.code) ? 'rtl' : 'ltr'}
    >
      <div className="flex items-center space-x-3">
        {showFlags && (
          <span className="text-lg" role="img" aria-label={`${language.name} flag`}>
            {language.flag}
          </span>
        )}
        <div className="flex-1">
          <div className="font-medium">{language.name}</div>
          {showNativeNames && language.nativeName !== language.name && (
            <div className="text-sm text-gray-500">{language.nativeName}</div>
          )}
        </div>
        {language.code === i18n.language && (
          <div className="text-blue-600" aria-label={t('settings.currentLanguage')}>
            ✓
          </div>
        )}
      </div>
    </button>
  );

  if (variant === 'inline') {
    return (
      <div className="language-switcher-inline">
        <h3 className="text-lg font-medium mb-4">{t('settings.changeLanguage')}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {SUPPORTED_LANGUAGES.map((language) => (
            <LanguageOption key={language.code} language={language} />
          ))}
        </div>
      </div>
    );
  }

  if (variant === 'modal') {
    return (
      <>
        <Button
          variant="outline"
          onClick={() => setIsOpen(true)}
          disabled={isChanging}
          aria-label={t('settings.changeLanguage')}
          className="flex items-center space-x-2"
        >
          <Globe className="h-4 w-4" />
          {showFlags && <span>{currentLanguage.flag}</span>}
          <span>{currentLanguage.name}</span>
        </Button>

        <Modal
          isOpen={isOpen}
          onClose={() => setIsOpen(false)}
          title={t('settings.changeLanguage')}
          size="sm"
        >
          <div className="space-y-2">
            {SUPPORTED_LANGUAGES.map((language) => (
              <LanguageOption key={language.code} language={language} />
            ))}
          </div>
        </Modal>
      </>
    );
  }

  // Default dropdown variant
  return (
    <div className="relative language-switcher-dropdown">
      <Button
        variant="outline"
        onClick={() => setIsOpen(!isOpen)}
        disabled={isChanging}
        aria-label={t('settings.changeLanguage')}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        className="flex items-center space-x-2"
      >
        <Globe className="h-4 w-4" />
        {showFlags && <span>{currentLanguage.flag}</span>}
        <span>{currentLanguage.name}</span>
        <svg
          className={`h-4 w-4 transition-transform ${isOpen ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </Button>

      {isOpen && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 z-10"
            onClick={() => setIsOpen(false)}
            aria-hidden="true"
          />
          
          {/* Dropdown */}
          <div
            className="absolute right-0 mt-2 w-64 bg-white rounded-md shadow-lg border border-gray-200 z-20"
            role="listbox"
            aria-label={t('settings.changeLanguage')}
          >
            <div className="py-2">
              {SUPPORTED_LANGUAGES.map((language) => (
                <div key={language.code} role="option" aria-selected={language.code === i18n.language}>
                  <LanguageOption language={language} />
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default LanguageSwitcher;