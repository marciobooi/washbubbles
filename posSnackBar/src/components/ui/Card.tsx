import React from 'react';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  padded?: boolean;
  hover?: boolean;
}

export const Card: React.FC<CardProps> = ({
  padded = true,
  hover = true,
  className,
  children,
  ...props
}) => {
  return (
    <div
      {...props}
      className={`glass border border-slate-200/80 rounded-[var(--radius-pos-lg)] shadow-pos-card ${
        hover ? 'hover:shadow-pos-card-hover' : ''
      } ${padded ? 'p-4 sm:p-5' : ''} ${className || ''}`}
    >
      {children}
    </div>
  );
};

export const CardBody: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className,
  children,
  ...props
}) => (
  <div {...props} className={`pt-2 ${className || ''}`}>{children}</div>
);
