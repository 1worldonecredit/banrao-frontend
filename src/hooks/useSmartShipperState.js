import { useState, useEffect, useCallback } from "react";

const API_BASE = import.meta.env.VITE_API_URL || "https://api.banrao.life";

export default function useSmartShipperState(accountId) {
  const [profileState, setProfileState] = useState(null);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!accountId) {
      setProfileState(null);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(
        `${API_BASE}/api/shipper/my-profile?account_id=${encodeURIComponent(accountId)}`
      );
      const json = await res.json();
      if (json.success) {
        setProfileState(json);
      }
    } catch {
      // ignore network error
    } finally {
      setLoading(false);
    }
  }, [accountId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const roles = Array.isArray(profileState?.business_roles) ? profileState.business_roles : [];
  const hasFoodDelivery = roles.includes("FOOD_DELIVERY");
  const hasPassenger = roles.includes("PASSENGER");
  const hasFreight = roles.includes("FREIGHT_MOVING");
  const hasShopOwner = roles.includes("SHOP_OWNER");
  const hasHotelOwner = roles.includes("HOTEL_OWNER");

  const mustPayBeforeUse = Boolean(profileState?.subscription?.must_pay_before_use);
  const isShipperExpired = Boolean(profileState?.subscription?.is_expired);

  return {
    loading,
    profileState,
    refresh,
    roles,
    hasFoodDelivery,
    hasPassenger,
    hasFreight,
    hasShopOwner,
    hasHotelOwner,
    mustPayBeforeUse,
    isShipperExpired,
  };
}