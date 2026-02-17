import { useState, useEffect } from 'react';
import { Alert, Platform } from 'react-native';

// Mock types to match native interface
export interface PurchasesPackage {
  identifier: string;
  packageType: string;
  product: {
    identifier: string;
    description: string;
    title: string;
    price: number;
    priceString: string;
    currencyCode: string;
  };
  offeringIdentifier: string;
}

export interface CustomerInfo {
  entitlements: {
    active: Record<string, unknown>;
    all: Record<string, unknown>;
  };
  activeSubscriptions: string[];
  allPurchasedProductIdentifiers: string[];
  latestExpirationDate: string | null;
  firstSeen: string;
  originalAppUserId: string;
  requestDate: string;
  originalApplicationVersion: string | null;
  originalPurchaseDate: string | null;
  managementURL: string | null;
}

export const useRevenueCat = () => {
  const [currentOffering, setCurrentOffering] = useState<PurchasesPackage[]>([]);
  const [customerInfo] = useState<CustomerInfo | null>(null);
  const [isLoaded, setIsLoaded] = useState(true);

  useEffect(() => {
    // Web mock initialization
    setIsLoaded(true);
    setCurrentOffering([]);
  }, []);

  const purchasePackage = async (pack: PurchasesPackage) => {
    console.log("Web Mock: Purchase package", pack.identifier);
    // Simulate successful purchase for testing
    return {
      entitlements: {
        active: {
          "core_subscriber": { identifier: "core_subscriber", isActive: true },
          "pulse_pro": { identifier: "pulse_pro", isActive: true }
        },
        all: {}
      },
      activeSubscriptions: [],
      allPurchasedProductIdentifiers: [],
      latestExpirationDate: null,
      firstSeen: new Date().toISOString(),
      originalAppUserId: "web-mock-user",
      requestDate: new Date().toISOString(),
      originalApplicationVersion: "1.0",
      originalPurchaseDate: new Date().toISOString(),
      managementURL: null
    } as CustomerInfo;
  };

  const restorePurchases = async () => {
    console.log("Web Mock: Restore purchases");
    if (Platform.OS !== "web") {
      Alert.alert("Success", "Purchases restored! (Web Mock)");
    }
    return {
      entitlements: { active: {}, all: {} },
      activeSubscriptions: [],
      allPurchasedProductIdentifiers: [],
      latestExpirationDate: null,
      firstSeen: new Date().toISOString(),
      originalAppUserId: "web-mock-user",
      requestDate: new Date().toISOString(),
      originalApplicationVersion: "1.0",
      originalPurchaseDate: new Date().toISOString(),
      managementURL: null
    } as CustomerInfo;
  };

  const isSubscribed = false; // Default to false on web for now

  return {
    currentOffering,
    customerInfo,
    isLoaded,
    purchasePackage,
    restorePurchases,
    isSubscribed,
  };
};
