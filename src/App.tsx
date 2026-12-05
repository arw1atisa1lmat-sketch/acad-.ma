/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { AppProvider, useApp } from './contexts/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { VerificationGate } from './components/VerificationGate';
import { StudentShell } from './components/StudentShell';
import { testConnection } from './lib/firebase';

const AppRouter: React.FC = () => {
  const { user, authReady, profile, student, loadingData, isSuperAdminEmail } = useApp();
  const [adminReviewMode, setAdminReviewMode] = useState(false);

  useEffect(() => {
    if (user) {
      void testConnection();
    } else {
      setAdminReviewMode(false);
    }
  }, [user]);

  if (!authReady || (user && loadingData)) {
    return (
      <div className="min-h-screen bg-[#071224] text-[#D4AF37] flex flex-col items-center justify-center gap-3">
        <div className="font-display text-3xl font-bold tracking-tight">ACADÉ.MA</div>
        <div className="text-xs text-slate-400">Initializing secure academic workspace...</div>
      </div>
    );
  }

  if (!user) {
    return <LandingPage />;
  }

  if (student?.verification === 'VERIFIED') {
    return <StudentShell />;
  }

  if (
    profile?.role === 'PARENT' ||
    profile?.role === 'TEACHER' ||
    profile?.role === 'SCHOOL_ADMIN'
  ) {
    return <StudentShell initialTab="portals" />;
  }

  if (isSuperAdminEmail && adminReviewMode) {
    return (
      <StudentShell
        initialTab="portals"
        onExitAdminShortcut={() => setAdminReviewMode(false)}
      />
    );
  }

  return (
    <VerificationGate
      onOpenAdminReview={isSuperAdminEmail ? () => setAdminReviewMode(true) : undefined}
    />
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppRouter />
      </AppProvider>
    </ErrorBoundary>
  );
}
