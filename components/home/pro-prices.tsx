"use client"

import { createContext, useContext, type ReactNode } from "react"
import { toProPrices, type ProPrices } from "@/lib/pro-prices"

const Ctx = createContext<ProPrices>(toProPrices(null))

export function ProPricesProvider({ value, children }: { value: ProPrices; children: ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

/** Prix Premium en francs CFA et en dollars, tenus à jour depuis ArtiVisio Pro. */
export const useProPrices = () => useContext(Ctx)
