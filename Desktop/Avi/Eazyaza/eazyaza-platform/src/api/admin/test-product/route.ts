import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { tenantContextMiddleware, requireTenantAccess } from "../../../middlewares/tenant-context.middleware"
import { MultiTenantProductService } from "../../../services/multi-tenant-product.service"

/**
 * Simple Product Creation for Testing
 * Creates a basic product without complex variants
 */
export const POST = [
  tenantContextMiddleware,
  requireTenantAccess,
  async (req: MedusaRequest, res: MedusaResponse) => {
    try {
      const multiTenantProductService = req.scope.resolve("multiTenantProductService") as MultiTenantProductService

      const { title, description } = req.body as any

      // Create a simple product with minimal required fields
      const productData = {
        title: title || `Test Product ${Date.now()}`,
        description: description || 'A test product created for multi-tenant testing',
        status: 'published' as any,
        options: [
          {
            title: 'Default Option',
            values: ['Default']
          }
        ],
        variants: [
          {
            title: 'Default Variant',
            options: {
              'Default Option': 'Default'
            },
            prices: [
              {
                currency_code: 'usd',
                amount: 1000 // $10.00
              }
            ]
          }
        ]
      }

      const products = await multiTenantProductService.create([productData])
      const product = products[0]

      return res.status(201).json({
        product,
        message: "Test product created successfully",
        tenant_id: req.tenant_id,
        success: true
      })

    } catch (error) {
      console.error("Error creating test product:", error)
      return res.status(500).json({
        error: "Failed to create test product",
        message: error.message,
        tenant_id: req.tenant_id
      })
    }
  }
]