'use client';

import { AlertCircle, RotateCw } from 'lucide-react';

interface ErrorMessageProps {
  message: string;
  onRetry?: () => void;
  className?: string;
}

export default function ErrorMessage({ message, onRetry, className = '' }: ErrorMessageProps) {
  return (
    <div
      role="alert"
      className={`flex flex-wrap items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 ${className}`}
    >
      <AlertCircle size={20} className="shrink-0" />
      <span className="flex-1 min-w-0">{message}</span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="flex items-center gap-1 px-3 py-1 text-sm font-medium bg-white border border-red-300 rounded-md hover:bg-red-100"
        >
          <RotateCw size={14} />
          Try again
        </button>
      )}
    </div>
  );
}
