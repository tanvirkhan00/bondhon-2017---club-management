import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { UserRole } from '../types';

interface ProtectedRouteProps {
  children: React.ReactElement;
  allowedRoles?: UserRole[];
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, allowedRoles }) => {
  const { isAuthenticated, role, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0E1014] text-[#EDEFF3]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-[#5B8DEF] border-t-transparent rounded-full animate-spin" />
          <span className="text-xs font-medium text-[#9AA4B2]">Loading portal...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Check role authorization
  if (allowedRoles && !allowedRoles.includes(role)) {
    // If a viewer attempts to open an admin-only route (e.g. settings), return to dashboard
    if (role === 'viewer') {
      return <Navigate to="/admin/dashboard" replace />;
    }
    // If a regular member attempts to open an executive/admin route, redirect them to their member portal
    if (role === 'member') {
      return <Navigate to="/member/profile" replace />;
    }
    return <Navigate to="/" replace />;
  }

  return children;
};
