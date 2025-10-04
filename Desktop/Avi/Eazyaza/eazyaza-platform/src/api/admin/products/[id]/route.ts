import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { tenantContextMiddleware, requireTenantAccess } from "../../../../middlewares/tenant-context.middleware"
import { MultiTenantProductService } from "../../../../services/multi-tenant-product.service"

/**
 * Individual Product Management Routes
 * GET /admin/products/:id - Retrieve specific product
 * PUT /admin/products/:id - Update specific product
 * DELETE /admin/products/:id - Delete specific product
 */

// GET /admin/products/:id - Get product by ID
export const GET = [
  tenantContextMiddleware,
  requireTenantAccess,
  async (req: MedusaRequest, res: MedusaResponse) => {
    try {
      const multiTenantProductService = req.scope.resolve("multiTenantProductService") as MultiTenantProductService
      const { id } = req.params

      const config = {
        relations: [
          "variants",
          "variants.prices",
          "variants.options",
          "images",
          "collection",
          "type",
          "tags"
        ]
      }

      const product = await multiTenantProductService.retrieve(id, config)

      return res.json({ product })

    } catch (error) {
      console.error("Error retrieving product:", error)

      if (error.message === "Product not found") {
        return res.status(404).json({
          error: "Product not found"
        })
      }

      return res.status(500).json({
        error: "Failed to retrieve product",
        message: error.message
      })
    }
  }
]

// PUT /admin/products/:id - Update product
export const POST = [
  tenantContextMiddleware,
  requireTenantAccess,
  async (req: MedusaRequest, res: MedusaResponse) => {
    try {
      const multiTenantProductService = req.scope.resolve("multiTenantProductService") as MultiTenantProductService
      const { id } = req.params
      const updateData = req.body as any

      // Remove tenant_id from update data to prevent manipulation
      delete updateData.tenant_id

      const products = await multiTenantProductService.update(id, updateData)
      const product = products[0]

      return res.json({
        product,
        message: "Product updated successfully"
      })

    } catch (error) {
      console.error("Error updating product:", error)

      if (error.message === "Product not found") {
        return res.status(404).json({
          error: "Product not found"
        })
      }

      return res.status(500).json({
        error: "Failed to update product",
        message: error.message
      })
    }
  }
]

// DELETE /admin/products/:id - Delete product
export const DELETE = [
  tenantContextMiddleware,
  requireTenantAccess,
  async (req: MedusaRequest, res: MedusaResponse) => {
    try {
      const multiTenantProductService = req.scope.resolve("multiTenantProductService") as MultiTenantProductService
      const { id } = req.params

      await multiTenantProductService.softDelete([id])

      return res.json({
        message: "Product deleted successfully",
        deleted: true,
        id
      })

    } catch (error) {
      console.error("Error deleting product:", error)

      if (error.message === "Product not found") {
        return res.status(404).json({
          error: "Product not found"
        })
      }

      return res.status(500).json({
        error: "Failed to delete product",
        message: error.message
      })
    }
  }
]