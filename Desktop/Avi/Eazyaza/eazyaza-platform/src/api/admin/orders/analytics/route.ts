import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { tenantContextMiddleware, requireTenantAccess } from "../../../../middlewares/tenant-context.middleware"
import { MultiTenantOrderService } from "../../../../services/multi-tenant-order.service"

/**
 * Order Analytics API - Fixed endpoint
 * GET /admin/orders/analytics - Get order analytics for tenant
 */
export const GET = [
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
        period: dateRange ? `${start_date} to ${end_date}` : "All time",
        tenant_id: req.tenant_id,
        success: true
      })

    } catch (error) {
      console.error("Error getting order analytics:", error)
      return res.status(500).json({
        error: "Failed to get order analytics",
        message: error.message,
        tenant_id: req.tenant_id
      })
    }
  }
]