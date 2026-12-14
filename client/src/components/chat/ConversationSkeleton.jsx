import React from 'react';

/**
 * Skeleton loader for chat list items in the sidebar.
 */
export default function ConversationSkeleton() {
  return (
    <div className="space-y-1 p-2 animate-pulse">
      {[1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="flex items-center gap-3 p-3 rounded-xl">
          <div className="w-12 h-12 rounded-full bg-input flex-shrink-0" />
          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex items-center justify-between">
              <div className="h-3.5 bg-input rounded w-28" />
              <div className="h-2.5 bg-input rounded w-10" />
            </div>
            <div className="h-2.5 bg-input rounded w-44" />
          </div>
        </div>
      ))}
    </div>
  );
}
