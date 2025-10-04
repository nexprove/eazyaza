import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { tenantContextMiddleware, requireTenantAccess } from "../../../middlewares/tenant-context.middleware"

/**
 * Get current user's store information for "View My Store" functionality
 * Returns tenant subdomain and store URL for easy storefront navigation
 */
export const GET = [
  tenantContextMiddleware,
  requireTenantAccess,
  async (req: MedusaRequest, res: MedusaResponse) => {
    try {
      // Get tenant context from middleware
      const tenantId = req.tenant_id
      const tenantData = req.tenant_data
      const isSuperAdmin = req.is_super_admin

      if (!tenantData) {
        return res.status(404).json({
          error: "Store not found",
          message: "No store associated with your account"
        })
      }

      // Get environment-based URLs
      const isDevelopment = process.env.NODE_ENV === 'development'
      const baseStorefrontUrl = isDevelopment
        ? 'http://localhost:8000'  // Next.js dev server port
        : 'https://eazyaza.com'   // Production domain

      // Build store URLs
      const storeUrl = isDevelopment
        ? `${baseStorefrontUrl}/${tenantData.subdomain}`  // Development: localhost:8000/subdomain
        : `https://${tenantData.subdomain}.eazyaza.com`   // Production: subdomain.eazyaza.com

      const dashboardUrl = isDevelopment
        ? `${baseStorefrontUrl}/${tenantData.subdomain}/store-owner-dashboard`
        : `https://${tenantData.subdomain}.eazyaza.com/store-owner-dashboard`

      return res.json({
        success: true,
        store: {
          id: tenantData.id,
          name: tenantData.name,
          subdomain: tenantData.subdomain,
          status: tenantData.status,
          currency: tenantData.default_currency || 'USD'
        },
        user: {
          isSuperAdmin,
          role: req.tenant_role || 'owner'
        },
        urls: {
          storefront: storeUrl,
          dashboard: dashboardUrl,
          admin: `http://localhost:9000/app`  // Always localhost for admin in development
        },
        actions: {
          viewStore: {
            label: "View My Store",
            url: storeUrl,
            target: "_blank"
          },
          viewDashboard: {
            label: "Store Dashboard",
            url: dashboardUrl,
            target: "_blank"
          }
        },
        meta: {
          environment: isDevelopment ? 'development' : 'production',
          generatedAt: new Date().toISOString()
        }
      })

    } catch (error) {
      console.error("Error getting store information:", error)
      return res.status(500).json({
        error: "Failed to get store information",
        message: error.message
      })
    }
  }
]