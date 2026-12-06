// src/app/admin/footer-settings/page.tsx
import FooterSettingsManager from '@/components/footer/FooterSettingsManager';
import { SettingsPageHeader } from '@/components/admin/settings-hub/SettingsPageHeader';
import React from 'react';

const FooterSettingsPage = () => {
  return (
    <>
      <div className="px-4 pt-4">
        <SettingsPageHeader title="Footer Settings" />
      </div>
      <FooterSettingsManager />
    </>
  );
};

export default FooterSettingsPage;