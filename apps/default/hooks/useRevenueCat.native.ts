import { useEffect, useState } from 'react';
import { Platform, Alert } from 'react-native';
import Purchases, { PurchasesPackage, CustomerInfo, LOG_LEVEL } from 'react-native-purchases';

const APIKeys = {
  apple: process.env.EXPO_PUBLIC_REVENUECAT_APPLE_KEY || "appl_placeholder",
  google: process.env.EXPO_PUBLIC_REVENUECAT_GOOGLE_KEY || "goog_placeholder",
};

export const useRevenueCat = () => {
  const [currentOffering, setCurrentOffering] = useState<PurchasesPackage[]>([]);
  const [customerInfo, setCustomerInfo] = useState<CustomerInfo | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const init = async () => {
      try {
        Purchases.setLogLevel(LOG_LEVEL.DEBUG);

        if (Platform.OS === 'ios') {
          await Purchases.configure({ apiKey: APIKeys.apple });
        } else if (Platform.OS === 'android') {
          await Purchases.configure({ apiKey: APIKeys.google });
        }

        const info = await Purchases.getCustomerInfo();
        setCustomerInfo(info);
        await loadOfferings();
      } catch (e) {
        console.error("RevenueCat init error:", e);
      } finally {
        setIsLoaded(true);
      }
    };

    init();
  }, []);

  const loadOfferings = async () => {
    try {
      const offerings = await Purchases.getOfferings();
      if (offerings.current && offerings.current.availablePackages.length !== 0) {
        setCurrentOffering(offerings.current.availablePackages);
      }
    } catch (e) {
      console.error("Error loading offerings:", e);
    }
  };

  const purchasePackage = async (pack: PurchasesPackage) => {
    try {
      const { customerInfo } = await Purchases.purchasePackage(pack);
      setCustomerInfo(customerInfo);
      return customerInfo;
    } catch (e) {
      const error = e as { userCancelled: boolean; message: string };
      if (!error.userCancelled) {
        Alert.alert("Purchase Error", error.message);
      }
      throw e;
    }
  };

  const restorePurchases = async () => {
    try {
      const info = await Purchases.restorePurchases();
      setCustomerInfo(info);
      Alert.alert("Success", "Purchases restored!");
      return info;
    } catch (e) {
      const error = e as { message: string };
      Alert.alert("Error", "Failed to restore purchases: " + error.message);
    }
  };

  const isSubscribed = 
    customerInfo?.entitlements.active["core_subscriber"] !== undefined || 
    customerInfo?.entitlements.active["pulse_pro"] !== undefined;

  return {
    currentOffering,
    customerInfo,
    isLoaded,
    purchasePackage,
    restorePurchases,
    isSubscribed,
  };
};
