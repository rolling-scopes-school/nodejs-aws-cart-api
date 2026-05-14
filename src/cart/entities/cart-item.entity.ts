import { Entity, Column, ManyToOne, JoinColumn, PrimaryColumn } from 'typeorm';
import { CartEntity } from './cart.entity';

export type ProductData = {
  id: string;
  title: string;
  description: string;
  price: number;
};

@Entity('cart_items')
export class CartItemEntity {
  @PrimaryColumn({ name: 'cart_id', type: 'uuid' })
  cart_id!: string;

  @PrimaryColumn({ type: 'varchar' })
  product_id!: string;

  @Column({ type: 'int' })
  count!: number;

  @Column({ type: 'simple-json', nullable: true })
  product_data!: ProductData | null;

  @ManyToOne(() => CartEntity, (cart) => cart.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'cart_id' })
  cart!: CartEntity;
}
