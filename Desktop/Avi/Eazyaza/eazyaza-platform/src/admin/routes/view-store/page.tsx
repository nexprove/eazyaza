"use client"

import { useEffect } from "react"
import { defineRouteConfig } from "@medusajs/admin-sdk"

// Simple store icon SVG
const StoreIcon = ({ className }: { className?: string }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 24 24">
    <path d="M19 7h-3V6a4 4 0 0 0-8 0v1H5a1 1 0 0 0-1 1v11a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3V8a1 1 0 0 0-1-1zM10 6a2 2 0 0 1 4 0v1h-4V6zm8 13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V9h2v1a1 1 0 0 0 2 0V9h4v1a1 1 0 0 0 2 0V9h2v10z"/>
  </svg>
)

const ViewStorePage = () => {
  useEffect(() => {
    // Auto-redirect to storefront when this page loads
    // You can place your button manually here first, then we'll convert to proper functionality
    window.open('http://localhost:8000', '_blank')

    // Optional: redirect back to dashboard after opening storefront
    // window.location.href = '/app'
  }, [])

  return (
    <div className="flex items-center justify-center h-64">
      <div className="text-center">
        <StoreIcon className="w-12 h-12 mx-auto mb-4 text-blue-600" />
        <h2 className="text-lg font-semibold text-gray-900 mb-2">
          Opening Your Store...
        </h2>
        <p className="text-gray-600">
          Your storefront is opening in a new tab.
        </p>
      </div>
    </div>
  )
}

export const config = defineRouteConfig({
  label: "View My Store",
  icon: StoreIcon,
})

export default ViewStorePage