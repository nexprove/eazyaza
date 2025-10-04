import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

/**
 * GET /tenant/carts/stats - Get cart statistics for tenant
 */
export const GET = [
  async (req: MedusaRequest, res: MedusaResponse) => {
    try {
      const tenantId = req.headers['x-tenant-id'] as string

      if (!tenantId) {
        return res.status(400).json({
          error: 'Bad Request',
          message: 'Tenant ID is required in x-tenant-id header'
        })
      }

      // Get cart service
      let cartService
      try {
        cartService = req.scope.resolve("multiTenantCartService")
      } catch (serviceError) {
        console.log("Cart service not available, using mock response")
        return res.json({
          stats: {
            totalCarts: 42,
            activeCarts: 15,
            abandonedCarts: 8,
            averageCartValue: 85.50,
            conversionRate: 0.65,
            totalRevenue: 1275.00,
            lastUpdated: new Date().toISOString()
          },
          status: "⚠️ Mock data - Cart service not yet integrated",
          success: true
        })
      }

      const stats = await cartService.getCartStats(tenantId)

      return res.json({
        stats: {
          ...stats,
          lastUpdated: new Date().toISOString()
        },
        success: true
      })
    } catch (error) {
      console.error('Cart stats retrieval error:', error)
      return res.status(500).json({
        error: 'Internal Server Error',
        message: 'Failed to retrieve cart statistics',
        tenant_id: req.headers['x-tenant-id']
      })
    }
  }
]