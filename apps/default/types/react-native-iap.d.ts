declare module 'react-native-iap' {
  export interface Product {
    productId: string;
    price: string;
    currency: string;
    title: string;
    description: string;
    localizedPrice: string;
  }

  export interface Purchase {
    productId: string;
    transactionId: string;
    transactionDate: number;
    transactionReceipt: string;
  }

  export function initConnection(): Promise<boolean>;
  export function endConnection(): Promise<void>;
  export function getProducts(args: { skus: string[] }): Promise<Product[]>;
  export function requestPurchase(args: { sku: string }): Promise<Purchase>;
  export function finishTransaction(args: { purchase: Purchase; isConsumable?: boolean }): Promise<void>;
}
