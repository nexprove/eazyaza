import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

/**
 * Test endpoint to verify multi-tenant database setup
 * Uses standard Medusa services to test tenant data isolation
 */
export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  try {
    // Test standard Medusa services and database structure
    const scope = req.scope

    // Test if standard Medusa services are available
    let standardServices = {
      productService: false,
      orderService: false,
      customerService: false
    }

    try {
      const productService = scope.resolve("productService") as any
      standardServices.productService = !!productService

      // Test querying products to see tenant_id column
      const products = await productService.list({
        select: ["id", "title", "tenant_id"],
        take: 3
      })

      console.log("Sample products with tenant_id:", products.map((p: any) => ({
        id: p.id,
        title: p.title,
        tenant_id: p.tenant_id
      })))

      ;(standardServices as any).productQueryTest = {
        totalProducts: products.length,
        sampleProducts: products.map((p: any) => ({
          id: p.id,
          title: p.title,
          tenant_id: p.tenant_id
        }))
      }
    } catch (e) {
      console.error("productService test failed:", e.message)
      ;(standardServices as any).productError = e.message
    }

    try {
      const orderService = scope.resolve("orderService")
      standardServices.orderService = !!orderService
    } catch (e) {
      console.error("orderService not available:", e.message)
    }

    try {
      const customerService = scope.resolve("customerService")
      standardServices.customerService = !!customerService
    } catch (e) {
      console.error("customerService not available:", e.message)
    }

    // Also test our custom services
    let customServices = {
      multiTenantProductService: false,
      multiTenantOrderService: false,
      multiTenantCustomerService: false
    }

    try {
      const multiTenantProductService = scope.resolve("multiTenantProductService")
      customServices.multiTenantProductService = !!multiTenantProductService
    } catch (e) {
      console.error("multiTenantProductService not available:", e.message)
    }

    try {
      const multiTenantOrderService = scope.resolve("multiTenantOrderService")
      customServices.multiTenantOrderService = !!multiTenantOrderService
    } catch (e) {
      console.error("multiTenantOrderService not available:", e.message)
    }

    try {
      const multiTenantCustomerService = scope.resolve("multiTenantCustomerService")
      customServices.multiTenantCustomerService = !!multiTenantCustomerService
    } catch (e) {
      console.error("multiTenantCustomerService not available:", e.message)
    }

    // Try to list available services in the container
    let availableServices: string[] = []
    try {
      // Get the container and try to introspect what's registered
      const container = (scope as any).container
      if (container && typeof container.getContainer === 'function') {
        // Try to get service names
        availableServices.push("Container introspection not available in this Medusa version")
      } else {
        availableServices.push("Container object structure unknown")
      }
    } catch (e: any) {
      availableServices.push(`Container inspection error: ${e.message}`)
    }

    return res.json({
      success: true,
      message: "Multi-tenant database and services test",
      standardMedusaServices: standardServices,
      customServices: customServices,
      containerInfo: availableServices,
      databaseTestResult: "Check server logs for product query results",
      timestamp: new Date().toISOString(),
      phase: "Phase 1 - Testing Database Structure"
    })

  } catch (error) {
    console.error("Error testing multi-tenant system:", error)
    return res.status(500).json({
      success: false,
      error: "Failed to test multi-tenant system",
      message: error.message,
      stack: error.stack
    })
  }
}