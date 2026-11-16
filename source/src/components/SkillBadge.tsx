import React from 'react';

interface SkillBadgeProps {
  skill: string;
  level?: 'expert' | 'proficient' | 'familiar';
  className?: string;
}

export const SkillBadge: React.FC<SkillBadgeProps> = ({
  skill,
  level = 'proficient',
  className = '',
}) => {
  const levelColors = {
    expert: 'bg-blue-900 text-blue-100 border border-blue-700',
    proficient: 'bg-teal-900 text-teal-100 border border-teal-700',
    familiar: 'bg-slate-800 text-slate-300 border border-slate-700',
  };

  return (
    <span
      className={`
        inline-block px-3 py-1 rounded-full text-sm font-medium
        ${levelColors[level]}
        ${className}
      `}
    >
      {skill}
    </span>
  );
};
