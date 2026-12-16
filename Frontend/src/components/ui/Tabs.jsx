import React, { useState } from 'react';

const Tabs = ({
  tabs = [],
  activeTab,
  onChange,
  variant = 'underline', // underline, pills, buttons
  className = '',
}) => {
  const [internalActiveTab, setInternalActiveTab] = useState(activeTab || tabs[0]?.key);

  const handleTabClick = (tabKey) => {
    setInternalActiveTab(tabKey);
    if (onChange) onChange(tabKey);
  };

  const currentActiveTab = activeTab !== undefined ? activeTab : internalActiveTab;

  const variants = {
    underline: {
      container: 'border-b border-[#EDEDED]',
      tab: (isActive) => `
        px-4 py-2 text-sm font-medium transition-all duration-200
        ${isActive 
          ? 'text-[#F26522] border-b-2 border-[#F26522] -mb-px font-semibold' 
          : 'text-[#6B7280] hover:text-[#202C4B] hover:border-gray-300'}
      `,
    },
    pills: {
      container: 'flex gap-2',
      tab: (isActive) => `
        px-4 py-2 text-sm font-medium rounded-md transition-all duration-200
        ${isActive 
          ? 'bg-[#F26522] text-white font-semibold shadow-xs' 
          : 'text-[#6B7280] hover:bg-[#FEF1EB] hover:text-[#F26522]'}
      `,
    },
    buttons: {
      container: 'flex gap-1.5 bg-[#F8F9FA] border border-[#EDEDED] p-1 rounded-md',
      tab: (isActive) => `
        px-4 py-1.5 text-sm font-medium rounded transition-all duration-200
        ${isActive 
          ? 'bg-[#F26522] text-white shadow-xs font-semibold' 
          : 'text-[#6B7280] hover:text-[#202C4B]'}
      `,
    },
  };

  const currentVariant = variants[variant];

  return (
    <div className={className}>
      <div className={currentVariant.container}>
        <div className="flex gap-1">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => handleTabClick(tab.key)}
              className={currentVariant.tab(currentActiveTab === tab.key)}
              disabled={tab.disabled}
            >
              {tab.icon && <span className="mr-2 inline-block">{tab.icon}</span>}
              {tab.label}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-4">
        {tabs.find(tab => tab.key === currentActiveTab)?.content}
      </div>
    </div>
  );
};

export default Tabs;