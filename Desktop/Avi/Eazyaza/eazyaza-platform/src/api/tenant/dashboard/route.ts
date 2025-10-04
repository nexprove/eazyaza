import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

/**
 * Simple tenant dashboard API - Non-conflicting path
 * GET /tenant/dashboard
 */
export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  try {
    // Get tenant context from headers for now
    const tenantId = req.headers['x-tenant-id'] || 'unknown'

    console.log(`Dashboard request for tenant: ${tenantId}`)

    // Basic dashboard data without services for now
    const dashboard = {
      tenant: {
        id: tenantId,
        name: 'Mock Tenant Store',
        subdomain: 'mock-tenant'
      },
      user: {
        isSuperAdmin: false,
        role: 'owner'
      },
      overview: {
        totalProducts: 0,
        totalOrders: 0,
        totalCustomers: 0
      },
      meta: {
        generatedAt: new Date().toISOString(),
        dataIsolation: "✅ Routes working - services will be added next",
        endpoint: "/tenant/dashboard"
      }
    }

    return res.json({
      dashboard,
      success: true
    })

  } catch (error) {
    console.error("Error generating dashboard:", error)
    return res.status(500).json({
      error: "Failed to generate dashboard",
      message: error.message,
      tenant_id: req.headers['x-tenant-id']
    })
  }
}