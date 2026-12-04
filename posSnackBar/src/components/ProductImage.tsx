import React, { useState } from 'react';

interface ProductImageProps {
  src?: string;
  alt: string;
  fallbackIcon?: string;
  className?: string;
}

export const ProductImage: React.FC<ProductImageProps> = ({
  src,
  alt,
  fallbackIcon = 'bakery_dining',
  className = 'w-full h-full object-cover',
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-slate-50 text-slate-500 ring-1 ring-inset ring-slate-200/70">
        <span className="material-symbols-outlined text-3xl">{fallbackIcon}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
