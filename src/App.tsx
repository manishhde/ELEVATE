import React from 'react';
import { GymProvider, useGym } from './context/GymContext';
import { AuthScreen } from './components/AuthScreen';
import { OwnerShell } from './components/owner/OwnerShell';
import { StudentDashboard } from './components/student/StudentDashboard';
import { Toast } from './components/Toast';

const AppRouter: React.FC = () => {
  const { ready, session } = useGym();

  if (!ready) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm font-medium text-slate-500">Loading Elevate Gym...</div>
      </div>
    );
  }

  if (!session) {
    return <AuthScreen />;
  }

  if (session.role === 'owner') {
    return <OwnerShell />;
  }

  return <StudentDashboard />;
};

export default function App() {
  return (
    <GymProvider>
      <AppRouter />
      <Toast />
    </GymProvider>
  );
}
