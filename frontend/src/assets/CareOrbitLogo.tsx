import React from 'react';

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  collapsed?: boolean;
  productLabel?: string;
}

export const CareOrbitLogo: React.FC<LogoProps> = ({ 
  className = '', 
  size = 'md', 
  showTagline = false,
  collapsed = false,
  productLabel = 'Central'
}) => {
  // Full logo heights when sidebar is expanded
  const heights = {
    sm: 'h-10',
    md: 'h-14',
    lg: 'h-18'
  };

  const getLogoImage = (isDark: boolean) => {
    const lower = productLabel.toLowerCase();
    const mode = isDark ? 'dark' : 'light';
    if (lower.includes('connect')) return `/logos/connect-${mode}.png`;
    if (lower.includes('home health') || lower.includes('homehealth')) return `/logos/home-health-${mode}.png`;
    return `/logos/central-${mode}.png`;
  };

  if (collapsed) {
    // Show only the left icon portion (heart+stethoscope mark) when sidebar is collapsed
    return (
      <div
        className={`flex items-center justify-center select-none ${className}`}
        role="img"
        aria-label={`CareOrbit ${productLabel}`}
        title={`CareOrbit ${productLabel}`}
      >
        <img
          src={getLogoImage(false)}
          alt={`CareOrbit ${productLabel}`}
          className="h-9 w-9 object-cover object-left dark:hidden"
          style={{ minWidth: '36px' }}
        />
        <img
          src={getLogoImage(true)}
          alt={`CareOrbit ${productLabel}`}
          className="h-9 w-9 object-cover object-left hidden dark:block"
          style={{ minWidth: '36px' }}
        />
      </div>
    );
  }

  return (
    <div
      className={`flex items-center min-w-0 select-none ${className}`}
      role="img"
      aria-label={`CareOrbit ${productLabel}`}
      title={`CareOrbit ${productLabel}`}
    >
      <img
        src={getLogoImage(false)}
        alt={`CareOrbit ${productLabel}`}
        className="h-10 w-auto object-contain dark:hidden"
      />
      <img
        src={getLogoImage(true)}
        alt={`CareOrbit ${productLabel}`}
        className="h-10 w-auto object-contain hidden dark:block"
      />
    </div>
  );
};
