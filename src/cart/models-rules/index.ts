import { CartItemEntity } from '../entities/cart-item.entity';

export function calculateCartTotal(items: CartItemEntity[]): number {
  return items.length
    ? items.reduce((acc: number, { price, count }: CartItemEntity) => {
        return (acc += Number(price) * count);
      }, 0)
    : 0;
}