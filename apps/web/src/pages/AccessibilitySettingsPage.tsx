import React from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilitySettings } from '../components/accessibility/AccessibilitySettings';
import { LanguageSwitcher } from '../components/i18n/LanguageSwitcher';

export const AccessibilitySettingsPage: React.FC = () => {
  const { t } = useTranslation();

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          {t('settings.accessibility')}
        </h1>
        <p className="text-gray-600">
          {t('settings.accessibilityDescription')}
        </p>
      </div>

      <div className="space-y-8">
        {/* Language Settings */}
        <section>
          <h2 className="text-xl font-semibold mb-4">
            {t('settings.language')}
          </h2>
          <LanguageSwitcher variant="inline" />
        </section>

        {/* Accessibility Settings */}
        <section>
          <AccessibilitySettings />
        </section>
      </div>
    </div>
  );
};

export default AccessibilitySettingsPage;