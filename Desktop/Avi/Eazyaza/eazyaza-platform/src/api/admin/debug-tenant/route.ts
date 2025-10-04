import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { tenantContextMiddleware } from "../../../middlewares/tenant-context.middleware"
import { MultiTenantProductService } from "../../../services/multi-tenant-product.service"

/**
 * Debug endpoint to check tenant context
 */
export const GET = [
  tenantContextMiddleware,
  async (req: MedusaRequest, res: MedusaResponse) => {
    try {
      // Check what tenant context we have
      const debugInfo = {
        headers: {
          'x-tenant-id': req.headers['x-tenant-id'],
          'cookie': req.headers.cookie ? 'Present' : 'Missing'
        },
        tenantContext: {
          tenant_id: req.tenant_id,
          tenant_role: req.tenant_role,
          is_super_admin: req.is_super_admin,
          tenant_data: req.tenant_data
        },
        scope: {
          hasServices: {
            multiTenantProductService: !!req.scope.resolve("multiTenantProductService", { allowUnregistered: true }),
            multiTenantOrderService: !!req.scope.resolve("multiTenantOrderService", { allowUnregistered: true }),
            multiTenantCustomerService: !!req.scope.resolve("multiTenantCustomerService", { allowUnregistered: true })
          }
        },
        productCounts: {
          autoFiltered: 0,
          explicitFiltered: 0,
          filterApplied: req.tenant_id || req.headers['x-tenant-id'] || 'none',
          note: "Product count testing temporarily disabled"
        },
        timestamp: new Date().toISOString()
      }

      return res.json({
        debug: debugInfo,
        success: true
      })

    } catch (error) {
      console.error("Debug error:", error)
      return res.status(500).json({
        error: error.message,
        debug: {
          tenant_id: req.tenant_id,
          headers: req.headers['x-tenant-id']
        }
      })
    }
  }
]