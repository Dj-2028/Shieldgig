import React from 'react';

/**
 * Shadcn-style Alert component with variants: default, info, warning, success, destructive
 */
export function Alert({ variant = 'default', className = '', children, ...props }) {
  return (
    <div
      role="alert"
      className={`alert alert--${variant} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function AlertTitle({ className = '', children, ...props }) {
  return (
    <h5 className={`alert__title ${className}`} {...props}>
      {children}
    </h5>
  );
}

export function AlertDescription({ className = '', children, ...props }) {
  return (
    <div className={`alert__description ${className}`} {...props}>
      {children}
    </div>
  );
}
