import React from 'react';
import { Card } from './Card';
import { ProductImage } from '../ProductImage';

const MEDIA_HEIGHT = {
  sm: 'h-24',
  md: 'h-28',
  lg: 'h-32',
} as const;

const PADDING = {
  sm: 'px-2.5 pt-2 pb-2.5',
  md: 'px-3 pt-2 pb-3',
  lg: 'px-4 pt-3 pb-4',
} as const;

type BadgeTone = 'dark' | 'brand' | 'amber';
type BadgeSize = 'sm' | 'md';

const BADGE_TONE: Record<BadgeTone, string> = {
  dark: 'bg-slate-900/75 text-white backdrop-blur-sm',
  brand: 'bg-brand-700 text-white shadow',
  amber: 'bg-slate-900/85 text-brand-400',
};

const BADGE_SIZE: Record<BadgeSize, string> = {
  sm: 'px-1.5 py-0.5 text-[10px]',
  md: 'min-w-[28px] h-7 px-1.5 text-xs flex items-center justify-center',
};

interface MediaBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  size?: BadgeSize;
}

/** Absolute-positioned badge for the media area of a ProductCard. */
export const MediaBadge: React.FC<MediaBadgeProps> = ({
  tone = 'dark',
  size = 'sm',
  className,
  children,
  ...props
}) => (
  <span
    {...props}
    className={`absolute rounded-[var(--radius-pos)] font-mono font-bold ${BADGE_SIZE[size]} ${BADGE_TONE[tone]} ${className || ''}`}
  >
    {children}
  </span>
);

export interface ProductCardProps {
  image?: string;
  alt: string;
  fallbackIcon?: string;
  /** Media area height. Defaults to `md`. */
  mediaHeight?: keyof typeof MEDIA_HEIGHT;
  /** Badges rendered on top of the image (use <MediaBadge />). */
  mediaOverlay?: React.ReactNode;
  zoomOnHover?: boolean;
  selected?: boolean;
  /** Small label above the title. */
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  titleSize?: 'xs' | 'sm';
  subtitleClassName?: string;
  /** Content padding. Defaults to `sm`. */
  padding?: keyof typeof PADDING;
  /** Shorthand footer: price on the left, `action` on the right. */
  price?: React.ReactNode;
  priceSuffix?: string;
  action?: React.ReactNode;
  /** Replaces the standard price footer entirely. */
  footer?: React.ReactNode;
  onClick?: () => void;
  className?: string;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  image,
  alt,
  fallbackIcon,
  mediaHeight = 'md',
  mediaOverlay,
  zoomOnHover = true,
  selected = false,
  eyebrow,
  title,
  subtitle,
  titleSize = 'xs',
  subtitleClassName,
  padding = 'sm',
  price,
  priceSuffix,
  action,
  footer,
  onClick,
  className,
}) => {
  const hasPriceFooter = footer === undefined && price !== undefined;

  return (
    <Card
      padded={false}
      hover
      className={`text-left flex flex-col overflow-hidden touch-target-lg touch-press focus-pos-ring group cursor-pointer ${
        selected
          ? 'border-brand-500 ring-2 ring-brand-500/20 shadow-pos-active'
          : 'border-slate-200/80 hover:border-brand-300'
      } ${className || ''}`}
      onClick={onClick}
      role="button"
      tabIndex={0}
    >
      <div className={`relative ${MEDIA_HEIGHT[mediaHeight]} overflow-hidden bg-slate-100`}>
        <ProductImage
          src={image}
          alt={alt}
          fallbackIcon={fallbackIcon}
          className={`w-full h-full object-cover ${
            zoomOnHover ? 'group-hover:scale-105 transition-transform duration-300' : ''
          }`}
        />
        {mediaOverlay}
      </div>

      <div className={`${PADDING[padding]} flex flex-col flex-1`}>
        {eyebrow}
        <p
          className={`${
            titleSize === 'sm' ? 'text-sm' : 'text-xs'
          } font-bold text-slate-900 line-clamp-1`}
        >
          {title}
        </p>
        {subtitle !== undefined && subtitle !== null && (
          <p
            className={`${
              subtitleClassName || 'text-[11px] text-slate-500 line-clamp-1'
            } ${hasPriceFooter ? 'mb-2' : ''}`}
          >
            {subtitle}
          </p>
        )}

        {footer ??
          (hasPriceFooter && (
            <div className="mt-auto flex items-center justify-between pt-1 border-t border-slate-100">
              <span className="text-sm font-extrabold font-mono tabular-nums text-brand-700">
                {price}
                {priceSuffix && (
                  <span className="text-[10px] font-normal text-slate-400">/{priceSuffix}</span>
                )}
              </span>
              {action}
            </div>
          ))}
      </div>
    </Card>
  );
};
