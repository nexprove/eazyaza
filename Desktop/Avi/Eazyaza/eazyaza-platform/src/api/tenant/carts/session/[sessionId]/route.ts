import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

/**
 * GET /tenant/carts/session/:sessionId - Get session's active cart
 */
export const GET = [
  async (req: MedusaRequest, res: MedusaResponse) => {
    try {
      const sessionId = req.params.sessionId
      const tenantId = req.headers['x-tenant-id'] as string

      if (!tenantId) {
        return res.status(400).json({
          error: 'Bad Request',
          message: 'Tenant ID is required in x-tenant-id header'
        })
      }

      if (!sessionId) {
        return res.status(400).json({
          error: 'Bad Request',
          message: 'Session ID is required'
        })
      }

      // Get cart service
      let cartService
      try {
        cartService = req.scope.resolve("multiTenantCartService")
      } catch (serviceError) {
        console.log("Cart service not available, using mock response")
        return res.json({
          cart: {
            id: `cart_session_${sessionId}_${Date.now()}`,
            tenant_id: tenantId,
            customer_id: null,
            session_id: sessionId,
            items: [],
            totals: {
              subtotal: 0,
              total: 0,
              tax_total: 0,
              discount_total: 0,
              shipping_total: 0,
              gift_card_total: 0,
              raw_discount_total: 0
            },
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            last_activity_at: new Date().toISOString(),
            is_abandoned: false,
            metadata: {}
          },
          status: "⚠️ Mock data - Cart service not yet integrated",
          success: true
        })
      }

      const cart = await cartService.retrieveBySession(sessionId, tenantId)

      if (!cart) {
        return res.status(404).json({
          error: 'Not Found',
          message: `No active cart found for session ${sessionId}`,
          tenant_id: tenantId
        })
      }

      return res.json({
        cart,
        success: true
      })
    } catch (error) {
      console.error('Session cart retrieval error:', error)
      return res.status(500).json({
        error: 'Internal Server Error',
        message: 'Failed to retrieve session cart',
        tenant_id: req.headers['x-tenant-id']
      })
    }
  }
]