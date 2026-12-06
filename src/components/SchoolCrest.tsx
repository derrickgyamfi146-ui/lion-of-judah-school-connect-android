import React, { useState } from 'react';

interface SchoolCrestProps {
  crestUrl?: string | null;
  schoolName?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES = {
  sm: 'w-9 h-9',
  md: 'w-14 h-14',
  lg: 'w-20 h-20',
  xl: 'w-28 h-28',
};

export const SchoolCrest: React.FC<SchoolCrestProps> = ({
  crestUrl,
  schoolName = 'Lion of Judah International School',
  size = 'lg',
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (crestUrl && !imgFailed) {
    return (
      <div
        className={`${SIZE_CLASSES[size]} rounded-2xl overflow-hidden bg-white border border-[#C89B3C]/40 flex items-center justify-center shrink-0 ${className}`}
      >
        <img
          src={crestUrl}
          alt={`${schoolName} Crest`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-contain p-1"
        />
      </div>
    );
  }

  return (
    <div
      className={`${SIZE_CLASSES[size]} shrink-0 flex items-center justify-center ${className}`}
      aria-label={`${schoolName} Crest`}
    >
      <svg viewBox="0 0 120 120" fill="none" className="w-full h-full drop-shadow-sm">
        <circle cx="60" cy="60" r="56" fill="#0B1F3A" stroke="#C89B3C" strokeWidth="3" />
        <circle cx="60" cy="60" r="49" stroke="#C89B3C" strokeOpacity="0.45" strokeWidth="1" />
        <path
          d="M60 18L92 31V60C92 81 78 96 60 103C42 96 28 81 28 60V31L60 18Z"
          fill="#122C50"
          stroke="#C89B3C"
          strokeWidth="2.5"
        />
        <path
          d="M60 30L65.5 41.5L78 40L71 50.5L79 59.5L66.5 62L60 73L53.5 62L41 59.5L49 50.5L42 40L54.5 41.5L60 30Z"
          fill="#C89B3C"
        />
        <path
          d="M42 78C48 74 54 74 60 78C66 74 72 74 78 78V88C72 84.5 66 84.5 60 88.5C54 84.5 48 84.5 42 88V78Z"
          fill="#FAF8F3"
        />
      </svg>
    </div>
  );
};
