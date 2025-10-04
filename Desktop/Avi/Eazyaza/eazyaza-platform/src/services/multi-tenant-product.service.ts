import {
  FindConfig,
  ProductTypes,
  MedusaContainer
} from "@medusajs/framework/types"
import { MedusaError } from "@medusajs/framework/utils"

/**
 * Extended Product Service with tenant isolation
 * Automatically filters products by tenant_id for data security
 */
export class MultiTenantProductService {
  private container: MedusaContainer
  private productModuleService: any

  constructor(container: MedusaContainer) {
    this.container = container
    this.productModuleService = container.resolve("productModuleService")
  }

  /**
   * Get tenant context from the request scope
   */
  private getTenantContext() {
    try {
      const tenantId = this.container.resolve("tenantId", { allowUnregistered: true })
      const isSuperAdmin = this.container.resolve("isSuperAdmin", { allowUnregistered: true })

      return {
        tenantId: tenantId || null,
        isSuperAdmin: isSuperAdmin || false
      }
    } catch {
      return { tenantId: null, isSuperAdmin: false }
    }
  }

  /**
   * Add tenant filtering to query filters
   */
  private addTenantFilter(selector: any = {}) {
    const { tenantId, isSuperAdmin } = this.getTenantContext()

    // Super admin sees all products unless they're impersonating a tenant
    if (isSuperAdmin && !tenantId) {
      return selector
    }

    // Regular users or super admin impersonating - filter by tenant
    if (tenantId) {
      return {
        ...selector,
        tenant_id: tenantId
      }
    }

    // No tenant context - return empty results for security
    return {
      ...selector,
      tenant_id: "no-tenant-access"
    }
  }

  /**
   * List products with automatic tenant filtering
   */
  async list(
    selector: ProductTypes.FilterableProductProps = {},
    config: FindConfig<ProductTypes.ProductDTO> = {}
  ): Promise<ProductTypes.ProductDTO[]> {
    const tenantFilteredSelector = this.addTenantFilter(selector)
    return await this.productModuleService.list(tenantFilteredSelector, config)
  }

  /**
   * List and count products with automatic tenant filtering
   */
  async listAndCount(
    selector: ProductTypes.FilterableProductProps = {},
    config: FindConfig<ProductTypes.ProductDTO> = {}
  ): Promise<[ProductTypes.ProductDTO[], number]> {
    const tenantFilteredSelector = this.addTenantFilter(selector)
    return await this.productModuleService.listAndCount(tenantFilteredSelector, config)
  }

  /**
   * Retrieve a product with tenant access verification
   */
  async retrieve(
    productId: string,
    config: FindConfig<ProductTypes.ProductDTO> = {}
  ): Promise<ProductTypes.ProductDTO> {
    const product = await this.productModuleService.retrieve(productId, config)

    const { tenantId, isSuperAdmin } = this.getTenantContext()

    // Super admin can access any product unless impersonating
    if (isSuperAdmin && !tenantId) {
      return product
    }

    // Verify tenant access
    if (tenantId && product.tenant_id !== tenantId) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Product not found`
      )
    }

    // No tenant context
    if (!tenantId) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Product not found`
      )
    }

    return product
  }

  /**
   * Create a product with automatic tenant assignment
   */
  async create(
    data: ProductTypes.CreateProductDTO[]
  ): Promise<ProductTypes.ProductDTO[]> {
    const { tenantId } = this.getTenantContext()

    if (!tenantId) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Tenant context required to create products"
      )
    }

    // Auto-assign tenant_id to all products being created
    const dataWithTenant = data.map(productData => ({
      ...productData,
      tenant_id: tenantId
    }))

    return await this.productModuleService.create(dataWithTenant)
  }

  /**
   * Update a product with tenant verification
   */
  async update(
    productId: string | string[],
    data: ProductTypes.UpdateProductDTO
  ): Promise<ProductTypes.ProductDTO[]> {
    const productIds = Array.isArray(productId) ? productId : [productId]

    // Verify access to all products being updated
    for (const id of productIds) {
      await this.retrieve(id) // This will throw if no access
    }

    return await this.productModuleService.update(productId, data)
  }

  /**
   * Delete products with tenant verification
   */
  async delete(productIds: string[]): Promise<void> {
    // Verify access to all products being deleted
    for (const id of productIds) {
      await this.retrieve(id) // This will throw if no access
    }

    return await this.productModuleService.delete(productIds)
  }

  /**
   * Soft delete products with tenant verification
   */
  async softDelete(productIds: string[]): Promise<void> {
    // Verify access to all products being soft deleted
    for (const id of productIds) {
      await this.retrieve(id) // This will throw if no access
    }

    return await this.productModuleService.softDelete(productIds)
  }

  /**
   * Get products by collection with tenant filtering
   */
  async listByCollection(
    collectionId: string,
    config: FindConfig<ProductTypes.ProductDTO> = {}
  ): Promise<ProductTypes.ProductDTO[]> {
    return await this.list(
      { collection_id: collectionId },
      config
    )
  }

  /**
   * Get products by category with tenant filtering
   */
  async listByCategory(
    categoryId: string,
    config: FindConfig<ProductTypes.ProductDTO> = {}
  ): Promise<ProductTypes.ProductDTO[]> {
    // Using alternative filter for category for now
    return await this.list(
      { category_id: categoryId } as any,
      config
    )
  }

  /**
   * Count products for a tenant
   */
  async count(
    selector: ProductTypes.FilterableProductProps = {}
  ): Promise<number> {
    const tenantFilteredSelector = this.addTenantFilter(selector)
    return await this.productModuleService.count ?
      await this.productModuleService.count(tenantFilteredSelector) :
      (await this.listAndCount(tenantFilteredSelector))[1]
  }
}