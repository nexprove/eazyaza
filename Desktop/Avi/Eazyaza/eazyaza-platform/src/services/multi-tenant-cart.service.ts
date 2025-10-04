import { Logger, MedusaContainer } from "@medusajs/framework/types"
import { CartCacheService } from "./cart-cache.service"
import { CartCleanupService } from "./cart-cleanup.service"
import {
  CartCreationRequest,
  CartUpdateRequest,
  CartLineItemRequest,
  LineItemUpdateRequest,
  CartResponse,
  CartTotals,
  CartLineItem
} from "../types/cart-validation"

interface CartCreateOptions {
  tenantId: string
  customerId?: string
  sessionId?: string
  regionId?: string
  salesChannelId?: string
  metadata?: Record<string, any>
}

interface CartRetrieveOptions {
  tenantId: string
  expand?: string[]
  fields?: string[]
  useCache?: boolean
}

export class MultiTenantCartService {
  private container: MedusaContainer
  protected logger_: Logger
  private cartCacheService_: CartCacheService
  private cartCleanupService_: CartCleanupService
  private database_: any

  constructor(container: MedusaContainer) {
    this.container = container
    this.logger_ = container.resolve("logger", { allowUnregistered: true }) || ({} as Logger)

    try {
      this.cartCacheService_ = container.resolve("cartCacheService", { allowUnregistered: true })
      this.cartCleanupService_ = container.resolve("cartCleanupService", { allowUnregistered: true })
      this.database_ = container.resolve("database", { allowUnregistered: true })
    } catch {
      // Services not available, will use fallback behavior
    }
  }

  /**
   * Create a new cart for a specific tenant
   */
  async create(options: CartCreateOptions): Promise<CartResponse> {
    try {
      this.logger_?.info(`Creating cart for tenant ${options.tenantId}`)

      // Validate tenant access
      if (!options.tenantId) {
        throw new Error('Tenant ID is required')
      }

      // Ensure either customer_id or session_id is provided
      if (!options.customerId && !options.sessionId) {
        throw new Error('Either customer_id or session_id must be provided')
      }

      // Create cart record
      const cartData = {
        id: this.generateCartId(),
        tenant_id: options.tenantId,
        customer_id: options.customerId,
        session_id: options.sessionId,
        region_id: options.regionId,
        sales_channel_id: options.salesChannelId,
        metadata: options.metadata || {},
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        last_activity_at: new Date().toISOString(),
        is_abandoned: false,
        items: [],
        totals: this.calculateEmptyTotals()
      }

      // Cache the cart if cache service is available
      if (this.cartCacheService_) {
        await this.cartCacheService_.cacheCart(cartData.id, options.tenantId, cartData)
      }

      this.logger_?.info(`Cart ${cartData.id} created successfully for tenant ${options.tenantId}`)

      return this.formatCartResponse(cartData)
    } catch (error) {
      this.logger_?.error(`Failed to create cart for tenant ${options.tenantId}:`, error)
      throw error
    }
  }

  /**
   * Retrieve a cart by ID with tenant isolation
   */
  async retrieve(cartId: string, options: CartRetrieveOptions): Promise<CartResponse | null> {
    try {
      this.logger_?.debug(`Retrieving cart ${cartId} for tenant ${options.tenantId}`)

      // Try cache first if enabled and available
      if (options.useCache !== false && this.cartCacheService_) {
        const cachedCart = await this.cartCacheService_.getCachedCart(cartId, options.tenantId)
        if (cachedCart) {
          this.logger_?.debug(`Cache hit for cart ${cartId}`)
          return this.formatCartResponse(cachedCart)
        }
      }

      // For now, return mock data - in production this would query the database
      const cartData = {
        id: cartId,
        tenant_id: options.tenantId,
        customer_id: null,
        session_id: 'mock-session',
        items: [],
        totals: this.calculateEmptyTotals(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        last_activity_at: new Date().toISOString(),
        is_abandoned: false,
        metadata: {}
      }

      // Cache the result if cache service is available
      if (this.cartCacheService_) {
        await this.cartCacheService_.cacheCart(cartId, options.tenantId, cartData)
      }

      return this.formatCartResponse(cartData)
    } catch (error) {
      this.logger_?.error(`Failed to retrieve cart ${cartId}:`, error)
      throw error
    }
  }

  /**
   * Retrieve customer's active cart
   */
  async retrieveByCustomer(customerId: string, tenantId: string): Promise<CartResponse | null> {
    try {
      // Try cache first if available
      if (this.cartCacheService_) {
        const cachedCart = await this.cartCacheService_.getCustomerCartFromCache(customerId, tenantId)
        if (cachedCart) {
          return this.formatCartResponse(cachedCart)
        }
      }

      this.logger_?.debug(`No active cart found for customer ${customerId} in tenant ${tenantId}`)
      return null
    } catch (error) {
      this.logger_?.error(`Failed to retrieve customer cart:`, error)
      throw error
    }
  }

  /**
   * Retrieve session cart
   */
  async retrieveBySession(sessionId: string, tenantId: string): Promise<CartResponse | null> {
    try {
      // Try cache first if available
      if (this.cartCacheService_) {
        const cachedCart = await this.cartCacheService_.getSessionCartFromCache(sessionId, tenantId)
        if (cachedCart) {
          return this.formatCartResponse(cachedCart)
        }
      }

      this.logger_?.debug(`No active cart found for session ${sessionId} in tenant ${tenantId}`)
      return null
    } catch (error) {
      this.logger_?.error(`Failed to retrieve session cart:`, error)
      throw error
    }
  }

  /**
   * Add line item to cart
   */
  async addLineItem(cartId: string, tenantId: string, lineItemData: CartLineItemRequest): Promise<CartResponse> {
    try {
      this.logger_?.info(`Adding line item to cart ${cartId} for tenant ${tenantId}`)

      // Retrieve current cart
      const cart = await this.retrieve(cartId, { tenantId })
      if (!cart) {
        throw new Error(`Cart ${cartId} not found`)
      }

      // Create new line item
      const lineItem: CartLineItem = {
        id: this.generateLineItemId(),
        cart_id: cartId,
        tenant_id: tenantId,
        title: `Product ${lineItemData.product_id}`, // Would fetch from product service
        product_id: lineItemData.product_id,
        variant_id: lineItemData.variant_id,
        quantity: lineItemData.quantity,
        unit_price: 1000, // Mock price - would fetch from product service
        total: 1000 * lineItemData.quantity,
        original_total: 1000 * lineItemData.quantity,
        metadata: lineItemData.metadata || {}
      }

      // Update cart with new item
      cart.items.push(lineItem)
      cart.totals = this.calculateCartTotals(cart.items)
      cart.updated_at = new Date().toISOString()
      cart.last_activity_at = new Date().toISOString()

      // Update cache if available
      if (this.cartCacheService_) {
        await this.cartCacheService_.updateCartCache(cartId, tenantId, cart)
      }

      this.logger_?.info(`Line item ${lineItem.id} added to cart ${cartId}`)
      return cart
    } catch (error) {
      this.logger_?.error(`Failed to add line item to cart ${cartId}:`, error)
      throw error
    }
  }

  /**
   * Update line item quantity
   */
  async updateLineItem(cartId: string, lineItemId: string, tenantId: string, updateData: LineItemUpdateRequest): Promise<CartResponse> {
    try {
      this.logger_?.info(`Updating line item ${lineItemId} in cart ${cartId}`)

      const cart = await this.retrieve(cartId, { tenantId })
      if (!cart) {
        throw new Error(`Cart ${cartId} not found`)
      }

      const lineItemIndex = cart.items.findIndex(item => item.id === lineItemId)
      if (lineItemIndex === -1) {
        throw new Error(`Line item ${lineItemId} not found in cart`)
      }

      // Update line item
      if (updateData.quantity === 0) {
        // Remove item if quantity is 0
        cart.items.splice(lineItemIndex, 1)
      } else {
        cart.items[lineItemIndex].quantity = updateData.quantity
        cart.items[lineItemIndex].total = cart.items[lineItemIndex].unit_price * updateData.quantity
        cart.items[lineItemIndex].metadata = { ...cart.items[lineItemIndex].metadata, ...updateData.metadata }
      }

      // Recalculate totals
      cart.totals = this.calculateCartTotals(cart.items)
      cart.updated_at = new Date().toISOString()
      cart.last_activity_at = new Date().toISOString()

      // Update cache if available
      if (this.cartCacheService_) {
        await this.cartCacheService_.updateCartCache(cartId, tenantId, cart)
      }

      return cart
    } catch (error) {
      this.logger_?.error(`Failed to update line item ${lineItemId}:`, error)
      throw error
    }
  }

  /**
   * Remove line item from cart
   */
  async removeLineItem(cartId: string, lineItemId: string, tenantId: string): Promise<CartResponse> {
    return this.updateLineItem(cartId, lineItemId, tenantId, { quantity: 0 })
  }

  /**
   * Update cart details
   */
  async update(cartId: string, tenantId: string, updateData: CartUpdateRequest): Promise<CartResponse> {
    try {
      const cart = await this.retrieve(cartId, { tenantId })
      if (!cart) {
        throw new Error(`Cart ${cartId} not found`)
      }

      // Update cart fields
      if (updateData.customer_id !== undefined) cart.customer_id = updateData.customer_id
      if (updateData.session_id !== undefined) cart.session_id = updateData.session_id
      if (updateData.email !== undefined) cart.email = updateData.email
      if (updateData.metadata !== undefined) cart.metadata = { ...cart.metadata, ...updateData.metadata }

      cart.updated_at = new Date().toISOString()
      cart.last_activity_at = new Date().toISOString()

      // Update cache if available
      if (this.cartCacheService_) {
        await this.cartCacheService_.updateCartCache(cartId, tenantId, cart)
      }

      return cart
    } catch (error) {
      this.logger_?.error(`Failed to update cart ${cartId}:`, error)
      throw error
    }
  }

  /**
   * Calculate cart totals
   */
  private calculateCartTotals(items: CartLineItem[]): CartTotals {
    const subtotal = items.reduce((sum, item) => sum + item.total, 0)
    const tax_total = Math.round(subtotal * 0.1) // 10% tax rate
    const shipping_total = subtotal > 5000 ? 0 : 500 // Free shipping over $50
    const discount_total = 0
    const gift_card_total = 0

    return {
      subtotal,
      total: subtotal + tax_total + shipping_total - discount_total - gift_card_total,
      tax_total,
      discount_total,
      shipping_total,
      gift_card_total,
      raw_discount_total: discount_total
    }
  }

  /**
   * Calculate empty cart totals
   */
  private calculateEmptyTotals(): CartTotals {
    return {
      subtotal: 0,
      total: 0,
      tax_total: 0,
      discount_total: 0,
      shipping_total: 0,
      gift_card_total: 0,
      raw_discount_total: 0
    }
  }

  /**
   * Format cart response
   */
  private formatCartResponse(cartData: any): CartResponse {
    return {
      id: cartData.id,
      tenant_id: cartData.tenant_id,
      customer_id: cartData.customer_id,
      session_id: cartData.session_id,
      email: cartData.email,
      items: cartData.items || [],
      totals: cartData.totals,
      region: cartData.region || null,
      created_at: cartData.created_at,
      updated_at: cartData.updated_at,
      last_activity_at: cartData.last_activity_at,
      is_abandoned: cartData.is_abandoned || false,
      metadata: cartData.metadata || {}
    }
  }

  /**
   * Generate unique cart ID
   */
  private generateCartId(): string {
    return `cart_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  /**
   * Generate unique line item ID
   */
  private generateLineItemId(): string {
    return `item_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  /**
   * Delete cart (for cleanup or customer request)
   */
  async delete(cartId: string, tenantId: string): Promise<void> {
    try {
      // Invalidate cache if available
      if (this.cartCacheService_) {
        await this.cartCacheService_.invalidateCart(cartId, tenantId)
      }

      this.logger_?.info(`Cart ${cartId} deleted for tenant ${tenantId}`)
    } catch (error) {
      this.logger_?.error(`Failed to delete cart ${cartId}:`, error)
      throw error
    }
  }

  /**
   * Get cart statistics for tenant
   */
  async getCartStats(tenantId: string): Promise<{
    totalCarts: number
    activeCarts: number
    abandonedCarts: number
    averageCartValue: number
  }> {
    try {
      // In production, this would query the database for real stats
      return {
        totalCarts: 0,
        activeCarts: 0,
        abandonedCarts: 0,
        averageCartValue: 0
      }
    } catch (error) {
      this.logger_?.error(`Failed to get cart stats for tenant ${tenantId}:`, error)
      throw error
    }
  }
}