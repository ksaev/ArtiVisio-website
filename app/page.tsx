"use client"

import { MotionConfig } from "framer-motion"
import HomeHero from "@/components/home/hero"
import ProPoster from "@/components/home/pro-poster"
import ProAnnouncement from "@/components/home/pro-announcement"
import Problem from "@/components/home/problem"
import PrestationsDossier from "@/components/home/prestations-dossier"
import Showcase from "@/components/home/showcase"
import Voices from "@/components/home/voices"
import LatestOffers from "@/components/home/latest-offers"
import OrderSteps from "@/components/home/order-steps"

// Accueil « Le dossier » (voir docs/STRATEGIE-SITE.md) :
// à qui (hero) → affiche ArtiVisio Pro → le problème → les prestations à commander → les preuves (réalisations,
// témoignages) → les offres réelles → comment commander. Une seule section sombre.
export default function HomePage() {
  return (
    <MotionConfig reducedMotion="user">
      <HomeHero />
      <ProPoster />
      <Problem />
      <PrestationsDossier />
      <Showcase />
      <Voices />
      <LatestOffers />
      <OrderSteps />
      <ProAnnouncement />
    </MotionConfig>
  )
}
