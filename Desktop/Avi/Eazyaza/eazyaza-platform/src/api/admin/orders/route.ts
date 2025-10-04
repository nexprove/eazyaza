import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { tenantContextMiddleware, requireTenantAccess, tenantFilterMiddleware } from "../../../middlewares/tenant-context.middleware"
import { MultiTenantOrderService } from "../../../services/multi-tenant-order.service"

/**
 * Multi-tenant Order Management API Routes
 * These routes automatically handle tenant isolation for orders
 */

// GET /admin/orders - List orders for current tenant
export const GET = [
  tenantContextMiddleware,
  requireTenantAccess,
  tenantFilterMiddleware,
  async (req: MedusaRequest, res: MedusaResponse) => {
    try {
      const multiTenantOrderService = req.scope.resolve("multiTenantOrderService") as MultiTenantOrderService

      const {
        limit = 50,
        offset = 0,
        q, // search query
        status,
        payment_status,
        fulfillment_status,
        customer_id,
        email,
        created_at,
        ...filters
      } = req.query as any

      const selector: any = { ...filters }

      // Add search functionality by display_id or email
      if (q) {
        selector.$or = [
          { display_id: { $ilike: `%${q}%` } },
          { email: { $ilike: `%${q}%` } }
        ]
      }

      if (status) {
        selector.status = status
      }

      if (payment_status) {
        selector.payment_status = payment_status
      }

      if (fulfillment_status) {
        selector.fulfillment_status = fulfillment_status
      }

      if (customer_id) {
        selector.customer_id = customer_id
      }

      if (email) {
        selector.email = { $ilike: `%${email}%` }
      }

      // Date filtering
      if (created_at) {
        if (created_at.gte || created_at.lte) {
          selector.created_at = {}
          if (created_at.gte) selector.created_at.gte = new Date(created_at.gte)
          if (created_at.lte) selector.created_at.lte = new Date(created_at.lte)
        }
      }

      const config = {
        relations: [
          "customer",
          "items",
          "items.variant",
          "items.variant.product",
          "shipping_methods",
          "payments"
        ],
        order: { created_at: "DESC" },
        take: parseInt(limit),
        skip: parseInt(offset)
      }

      const [orders, count] = await multiTenantOrderService.listAndCount(
        selector,
        config
      )

      return res.json({
        orders,
        count,
        offset: parseInt(offset),
        limit: parseInt(limit)
      })

    } catch (error) {
      console.error("Error listing orders:", error)
      return res.status(500).json({
        error: "Failed to list orders",
        message: error.message
      })
    }
  }
]

// GET /admin/orders/analytics - Get order analytics for tenant
export const analytics = [
  tenantContextMiddleware,
  requireTenantAccess,
  async (req: MedusaRequest, res: MedusaResponse) => {
    try {
      const multiTenantOrderService = req.scope.resolve("multiTenantOrderService") as MultiTenantOrderService

      const {
        start_date,
        end_date
      } = req.query as any

      let dateRange: { start: Date; end: Date } | undefined = undefined
      if (start_date && end_date) {
        dateRange = {
          start: new Date(start_date),
          end: new Date(end_date)
        }
      }

      const analytics = await multiTenantOrderService.getAnalytics(dateRange)

      return res.json({
        analytics,
        period: dateRange ? `${start_date} to ${end_date}` : "All time"
      })

    } catch (error) {
      console.error("Error getting order analytics:", error)
      return res.status(500).json({
        error: "Failed to get order analytics",
        message: error.message
      })
    }
  }
]