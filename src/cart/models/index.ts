import { CartStatuses } from '../entities/cart.entity';

export { CartStatuses } from '../entities/cart.entity';

export type Product = {
  id: string;
  title: string;
  description: string;
  price: number;
};

export type CartItem = {
  product: Product;
  count: number;
};

export type Cart = {
  id: string;
  user_id: string;
  created_at: Date;
  updated_at: Date;
  status: CartStatuses;
  items: CartItem[];
};