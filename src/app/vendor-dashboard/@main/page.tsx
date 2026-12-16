// app/vendor/onboarding/page.tsx
'use client';
import { RootState } from '@/store/store';
import React from 'react';
import { useSelector } from 'react-redux';
import { useRouter } from 'next/navigation';
import OnboardingWizard from '@/components/vendorinfo/OnboardingWizard';
import VendorDashboardHome from '@/components/vendorinfo/VendorDashboardHome';
import VendorVerificationStatus from '@/components/vendorinfo/VendorVerificationStatus';
import { useGetCompleteVendorProfileQuery } from '@/features/vendorManageApi';

const OnboardingPage = () => {
  const router = useRouter();
  const { user } = useSelector((state: RootState) => state.auth);
  const vendorId = user?.vendorId || '';

  // Completion gate: the full dashboard is shown only when the vendor has
  // finished onboarding AND an admin has verified the account
  // (verificationStatus === 'VERIFIED'). Everyone else keeps the wizard or
  // the verification-status screen — no permission checks are weakened.
  const {
    data: completeProfile,
    isLoading: profileLoading,
    isError: profileError,
  } = useGetCompleteVendorProfileQuery(vendorId, { skip: !vendorId });

  const profile = (completeProfile as any)?.data || completeProfile;
  const onboardingComplete = !!profile?.onboarding?.overallComplete;
  const isVerified = profile?.verificationStatus === 'VERIFIED';

  const handleOnboardingComplete = () => {
    // Stay on this route — the query refetch flips the view to the
    // verification-status screen once overallComplete is true.
    router.refresh();
  };

  

  // Show error if no user is found
  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="bg-rose-50 rounded-lg p-8 max-w-md">
            <svg className="w-12 h-12 text-red-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <h2 className="text-xl font-semibold text-red-800 mb-2">Authentication Required</h2>
            <p className="text-rose-600 mb-4">You need to be logged in to access this page.</p>
            <div className="space-x-4">
              <button 
                onClick={() => router.push('/login')}
                className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors"
              >
                Go to Login
              </button>
              <button 
                onClick={() => window.location.reload()}
                className="px-4 py-2 border border-red-600 text-rose-600 rounded-md hover:bg-rose-50 transition-colors"
              >
                Retry
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Show error if vendor ID is missing
  if (!user.vendorId) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="bg-amber-50 rounded-lg p-8 max-w-md">
            <svg className="w-12 h-12 text-amber-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
            <h2 className="text-xl font-semibold text-amber-800 mb-2">Vendor Account Not Found</h2>
            <p className="text-amber-700 mb-4">
              Your account doesn't appear to be set up as a vendor account. Please contact support to get started.
            </p>
            <div className="space-x-4">
              <button 
                onClick={() => router.push('/support')}
                className="px-4 py-2 bg-amber-600 text-white rounded-md hover:bg-amber-700 transition-colors"
              >
                Contact Support
              </button>
              <button 
                onClick={() => router.push('/')}
                className="px-4 py-2 border border-amber-600 text-amber-600 rounded-md hover:bg-amber-50 transition-colors"
              >
                Go to Home
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (profileLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-background">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="bg-background">
      <div className="mx-auto max-w-7xl px-4">
        {isVerified && onboardingComplete ? (
          <VendorDashboardHome vendorId={vendorId} />
        ) : onboardingComplete ? (
          // Submitted but not yet admin-verified (or rejected/suspended):
          // show the status screen instead of the wizard or the dashboard.
          <VendorVerificationStatus
            vendorId={vendorId}
            verificationStatus={profile?.verificationStatus}
            rejectionReason={profile?.rejectionReason}
            storeName={profile?.storeName}
          />
        ) : profileError ? (
          // Profile fetch failed — fall back to the wizard, which loads its
          // own data and surfaces its own errors.
          <OnboardingWizard
            vendorId={user.vendorId}
            onComplete={handleOnboardingComplete}
          />
        ) : (
          <OnboardingWizard
            vendorId={user.vendorId}
            onComplete={handleOnboardingComplete}
          />
        )}
      </div>
    </div>
  );
};

export default OnboardingPage;