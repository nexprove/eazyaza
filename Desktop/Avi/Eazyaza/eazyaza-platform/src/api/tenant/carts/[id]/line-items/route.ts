import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { TenantLineItemRequest } from "../../../../../types/tenant"
import {
  CartLineItemRequestSchema,
  LineItemUpdateRequestSchema,
  validateCartRequest
} from "../../../../../types/cart-validation"

/**
 * POST /tenant/carts/:id/line-items - Add item to cart
 */
export const POST = [
  validateCartRequest(CartLineItemRequestSchema),
  async (req: MedusaRequest, res: MedusaResponse) => {
    try {
      const cartId = req.params.id
      const tenantId = req.headers['x-tenant-id'] as string
      const lineItemData = req.validatedBody as TenantLineItemRequest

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
        const mockLineItem = {
          id: `item_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          cart_id: cartId,
          tenant_id: tenantId,
          title: `Product ${lineItemData.product_id}`,
          product_id: lineItemData.product_id,
          variant_id: lineItemData.variant_id,
          quantity: lineItemData.quantity,
          unit_price: 1000,
          total: 1000 * lineItemData.quantity,
          original_total: 1000 * lineItemData.quantity,
          metadata: lineItemData.metadata || {}
        }

        return res.status(201).json({
          cart: {
            id: cartId,
            tenant_id: tenantId,
            items: [mockLineItem],
            totals: {
              subtotal: mockLineItem.total,
              total: mockLineItem.total + Math.round(mockLineItem.total * 0.1),
              tax_total: Math.round(mockLineItem.total * 0.1),
              discount_total: 0,
              shipping_total: 0,
              gift_card_total: 0,
              raw_discount_total: 0
            },
            updated_at: new Date().toISOString()
          },
          status: "⚠️ Mock data - Cart service not yet integrated",
          success: true
        })
      }

      const cart = await cartService.addLineItem(cartId, tenantId, lineItemData)

      return res.status(201).json({
        cart,
        success: true
      })
    } catch (error) {
      console.error('Add line item error:', error)
      return res.status(500).json({
        error: 'Internal Server Error',
        message: error.message || 'Failed to add item to cart',
        tenant_id: req.headers['x-tenant-id']
      })
    }
  }
]