import TermsManager from '@/components/terms/TermsManager'
import { SettingsPageHeader } from '@/components/admin/settings-hub/SettingsPageHeader'
import React from 'react'

const page = () => {
  return (
   <>
   <div className="px-4 pt-4"><SettingsPageHeader title="Terms & Conditions" /></div>
   <TermsManager/>
   </>
  )
}

export default page;