import React from 'react';
import { useTranslation } from 'react-i18next';
import { useAccessibility } from '../../hooks/useAccessibility';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Checkbox } from '../ui/Checkbox';
import { Select } from '../ui/Select';

export const AccessibilitySettings: React.FC = () => {
  const { t } = useTranslation();
  const { preferences, updatePreferences, isScreenReaderActive, isKeyboardUser } = useAccessibility();

  const fontSizeOptions = [
    { value: 'small', label: t('settings.fontSize') + ' - ' + t('common.small') },
    { value: 'medium', label: t('settings.fontSize') + ' - ' + t('common.medium') },
    { value: 'large', label: t('settings.fontSize') + ' - ' + t('common.large') },
    { value: 'extra-large', label: t('settings.fontSize') + ' - ' + t('common.extraLarge') }
  ];

  return (
    <div className="accessibility-settings space-y-6">
      <div>
        <h2 className="text-2xl font-semibold mb-4">
          {t('settings.accessibility')}
        </h2>
        <p className="text-gray-600 mb-6">
          {t('settings.accessibilityDescription')}
        </p>
      </div>

      <Card className="p-6">
        <h3 className="text-lg font-medium mb-4">
          {t('settings.visualPreferences')}
        </h3>
        
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <label htmlFor="high-contrast" className="font-medium">
                {t('settings.highContrast')}
              </label>
              <p className="text-sm text-gray-600">
                {t('settings.highContrastDescription')}
              </p>
            </div>
            <Checkbox
              id="high-contrast"
              checked={preferences.highContrast}
              onChange={(checked) => updatePreferences({ highContrast: checked })}
              aria-describedby="high-contrast-desc"
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <label htmlFor="reduced-motion" className="font-medium">
                {t('settings.reducedMotion')}
              </label>
              <p className="text-sm text-gray-600">
                {t('settings.reducedMotionDescription')}
              </p>
            </div>
            <Checkbox
              id="reduced-motion"
              checked={preferences.reducedMotion}
              onChange={(checked) => updatePreferences({ reducedMotion: checked })}
              aria-describedby="reduced-motion-desc"
            />
          </div>

          <div>
            <label htmlFor="font-size" className="font-medium block mb-2">
              {t('settings.fontSize')}
            </label>
            <Select
              id="font-size"
              value={preferences.fontSize}
              onChange={(value) => updatePreferences({ fontSize: value as any })}
              options={fontSizeOptions}
              aria-describedby="font-size-desc"
            />
            <p id="font-size-desc" className="text-sm text-gray-600 mt-1">
              {t('settings.fontSizeDescription')}
            </p>
          </div>
        </div>
      </Card>

      <Card className="p-6">
        <h3 className="text-lg font-medium mb-4">
          {t('settings.navigationPreferences')}
        </h3>
        
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <label htmlFor="keyboard-navigation" className="font-medium">
                {t('settings.keyboardNavigation')}
              </label>
              <p className="text-sm text-gray-600">
                {t('settings.keyboardNavigationDescription')}
              </p>
            </div>
            <Checkbox
              id="keyboard-navigation"
              checked={preferences.keyboardNavigation}
              onChange={(checked) => updatePreferences({ keyboardNavigation: checked })}
              aria-describedby="keyboard-navigation-desc"
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <label htmlFor="screen-reader" className="font-medium">
                {t('settings.screenReader')}
              </label>
              <p className="text-sm text-gray-600">
                {t('settings.screenReaderDescription')}
              </p>
            </div>
            <Checkbox
              id="screen-reader"
              checked={preferences.screenReaderOptimizations}
              onChange={(checked) => updatePreferences({ screenReaderOptimizations: checked })}
              aria-describedby="screen-reader-desc"
            />
          </div>
        </div>
      </Card>

      <Card className="p-6 bg-blue-50 border-blue-200">
        <h3 className="text-lg font-medium mb-4 text-blue-900">
          {t('settings.detectedPreferences')}
        </h3>
        
        <div className="space-y-2 text-sm">
          <div className="flex items-center justify-between">
            <span>{t('settings.screenReaderDetected')}:</span>
            <span className={isScreenReaderActive ? 'text-green-600' : 'text-gray-500'}>
              {isScreenReaderActive ? t('common.yes') : t('common.no')}
            </span>
          </div>
          
          <div className="flex items-center justify-between">
            <span>{t('settings.keyboardUserDetected')}:</span>
            <span className={isKeyboardUser ? 'text-green-600' : 'text-gray-500'}>
              {isKeyboardUser ? t('common.yes') : t('common.no')}
            </span>
          </div>
        </div>
      </Card>

      <div className="flex justify-end space-x-3">
        <Button
          variant="outline"
          onClick={() => updatePreferences({
            highContrast: false,
            reducedMotion: false,
            fontSize: 'medium',
            screenReaderOptimizations: false,
            keyboardNavigation: true
          })}
        >
          {t('common.reset')}
        </Button>
        
        <Button>
          {t('common.save')}
        </Button>
      </div>
    </div>
  );
};

export default AccessibilitySettings;