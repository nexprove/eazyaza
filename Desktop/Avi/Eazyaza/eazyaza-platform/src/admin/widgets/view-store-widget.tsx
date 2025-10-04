"use client"

import { defineWidgetConfig } from "@medusajs/admin-sdk"

// Simple store icon SVG
const StoreIcon = ({ className }: { className?: string }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 24 24">
    <path d="M19 7h-3V6a4 4 0 0 0-8 0v1H5a1 1 0 0 0-1 1v11a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3V8a1 1 0 0 0-1-1zM10 6a2 2 0 0 1 4 0v1h-4V6zm8 13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V9h2v1a1 1 0 0 0 2 0V9h4v1a1 1 0 0 0 2 0V9h2v10z"/>
  </svg>
)

const ViewStoreWidget = () => {
  const handleViewStore = () => {
    // Simple redirect for now - will improve to get actual tenant subdomain
    window.open('http://localhost:8000', '_blank')
  }

  return (
    <div className="bg-white p-4 border border-gray-200 rounded-lg shadow-sm">
      <h3 className="text-sm font-medium text-gray-900 mb-2">Store Preview</h3>
      <button
        onClick={handleViewStore}
        className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors"
      >
        <StoreIcon className="w-4 h-4" />
        View My Store
      </button>
    </div>
  )
}

export const config = defineWidgetConfig({
  zone: "product.details.before",
})

export default ViewStoreWidget