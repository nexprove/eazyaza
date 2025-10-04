import { Logger } from "@medusajs/framework/types"

interface CachedCart {
  id: string
  tenant_id: string
  customer_id?: string
  session_id?: string
  items: any[]
  totals: any
  updated_at: string
  expires_at: string
}

interface CartCacheOptions {
  ttl?: number // Time to live in seconds
  skipCache?: boolean
  invalidateRelated?: boolean
}

export class CartCacheService {
  protected logger_: Logger
  private cache_: Map<string, CachedCart> = new Map() // In-memory cache (replace with Redis in production)
  private readonly DEFAULT_TTL = 1800 // 30 minutes
  private readonly MAX_CACHE_SIZE = 10000 // Prevent memory leaks

  constructor() {
    this.logger_ = {} as Logger // Will be injected by Medusa

    // Cleanup expired entries every 5 minutes
    setInterval(() => {
      this.cleanupExpiredEntries()
    }, 300000)
  }

  /**
   * Generate cache key for cart
   */
  private generateCacheKey(cartId: string, tenantId: string): string {
    return `cart:${tenantId}:${cartId}`
  }

  /**
   * Generate cache key for customer carts
   */
  private generateCustomerCacheKey(customerId: string, tenantId: string): string {
    return `customer_carts:${tenantId}:${customerId}`
  }

  /**
   * Generate cache key for session carts
   */
  private generateSessionCacheKey(sessionId: string, tenantId: string): string {
    return `session_carts:${tenantId}:${sessionId}`
  }

  /**
   * Cache a cart with automatic expiration
   */
  async cacheCart(
    cartId: string,
    tenantId: string,
    cartData: any,
    options: CartCacheOptions = {}
  ): Promise<void> {
    try {
      const ttl = options.ttl || this.DEFAULT_TTL
      const cacheKey = this.generateCacheKey(cartId, tenantId)
      const expiresAt = new Date(Date.now() + (ttl * 1000)).toISOString()

      const cachedCart: CachedCart = {
        id: cartId,
        tenant_id: tenantId,
        customer_id: cartData.customer_id,
        session_id: cartData.session_id,
        items: cartData.items || [],
        totals: cartData.totals || {},
        updated_at: new Date().toISOString(),
        expires_at: expiresAt
      }

      // Check cache size limit
      if (this.cache_.size >= this.MAX_CACHE_SIZE) {
        this.evictOldestEntries(Math.floor(this.MAX_CACHE_SIZE * 0.1)) // Remove 10% of entries
      }

      this.cache_.set(cacheKey, cachedCart)

      // Cache customer cart reference if customer_id exists
      if (cartData.customer_id) {
        const customerKey = this.generateCustomerCacheKey(cartData.customer_id, tenantId)
        this.cache_.set(`${customerKey}:ref`, {
          ...cachedCart,
          id: cartId // Reference to the actual cart
        })
      }

      // Cache session cart reference if session_id exists
      if (cartData.session_id) {
        const sessionKey = this.generateSessionCacheKey(cartData.session_id, tenantId)
        this.cache_.set(`${sessionKey}:ref`, {
          ...cachedCart,
          id: cartId // Reference to the actual cart
        })
      }

      this.logger_?.debug(`Cached cart ${cartId} for tenant ${tenantId}`)
    } catch (error) {
      this.logger_?.error(`Failed to cache cart ${cartId}:`, error)
      // Don't throw - caching failure shouldn't break the application
    }
  }

  /**
   * Retrieve cached cart
   */
  async getCachedCart(cartId: string, tenantId: string): Promise<CachedCart | null> {
    try {
      const cacheKey = this.generateCacheKey(cartId, tenantId)
      const cachedCart = this.cache_.get(cacheKey)

      if (!cachedCart) {
        return null
      }

      // Check if cache entry has expired
      if (new Date(cachedCart.expires_at) < new Date()) {
        this.cache_.delete(cacheKey)
        this.logger_?.debug(`Expired cache entry removed for cart ${cartId}`)
        return null
      }

      this.logger_?.debug(`Cache hit for cart ${cartId}`)
      return cachedCart
    } catch (error) {
      this.logger_?.error(`Failed to retrieve cached cart ${cartId}:`, error)
      return null
    }
  }

  /**
   * Get customer's active cart from cache
   */
  async getCustomerCartFromCache(customerId: string, tenantId: string): Promise<CachedCart | null> {
    try {
      const customerKey = this.generateCustomerCacheKey(customerId, tenantId)
      const cartRef = this.cache_.get(`${customerKey}:ref`)

      if (!cartRef) {
        return null
      }

      return await this.getCachedCart(cartRef.id, tenantId)
    } catch (error) {
      this.logger_?.error(`Failed to retrieve customer cart from cache:`, error)
      return null
    }
  }

  /**
   * Get session cart from cache
   */
  async getSessionCartFromCache(sessionId: string, tenantId: string): Promise<CachedCart | null> {
    try {
      const sessionKey = this.generateSessionCacheKey(sessionId, tenantId)
      const cartRef = this.cache_.get(`${sessionKey}:ref`)

      if (!cartRef) {
        return null
      }

      return await this.getCachedCart(cartRef.id, tenantId)
    } catch (error) {
      this.logger_?.error(`Failed to retrieve session cart from cache:`, error)
      return null
    }
  }

  /**
   * Invalidate cart cache
   */
  async invalidateCart(cartId: string, tenantId: string): Promise<void> {
    try {
      const cacheKey = this.generateCacheKey(cartId, tenantId)
      const cachedCart = this.cache_.get(cacheKey)

      // Remove main cache entry
      this.cache_.delete(cacheKey)

      // Remove customer reference if exists
      if (cachedCart?.customer_id) {
        const customerKey = this.generateCustomerCacheKey(cachedCart.customer_id, tenantId)
        this.cache_.delete(`${customerKey}:ref`)
      }

      // Remove session reference if exists
      if (cachedCart?.session_id) {
        const sessionKey = this.generateSessionCacheKey(cachedCart.session_id, tenantId)
        this.cache_.delete(`${sessionKey}:ref`)
      }

      this.logger_?.debug(`Invalidated cache for cart ${cartId}`)
    } catch (error) {
      this.logger_?.error(`Failed to invalidate cart cache:`, error)
    }
  }

  /**
   * Invalidate all carts for a tenant
   */
  async invalidateTenantCarts(tenantId: string): Promise<void> {
    try {
      const keysToDelete: string[] = []

      for (const [key, value] of this.cache_.entries()) {
        if (value.tenant_id === tenantId) {
          keysToDelete.push(key)
        }
      }

      keysToDelete.forEach(key => this.cache_.delete(key))

      this.logger_?.debug(`Invalidated ${keysToDelete.length} cart cache entries for tenant ${tenantId}`)
    } catch (error) {
      this.logger_?.error(`Failed to invalidate tenant cart cache:`, error)
    }
  }

  /**
   * Update cart cache with new data
   */
  async updateCartCache(
    cartId: string,
    tenantId: string,
    updateData: Partial<any>,
    options: CartCacheOptions = {}
  ): Promise<void> {
    try {
      const cachedCart = await this.getCachedCart(cartId, tenantId)

      if (cachedCart) {
        const updatedCart = {
          ...cachedCart,
          ...updateData,
          updated_at: new Date().toISOString()
        }

        await this.cacheCart(cartId, tenantId, updatedCart, options)
      }
    } catch (error) {
      this.logger_?.error(`Failed to update cart cache:`, error)
    }
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): {
    size: number
    maxSize: number
    hitRate?: number
    memoryUsage?: string
  } {
    return {
      size: this.cache_.size,
      maxSize: this.MAX_CACHE_SIZE,
      // Additional stats would be tracked in production Redis implementation
    }
  }

  /**
   * Clean up expired cache entries
   */
  private cleanupExpiredEntries(): void {
    try {
      const now = new Date()
      const keysToDelete: string[] = []

      for (const [key, value] of this.cache_.entries()) {
        if (new Date(value.expires_at) < now) {
          keysToDelete.push(key)
        }
      }

      keysToDelete.forEach(key => this.cache_.delete(key))

      if (keysToDelete.length > 0) {
        this.logger_?.debug(`Cleaned up ${keysToDelete.length} expired cart cache entries`)
      }
    } catch (error) {
      this.logger_?.error(`Failed to cleanup expired cache entries:`, error)
    }
  }

  /**
   * Evict oldest entries when cache is full
   */
  private evictOldestEntries(count: number): void {
    try {
      const entries = Array.from(this.cache_.entries())
      entries.sort((a, b) =>
        new Date(a[1].updated_at).getTime() - new Date(b[1].updated_at).getTime()
      )

      for (let i = 0; i < count && i < entries.length; i++) {
        this.cache_.delete(entries[i][0])
      }

      this.logger_?.debug(`Evicted ${count} oldest cart cache entries`)
    } catch (error) {
      this.logger_?.error(`Failed to evict cache entries:`, error)
    }
  }

  /**
   * Clear all cache (for testing or emergency)
   */
  async clearAllCache(): Promise<void> {
    this.cache_.clear()
    this.logger_?.warn(`All cart cache cleared`)
  }
}