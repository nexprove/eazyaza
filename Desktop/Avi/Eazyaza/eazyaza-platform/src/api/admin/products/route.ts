import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { tenantContextMiddleware, requireTenantAccess, tenantFilterMiddleware } from "../../../middlewares/tenant-context.middleware"
import { MultiTenantProductService } from "../../../services/multi-tenant-product.service"

/**
 * Multi-tenant Product Management API Routes
 * These routes automatically handle tenant isolation
 */

// GET /admin/products - List products for current tenant
export const GET = [
  tenantContextMiddleware,
  requireTenantAccess,
  tenantFilterMiddleware,
  async (req: MedusaRequest, res: MedusaResponse) => {
    try {
      const multiTenantProductService = req.scope.resolve("multiTenantProductService") as MultiTenantProductService

      const {
        limit = 50,
        offset = 0,
        q, // search query
        status,
        collection_id,
        category_id,
        type_id,
        ...filters
      } = req.query as any

      const selector: any = { ...filters }

      // Add search functionality
      if (q) {
        selector.title = { $ilike: `%${q}%` }
      }

      if (status) {
        selector.status = status
      }

      if (collection_id) {
        selector.collection_id = collection_id
      }

      if (category_id) {
        selector.category_id = category_id
      }

      if (type_id) {
        selector.type_id = type_id
      }

      const config = {
        relations: ["variants", "images", "collection", "type"],
        take: parseInt(limit),
        skip: parseInt(offset)
      }

      const [products, count] = await multiTenantProductService.listAndCount(
        selector,
        config
      )

      return res.json({
        products,
        count,
        offset: parseInt(offset),
        limit: parseInt(limit)
      })

    } catch (error) {
      console.error("Error listing products:", error)
      return res.status(500).json({
        error: "Failed to list products",
        message: error.message
      })
    }
  }
]

// POST /admin/products - Create new product
export const POST = [
  tenantContextMiddleware,
  requireTenantAccess,
  async (req: MedusaRequest, res: MedusaResponse) => {
    try {
      const multiTenantProductService = req.scope.resolve("multiTenantProductService") as MultiTenantProductService

      const productData = req.body as any

      // Validate required fields
      if (!productData.title) {
        return res.status(400).json({
          error: "Product title is required"
        })
      }

      // Create product (tenant_id will be auto-assigned by service)
      const products = await multiTenantProductService.create([productData])
      const product = products[0]

      return res.status(201).json({
        product,
        message: "Product created successfully"
      })

    } catch (error) {
      console.error("Error creating product:", error)
      return res.status(500).json({
        error: "Failed to create product",
        message: error.message
      })
    }
  }
]