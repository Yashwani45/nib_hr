import React from 'react';

const Badge = ({
  children,
  variant = 'default', // default, primary, success, warning, danger, info, indigo, purple, neutral
  size = 'medium', // small, medium, large
  rounded = false,
  className = '',
}) => {
  const variants = {
    default: 'bg-[#F8F9FA] text-[#202C4B] border border-[#EDEDED]',
    neutral: 'bg-[#F8F9FA] text-[#6B7280] border border-[#EDEDED]',
    primary: 'bg-[#FEF1EB] text-[#F26522] border border-[#FAD9C8]',
    success: 'bg-[#E8FAF0] text-[#03C95A] border border-[#C6F2DA]',
    warning: 'bg-[#FFF9E9] text-[#B78103] border border-[#FDE8B0]',
    danger: 'bg-[#FAE7E7] text-[#E70D0D] border border-[#F5C2C2]',
    info: 'bg-[#EBF4FF] text-[#1B84FF] border border-[#C5DFFF]',
    indigo: 'bg-[#FEF1EB] text-[#F26522] border border-[#FAD9C8]',
    purple: 'bg-[#F7EEF9] text-[#AB47BC] border border-[#E8C9EE]',
  };

  const sizes = {
    small: 'px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase',
    medium: 'px-2.5 py-0.5 text-xs font-semibold',
    large: 'px-3 py-1 text-xs font-bold tracking-wide',
  };

  const roundedClass = rounded ? 'rounded-full' : 'rounded-lg';
  const selectedVariant = variants[variant] || variants.default;
  const selectedSize = sizes[size] || sizes.medium;

  return (
    <span className={`inline-flex items-center gap-1 leading-none shadow-2xs ${selectedVariant} ${selectedSize} ${roundedClass} ${className}`}>
      {children}
    </span>
  );
};

export default Badge;
