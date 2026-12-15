import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { PublicLayout } from '../layouts/PublicLayout';
import { MemberLayout } from '../layouts/MemberLayout';
import { AdminLayout } from '../layouts/AdminLayout';
import { ProtectedRoute } from './ProtectedRoute';

// Public Pages
import { Home } from '../pages/public/Home';
import { About } from '../pages/public/About';
import { PublicMembers } from '../pages/public/PublicMembers';
import { PublicMemberProfile } from '../pages/public/PublicMemberProfile';
import { Constitution } from '../pages/public/Constitution';
import { Login } from '../pages/public/Login';

// Member Portal Pages
import { MemberProfile } from '../pages/member/MemberProfile';
import { MemberPaymentHistory } from '../pages/member/MemberPaymentHistory';
import { MemberProjects } from '../pages/member/MemberProjects';

// Admin Pages
import { AdminDashboard } from '../pages/admin/AdminDashboard';
import { AdminNotices } from '../pages/admin/AdminNotices';
import { AdminAnalytics } from '../pages/admin/AdminAnalytics';
import { AdminMembers } from '../pages/admin/AdminMembers';
import { AdminMemberProfile } from '../pages/admin/AdminMemberProfile';
import { AdminPayments } from '../pages/admin/AdminPayments';
import { AdminFines } from '../pages/admin/AdminFines';
import { AdminPaymentHistory } from '../pages/admin/AdminPaymentHistory';
import { AdminReports } from '../pages/admin/AdminReports';
import { AdminTreasury } from '../pages/admin/AdminTreasury';
import { AdminProjects } from '../pages/admin/AdminProjects';
import { AdminSettings } from '../pages/admin/AdminSettings';

export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      {/* 1. Public Club Website Routes */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<About />} />
        <Route path="/members" element={<PublicMembers />} />
        <Route path="/members/:memberKey" element={<PublicMemberProfile />} />
        <Route path="/constitution" element={<Constitution />} />
        <Route path="/policy" element={<Navigate to="/constitution" replace />} />
        <Route path="/login" element={<Login />} />
      </Route>

      {/* 2. Private Member Portal Routes (Authenticated: Member, Viewer & Admin) */}
      <Route
        path="/member"
        element={
          <ProtectedRoute allowedRoles={['member', 'admin', 'viewer']}>
            <MemberLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/member/profile" replace />} />
        <Route path="profile" element={<MemberProfile />} />
        <Route path="payment-history" element={<MemberPaymentHistory />} />
        <Route path="projects" element={<MemberProjects />} />
      </Route>

      {/* 3. Admin & Executive Viewer Console Routes */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={['admin', 'viewer']}>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="dashboard" element={<AdminDashboard />} />
        <Route path="analytics" element={<AdminAnalytics />} />
        <Route path="notices" element={<AdminNotices />} />
        <Route path="members" element={<AdminMembers />} />
        <Route path="members/:memberId" element={<AdminMemberProfile />} />
        <Route path="payments" element={<AdminPayments />} />
        <Route path="fines" element={<AdminFines />} />
        <Route path="payment-history" element={<AdminPaymentHistory />} />
        <Route path="reports" element={<AdminReports />} />
        <Route path="treasury" element={<AdminTreasury />} />
        <Route path="projects" element={<AdminProjects />} />
        <Route
          path="settings"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AdminSettings />
            </ProtectedRoute>
          }
        />
      </Route>

      {/* Fallback to Home */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};
