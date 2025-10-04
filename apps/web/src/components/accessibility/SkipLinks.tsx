import React from 'react';
import { useTranslation } from 'react-i18next';

interface SkipLink {
  href: string;
  label: string;
}

interface SkipLinksProps {
  links?: SkipLink[];
}

const DEFAULT_SKIP_LINKS: SkipLink[] = [
  { href: '#main-content', label: 'skipToContent' },
  { href: '#main-navigation', label: 'skipToNavigation' }
];

export const SkipLinks: React.FC<SkipLinksProps> = ({ 
  links = DEFAULT_SKIP_LINKS 
}) => {
  const { t } = useTranslation();

  return (
    <div className="skip-links">
      {links.map((link, index) => (
        <a
          key={index}
          href={link.href}
          className="skip-link"
          onClick={(e) => {
            e.preventDefault();
            const target = document.querySelector(link.href);
            if (target) {
              (target as HTMLElement).focus();
              target.scrollIntoView({ behavior: 'smooth' });
            }
          }}
        >
          {t(`accessibility.${link.label}`)}
        </a>
      ))}
    </div>
  );
};

export default SkipLinks;