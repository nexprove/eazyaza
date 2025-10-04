import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { TenantCartCreateRequest, TenantCartQueryParams } from "../../../types/tenant"
import {
  CartCreationRequestSchema,
  CartQueryParamsSchema,
  validateCartRequest,
  validateCartQueryParams
} from "../../../types/cart-validation"

/**
 * GET /tenant/carts/:id - Retrieve a specific cart
 */
export const GET = [
  validateCartQueryParams(),
  async (req: MedusaRequest, res: MedusaResponse) => {
    try {
      const cartId = req.params.id
      const tenantId = req.headers['x-tenant-id'] as string

      if (!tenantId) {
        return res.status(400).json({
          error: 'Bad Request',
          message: 'Tenant ID is required in x-tenant-id header'
        })
      }

      if (!cartId) {
        return res.status(400).json({
          error: 'Bad Request',
          message: 'Cart ID is required'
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
            id: cartId,
            tenant_id: tenantId,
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
            is_abandoned: false
          },
          status: "⚠️ Mock data - Cart service not yet integrated",
          success: true
        })
      }

      const queryParams = (req.validatedQuery as TenantCartQueryParams) || {}
      const cart = await cartService.retrieve(cartId, {
        tenantId,
        expand: queryParams.expand?.split(','),
        fields: queryParams.fields?.split(','),
        useCache: true
      })

      if (!cart) {
        return res.status(404).json({
          error: 'Not Found',
          message: `Cart ${cartId} not found`,
          tenant_id: tenantId
        })
      }

      return res.json({
        cart,
        success: true
      })
    } catch (error) {
      console.error('Cart retrieval error:', error)
      return res.status(500).json({
        error: 'Internal Server Error',
        message: 'Failed to retrieve cart',
        tenant_id: req.headers['x-tenant-id']
      })
    }
  }
]

/**
 * POST /tenant/carts - Create a new cart
 */
export const POST = [
  validateCartRequest(CartCreationRequestSchema),
  async (req: MedusaRequest, res: MedusaResponse) => {
    try {
      const tenantId = req.headers['x-tenant-id'] as string
      const cartData = req.validatedBody as TenantCartCreateRequest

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
        const mockCartId = `cart_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
        return res.status(201).json({
          cart: {
            id: mockCartId,
            tenant_id: tenantId,
            customer_id: cartData.customer_id,
            session_id: cartData.session_id,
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
            metadata: cartData.metadata || {}
          },
          status: "⚠️ Mock data - Cart service not yet integrated",
          success: true
        })
      }

      const cart = await cartService.create({
        tenantId,
        customerId: cartData.customer_id,
        sessionId: cartData.session_id,
        regionId: cartData.region_id,
        salesChannelId: cartData.sales_channel_id,
        metadata: cartData.metadata
      })

      return res.status(201).json({
        cart,
        success: true
      })
    } catch (error) {
      console.error('Cart creation error:', error)
      return res.status(500).json({
        error: 'Internal Server Error',
        message: error.message || 'Failed to create cart',
        tenant_id: req.headers['x-tenant-id']
      })
    }
  }
]

/**
 * PUT /tenant/carts/:id - Update cart details
 */
export const PUT = [
  async (req: MedusaRequest, res: MedusaResponse) => {
    try {
      const cartId = req.params.id
      const tenantId = req.headers['x-tenant-id'] as string
      const updateData = req.body as Partial<TenantCartCreateRequest>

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
        return res.json({
          cart: {
            id: cartId,
            tenant_id: tenantId,
            ...updateData,
            updated_at: new Date().toISOString()
          },
          status: "⚠️ Mock data - Cart service not yet integrated",
          success: true
        })
      }

      const cart = await cartService.update(cartId, tenantId, updateData)

      return res.json({
        cart,
        success: true
      })
    } catch (error) {
      console.error('Cart update error:', error)
      return res.status(500).json({
        error: 'Internal Server Error',
        message: error.message || 'Failed to update cart',
        tenant_id: req.headers['x-tenant-id']
      })
    }
  }
]

/**
 * DELETE /tenant/carts/:id - Delete a cart
 */
export const DELETE = [
  async (req: MedusaRequest, res: MedusaResponse) => {
    try {
      const cartId = req.params.id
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
        return res.json({
          message: `Cart ${cartId} deleted successfully`,
          status: "⚠️ Mock response - Cart service not yet integrated",
          success: true
        })
      }

      await cartService.delete(cartId, tenantId)

      return res.json({
        message: `Cart ${cartId} deleted successfully`,
        success: true
      })
    } catch (error) {
      console.error('Cart deletion error:', error)
      return res.status(500).json({
        error: 'Internal Server Error',
        message: error.message || 'Failed to delete cart',
        tenant_id: req.headers['x-tenant-id']
      })
    }
  }
]