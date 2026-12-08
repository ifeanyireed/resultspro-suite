"use client";

import React, { useEffect, useState } from "react";
import { useAuthStore } from "@/store/useAuthStore";

interface HeaderUserProfileProps {
  fallbackName: string;
  fallbackEmail: string;
}

export function HeaderUserProfile({ fallbackName, fallbackEmail }: HeaderUserProfileProps) {
  const user = useAuthStore((state) => state.user);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const displayName = mounted ? user?.full_name || user?.name || fallbackName : fallbackName;
  const displayEmail = mounted ? user?.email || fallbackEmail : fallbackEmail;
  const avatarSrc = mounted ? user?.avatarUrl || user?.avatar_url : null;
  const initial = (displayName?.[0] || fallbackName[0] || "U").toUpperCase();

  return (
    <div className="flex items-center gap-3 ml-2 border-l border-gray-200 pl-6">
      <div className="w-10 h-10 bg-indigo-100 rounded-full overflow-hidden flex items-center justify-center border-2 border-white shadow-sm font-bold text-indigo-600">
        {avatarSrc ? (
          <img src={avatarSrc} alt={displayName} className="w-full h-full object-cover" />
        ) : (
          initial
        )}
      </div>
      <div className="hidden md:block">
        <p className="text-sm font-bold text-gray-900 leading-tight">{displayName}</p>
        <p className="text-xs text-gray-500">{displayEmail}</p>
      </div>
    </div>
  );
}
