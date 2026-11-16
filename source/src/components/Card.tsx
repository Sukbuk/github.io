import React from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  hover?: boolean;
}

export const Card: React.FC<CardProps> = ({
  children,
  className = '',
  hover = true,
}) => {
  return (
    <div
      className={`
        bg-slate-900 border border-slate-800 rounded-lg p-6 shadow-md
        ${hover ? 'hover:border-slate-700 hover:shadow-lg hover:-translate-y-1' : ''}
        transition-all duration-200
        ${className}
      `}
    >
      {children}
    </div>
  );
};
