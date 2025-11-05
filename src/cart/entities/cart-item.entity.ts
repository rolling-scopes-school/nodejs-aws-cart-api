import { Entity, PrimaryColumn, Column, ManyToOne, JoinColumn } from 'typeorm';
import { CartEntity } from './cart.entity';

@Entity('cart_items')
export class CartItemEntity {
  @PrimaryColumn({ type: 'uuid' })
  cart_id: string;

  @PrimaryColumn({ type: 'varchar' })
  product_id: string;

  @Column({ type: 'int', nullable: false })
  count: number;

  // Store product details as JSON for denormalization (since products are in a different service)
  @Column({ type: 'jsonb', nullable: true })
  product_details: {
    title?: string;
    description?: string;
    price?: number;
  };

  @ManyToOne(() => CartEntity, (cart) => cart.items, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'cart_id' })
  cart: CartEntity;
}
