import { Migration } from '@mikro-orm/migrations'

export class Migration20251001_AddCartTenantIsolation extends Migration {
  async up(): Promise<void> {
    // Add tenant_id to cart table for multi-tenant isolation
    this.addSql(`
      ALTER TABLE cart
      ADD COLUMN tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE;
    `)

    // Add tenant_id to line_item table for multi-tenant isolation
    this.addSql(`
      ALTER TABLE line_item
      ADD COLUMN tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE;
    `)

    // Add indexes for performance optimization
    this.addSql(`
      CREATE INDEX CONCURRENTLY idx_cart_tenant_id ON cart(tenant_id);
    `)

    this.addSql(`
      CREATE INDEX CONCURRENTLY idx_cart_tenant_customer ON cart(tenant_id, customer_id);
    `)

    this.addSql(`
      CREATE INDEX CONCURRENTLY idx_cart_tenant_session ON cart(tenant_id, session_id);
    `)

    this.addSql(`
      CREATE INDEX CONCURRENTLY idx_line_item_tenant_id ON line_item(tenant_id);
    `)

    this.addSql(`
      CREATE INDEX CONCURRENTLY idx_line_item_tenant_cart ON line_item(tenant_id, cart_id);
    `)

    // Add constraint to ensure cart always has tenant_id
    this.addSql(`
      ALTER TABLE cart
      ADD CONSTRAINT cart_tenant_check
      CHECK (tenant_id IS NOT NULL);
    `)

    // Add constraint to ensure line_item always has tenant_id
    this.addSql(`
      ALTER TABLE line_item
      ADD CONSTRAINT line_item_tenant_check
      CHECK (tenant_id IS NOT NULL);
    `)

    // Add cart abandonment tracking fields
    this.addSql(`
      ALTER TABLE cart
      ADD COLUMN last_activity_at TIMESTAMP DEFAULT NOW(),
      ADD COLUMN is_abandoned BOOLEAN DEFAULT FALSE,
      ADD COLUMN abandonment_notified_at TIMESTAMP;
    `)

    // Create index for cart cleanup queries
    this.addSql(`
      CREATE INDEX CONCURRENTLY idx_cart_abandonment
      ON cart(tenant_id, last_activity_at, is_abandoned);
    `)

    // Update existing carts to have a default tenant (if any exist)
    // Note: This should be customized based on your existing data
    this.addSql(`
      UPDATE cart
      SET tenant_id = (SELECT id FROM tenants LIMIT 1)
      WHERE tenant_id IS NULL;
    `)

    // Update existing line_items to have matching tenant_id from their cart
    this.addSql(`
      UPDATE line_item
      SET tenant_id = c.tenant_id
      FROM cart c
      WHERE line_item.cart_id = c.id
      AND line_item.tenant_id IS NULL;
    `)
  }

  async down(): Promise<void> {
    // Remove indexes
    this.addSql(`DROP INDEX CONCURRENTLY IF EXISTS idx_cart_abandonment;`)
    this.addSql(`DROP INDEX CONCURRENTLY IF EXISTS idx_line_item_tenant_cart;`)
    this.addSql(`DROP INDEX CONCURRENTLY IF EXISTS idx_line_item_tenant_id;`)
    this.addSql(`DROP INDEX CONCURRENTLY IF EXISTS idx_cart_tenant_session;`)
    this.addSql(`DROP INDEX CONCURRENTLY IF EXISTS idx_cart_tenant_customer;`)
    this.addSql(`DROP INDEX CONCURRENTLY IF EXISTS idx_cart_tenant_id;`)

    // Remove constraints
    this.addSql(`ALTER TABLE line_item DROP CONSTRAINT IF EXISTS line_item_tenant_check;`)
    this.addSql(`ALTER TABLE cart DROP CONSTRAINT IF EXISTS cart_tenant_check;`)

    // Remove columns
    this.addSql(`ALTER TABLE cart DROP COLUMN IF EXISTS abandonment_notified_at;`)
    this.addSql(`ALTER TABLE cart DROP COLUMN IF EXISTS is_abandoned;`)
    this.addSql(`ALTER TABLE cart DROP COLUMN IF EXISTS last_activity_at;`)
    this.addSql(`ALTER TABLE line_item DROP COLUMN IF EXISTS tenant_id;`)
    this.addSql(`ALTER TABLE cart DROP COLUMN IF EXISTS tenant_id;`)
  }
}