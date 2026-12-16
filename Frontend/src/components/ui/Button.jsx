import React from 'react';

const Button = ({
  children,
  variant = 'primary', // primary, secondary, success, danger, warning, info, outline, ghost
  size = 'medium', // small, medium, large
  disabled = false,
  loading = false,
  fullWidth = false,
  icon = null,
  iconPosition = 'left',
  onClick,
  type = 'button',
  className = '',
  ...props
}) => {
  const baseStyles = 'inline-flex items-center justify-center font-semibold transition-all duration-150 rounded-md focus:outline-none focus:ring-2 focus:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed select-none cursor-pointer';

  const variants = {
    primary: 'bg-[#F26522] hover:bg-[#E05615] text-white shadow-xs focus:ring-[#F26522]/40 active:bg-[#CC4A0E]',
    secondary: 'bg-white hover:bg-[#F8F9FA] text-[#202C4B] border border-[#EDEDED] shadow-2xs focus:ring-slate-300 active:bg-slate-100',
    success: 'bg-[#03C95A] hover:bg-[#02B04E] text-white shadow-xs focus:ring-[#03C95A]/40 active:bg-[#029944]',
    danger: 'bg-[#E70D0D] hover:bg-[#CC0B0B] text-white shadow-xs focus:ring-[#E70D0D]/40 active:bg-[#B00909]',
    warning: 'bg-[#FFC107] hover:bg-[#E6AE06] text-[#202C4B] shadow-xs focus:ring-[#FFC107]/40 active:bg-[#CC9A05]',
    info: 'bg-[#1B84FF] hover:bg-[#0E74EC] text-white shadow-xs focus:ring-[#1B84FF]/40 active:bg-[#0A64CE]',
    outline: 'border border-[#EDEDED] hover:border-[#D5D8DD] bg-white text-[#202C4B] hover:bg-[#F8F9FA] shadow-2xs focus:ring-slate-300',
    ghost: 'text-[#6B7280] hover:text-[#202C4B] hover:bg-[#F8F9FA] focus:ring-slate-300',
  };

  const sizes = {
    small: 'px-2.5 py-1.5 text-xs gap-1.5',
    medium: 'px-3.5 py-2 text-xs font-bold gap-2',
    large: 'px-5 py-2.5 text-sm font-bold gap-2.5',
  };

  const widthClass = fullWidth ? 'w-full' : '';
  const selectedVariant = variants[variant] || variants.primary;
  const selectedSize = sizes[size] || sizes.medium;

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={`${baseStyles} ${selectedVariant} ${selectedSize} ${widthClass} ${className}`}
      {...props}
    >
      {loading && (
        <svg className="animate-spin h-3.5 w-3.5 text-current" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
        </svg>
      )}
      {icon && iconPosition === 'left' && !loading && <span className="inline-flex shrink-0">{icon}</span>}
      {children}
      {icon && iconPosition === 'right' && !loading && <span className="inline-flex shrink-0">{icon}</span>}
    </button>
  );
};

export default Button;
