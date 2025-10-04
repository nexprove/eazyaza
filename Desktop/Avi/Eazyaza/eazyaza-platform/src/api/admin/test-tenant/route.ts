import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

/**
 * Simple test endpoint to verify multi-tenant services are working
 * This endpoint bypasses authentication for testing purposes
 */
export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  try {
    // Check if our multi-tenant services are registered
    const multiTenantProductService = req.scope.resolve("multiTenantProductService")
    const multiTenantOrderService = req.scope.resolve("multiTenantOrderService")
    const multiTenantCustomerService = req.scope.resolve("multiTenantCustomerService")

    return res.json({
      success: true,
      message: "Multi-tenant services are working!",
      services: {
        multiTenantProductService: !!multiTenantProductService,
        multiTenantOrderService: !!multiTenantOrderService,
        multiTenantCustomerService: !!multiTenantCustomerService
      },
      timestamp: new Date().toISOString()
    })

  } catch (error) {
    console.error("Error testing multi-tenant services:", error)
    return res.status(500).json({
      error: "Failed to test multi-tenant services",
      message: error.message
    })
  }
}