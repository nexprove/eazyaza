import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { TenantLineItemUpdateRequest } from "../../../../../../types/tenant"
import {
  LineItemUpdateRequestSchema,
  validateCartRequest
} from "../../../../../../types/cart-validation"

/**
 * PUT /tenant/carts/:id/line-items/:itemId - Update line item quantity/metadata
 */
export const PUT = [
  validateCartRequest(LineItemUpdateRequestSchema),
  async (req: MedusaRequest, res: MedusaResponse) => {
    try {
      const cartId = req.params.id
      const lineItemId = req.params.itemId
      const tenantId = req.headers['x-tenant-id'] as string
      const updateData = req.validatedBody as TenantLineItemUpdateRequest

      if (!tenantId) {
        return res.status(400).json({
          error: 'Bad Request',
          message: 'Tenant ID is required in x-tenant-id header'
        })
      }

      if (!cartId || !lineItemId) {
        return res.status(400).json({
          error: 'Bad Request',
          message: 'Cart ID and Line Item ID are required'
        })
      }

      // Get cart service
      let cartService
      try {
        cartService = req.scope.resolve("multiTenantCartService")
      } catch (serviceError) {
        console.log("Cart service not available, using mock response")

        const quantity = updateData.quantity ?? 1
        const mockUpdatedItem = {
          id: lineItemId,
          cart_id: cartId,
          tenant_id: tenantId,
          title: "Updated Product",
          quantity: quantity,
          unit_price: 1000,
          total: 1000 * quantity,
          original_total: 1000 * quantity,
          metadata: updateData.metadata || {}
        }

        return res.json({
          cart: {
            id: cartId,
            tenant_id: tenantId,
            items: quantity > 0 ? [mockUpdatedItem] : [],
            totals: {
              subtotal: mockUpdatedItem.total,
              total: mockUpdatedItem.total + Math.round(mockUpdatedItem.total * 0.1),
              tax_total: Math.round(mockUpdatedItem.total * 0.1),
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

      const cart = await cartService.updateLineItem(cartId, lineItemId, tenantId, updateData)

      return res.json({
        cart,
        success: true
      })
    } catch (error) {
      console.error('Update line item error:', error)
      return res.status(500).json({
        error: 'Internal Server Error',
        message: error.message || 'Failed to update line item',
        tenant_id: req.headers['x-tenant-id']
      })
    }
  }
]

/**
 * DELETE /tenant/carts/:id/line-items/:itemId - Remove item from cart
 */
export const DELETE = [
  async (req: MedusaRequest, res: MedusaResponse) => {
    try {
      const cartId = req.params.id
      const lineItemId = req.params.itemId
      const tenantId = req.headers['x-tenant-id'] as string

      if (!tenantId) {
        return res.status(400).json({
          error: 'Bad Request',
          message: 'Tenant ID is required in x-tenant-id header'
        })
      }

      if (!cartId || !lineItemId) {
        return res.status(400).json({
          error: 'Bad Request',
          message: 'Cart ID and Line Item ID are required'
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
            items: [], // Empty after deletion
            totals: {
              subtotal: 0,
              total: 0,
              tax_total: 0,
              discount_total: 0,
              shipping_total: 0,
              gift_card_total: 0,
              raw_discount_total: 0
            },
            updated_at: new Date().toISOString()
          },
          message: `Line item ${lineItemId} removed from cart`,
          status: "⚠️ Mock data - Cart service not yet integrated",
          success: true
        })
      }

      const cart = await cartService.removeLineItem(cartId, lineItemId, tenantId)

      return res.json({
        cart,
        message: `Line item ${lineItemId} removed from cart`,
        success: true
      })
    } catch (error) {
      console.error('Delete line item error:', error)
      return res.status(500).json({
        error: 'Internal Server Error',
        message: error.message || 'Failed to remove line item',
        tenant_id: req.headers['x-tenant-id']
      })
    }
  }
]