import { Pool } from 'pg';
import { config } from '../config';
import { Order, OrderStatus, OrderType, DexType } from '../models/Order';

let pool: Pool | null = null;

export const getPostgresPool = (): Pool => {
  if (!pool) {
    pool = new Pool({
      host: config.postgres.host,
      port: config.postgres.port,
      database: config.postgres.database,
      user: config.postgres.user,
      password: config.postgres.password,
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    });

    pool.on('error', (err) => {
      console.error('PostgreSQL Pool Error:', err);
    });

    pool.on('connect', () => {
      console.log('✅ PostgreSQL connected successfully');
    });
  }

  return pool;
};

export const initializeDatabase = async (): Promise<void> => {
  const client = await getPostgresPool().connect();
  
  try {
    // Create orders table
    await client.query(`
      CREATE TABLE IF NOT EXISTS orders (
        id SERIAL PRIMARY KEY,
        uuid VARCHAR(255) UNIQUE,
        type VARCHAR(50) NOT NULL,
        status VARCHAR(50) NOT NULL,
        token_in VARCHAR(255) NOT NULL,
        token_out VARCHAR(255) NOT NULL,
        amount_in DECIMAL NOT NULL,
        slippage DECIMAL NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
        executed_price DECIMAL,
        executed_amount DECIMAL,
        tx_hash VARCHAR(255),
        dex VARCHAR(50),
        error TEXT,
        retry_count INTEGER DEFAULT 0
      );
    `);

    // Create index on status for querying active orders
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
    `);

    // Create index on created_at for time-based queries
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);
    `);

    console.log('✅ Database tables initialized successfully');
  } catch (error) {
    console.error('Error initializing database:', error);
    throw error;
  } finally {
    client.release();
  }
};

export const saveOrder = async (order: Order): Promise<void> => {
  const client = await getPostgresPool().connect();
  
  try {
    const result = await client.query(
      `INSERT INTO orders (
        uuid, type, status, token_in, token_out, amount_in, slippage,
        created_at, updated_at, executed_price, executed_amount,
        tx_hash, dex, error, retry_count
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
      RETURNING id`,
      [
        order.uuid,
        order.type,
        order.status,
        order.tokenIn,
        order.tokenOut,
        order.amountIn,
        order.slippage,
        order.createdAt,
        order.updatedAt,
        order.executedPrice || null,
        order.executedAmount || null,
        order.txHash || null,
        order.dex || null,
        order.error || null,
        order.retryCount || 0,
      ]
    );
    
    // Update order with auto-generated ID
    order.id = result.rows[0].id;
  } finally {
    client.release();
  }
};

export const updateOrder = async (order: Partial<Order> & { id: number }): Promise<void> => {
  const client = await getPostgresPool().connect();
  
  try {
    const fields: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (order.status !== undefined) {
      fields.push(`status = $${paramIndex++}`);
      values.push(order.status);
    }
    if (order.executedPrice !== undefined) {
      fields.push(`executed_price = $${paramIndex++}`);
      values.push(order.executedPrice);
    }
    if (order.executedAmount !== undefined) {
      fields.push(`executed_amount = $${paramIndex++}`);
      values.push(order.executedAmount);
    }
    if (order.txHash !== undefined) {
      fields.push(`tx_hash = $${paramIndex++}`);
      values.push(order.txHash);
    }
    if (order.dex !== undefined) {
      fields.push(`dex = $${paramIndex++}`);
      values.push(order.dex);
    }
    if (order.error !== undefined) {
      fields.push(`error = $${paramIndex++}`);
      values.push(order.error);
    }
    if (order.retryCount !== undefined) {
      fields.push(`retry_count = $${paramIndex++}`);
      values.push(order.retryCount);
    }

    fields.push(`updated_at = $${paramIndex++}`);
    values.push(new Date());

    values.push(order.id);

    await client.query(
      `UPDATE orders SET ${fields.join(', ')} WHERE id = $${paramIndex}`,
      values
    );
  } finally {
    client.release();
  }
};

export const getOrderById = async (orderId: number): Promise<Order | null> => {
  const client = await getPostgresPool().connect();
  
  try {
    const result = await client.query(
      'SELECT * FROM orders WHERE id = $1',
      [orderId]
    );

    if (result.rows.length === 0) {
      return null;
    }

    const row = result.rows[0];
    return {
      id: row.id,
      uuid: row.uuid,
      type: row.type as OrderType,
      status: row.status as OrderStatus,
      tokenIn: row.token_in,
      tokenOut: row.token_out,
      amountIn: parseFloat(row.amount_in),
      slippage: parseFloat(row.slippage),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      executedPrice: row.executed_price ? parseFloat(row.executed_price) : undefined,
      executedAmount: row.executed_amount ? parseFloat(row.executed_amount) : undefined,
      txHash: row.tx_hash || undefined,
      dex: row.dex as DexType || undefined,
      error: row.error || undefined,
      retryCount: row.retry_count || 0,
    };
  } finally {
    client.release();
  }
};

export const closePostgres = async (): Promise<void> => {
  if (pool) {
    await pool.end();
    pool = null;
  }
};

export default getPostgresPool;
