import ShippingProviderManager from '@/components/shippingproviderapi/ShippingProviderManager'
import { SettingsPageHeader } from '@/components/admin/settings-hub/SettingsPageHeader'
import React from 'react'

const page = () => {
  return (
    <>
    <div className="px-4 pt-4"><SettingsPageHeader title="Shipping APIs" /></div>
    <ShippingProviderManager/>
    </>
  )
}

export default page
