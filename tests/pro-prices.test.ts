import { describe, expect, it } from "vitest"
import { toProPrices } from "@/lib/pro-prices"

const plain = (v: unknown) => JSON.parse(JSON.stringify(toProPrices(v)).replace(/[\u00a0\u202f]/g, " "))

describe("prix d'ArtiVisio Pro", () => {
  it("reprend les prix et le cours du catalogue", () => {
    expect(plain({ premium: { monthXof: 2950, yearXof: 28320 }, xofPerUsd: 590 })).toEqual({ month: "2 950 FCFA", year: "28 320 FCFA", usdMonth: "≈ 5,00 $ US", usdYear: "≈ 48,00 $ US" })
  })
  it("catalogue absent ou invraisemblable : tarifs validés, sans dollars", () => {
    const repli = { month: "2 500 FCFA", year: "24 000 FCFA", usdMonth: null, usdYear: null }
    for (const v of [null, {}, "erreur", { premium: null }, { premium: { monthXof: -1, yearXof: "x" }, xofPerUsd: 0 }]) expect(plain(v)).toEqual(repli)
  })
})
