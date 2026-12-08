"use client";

import { useEffect } from "react";
import { useCart } from "./CartContext";

export function ClearCart() {
  const { clear } = useCart();
  useEffect(() => clear(), [clear]);
  return null;
}
