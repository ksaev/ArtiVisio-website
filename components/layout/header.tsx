"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Menu, X, Globe, Users, ChevronDown, ChevronUp, LogIn } from "lucide-react";
import { PRO_URL, WHATSAPP_COMMUNITY_URL } from "@/lib/site";
import { PRESTATIONS } from "@/lib/prestations";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/language-context";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Image from "next/image";
import ProBanner from "./pro-banner";
import SeoHead from "@/components/seoHead";

export default function Header() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isHomeDropdownOpen, setIsHomeDropdownOpen] = useState(false);
  const [isServicesDropdownOpen, setIsServicesDropdownOpen] = useState(false);

  const { language, setLanguage, t } = useLanguage();
  const pathname = usePathname();
  const router = useRouter();

  const homeSections = [
    { id: "prestations", name: "Nos prestations" },
    { id: "realisations", name: "Nos réalisations" },
    { id: "temoignages", name: "Témoignages" },
    { id: "commander", name: "Comment commander" },
  ];

  // Les cinq prestations ArtiVisio (lib/prestations.ts) ; les services KSTA GROUP n'y figurent plus.
  const servicesSections = PRESTATIONS.map((p) => ({ id: p.slug, name: p.title }));

  const navItems = [
    { name: "Réalisations", href: "/realisations" },
    { name: t("nav.jobs"), href: "/offres-emploi" },
    { name: "Recruteurs", href: "/recruteurs" },
    { name: t("nav.contact"), href: "/contact" },
  ];

  const handleScroll = (id: string) => {
    const section = document.getElementById(id);
    if (section) {
      section.scrollIntoView({ behavior: "smooth" });
      setTimeout(() => setIsMobileMenuOpen(false), 300);
    }
  };

  const handleHomeClick = () => {
    if (pathname === "/") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      router.push("/");
      setTimeout(() => window.scrollTo({ top: 0, behavior: "smooth" }), 300);
    }
    setIsMobileMenuOpen(false);
    setIsHomeDropdownOpen(false);
  };

  const handleServicesClick = () => {
    if (pathname === "/services") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      router.push("/services");
      setTimeout(() => window.scrollTo({ top: 0, behavior: "smooth" }), 300);
    }
    setIsMobileMenuOpen(false);
    setIsServicesDropdownOpen(false);
  };

  const handleHomeSectionClick = (id: string) => {
    if (pathname === "/") {
      handleScroll(id);
    } else {
      router.push("/");
      setTimeout(() => handleScroll(id), 300);
    }
    setIsHomeDropdownOpen(false);
  };

  const handleServicesSectionClick = (id: string) => {
    if (pathname === "/services") {
      handleScroll(id);
    } else {
      router.push("/services");
      setTimeout(() => handleScroll(id), 300);
    }
    setIsServicesDropdownOpen(false);
  };

  useEffect(() => {
    const handleScrollEvent = () => setIsScrolled(window.scrollY > 50);
    window.addEventListener("scroll", handleScrollEvent);
    return () => window.removeEventListener("scroll", handleScrollEvent);
  }, []);

  return (
    <>
      <SeoHead
        title="ArtiVisio - Création & Coaching Digital"
        description="Solutions modernes de création de sites, coaching digital et design professionnel."
        url="https://artivisio.com"
        image="/arti.webp"
      />

      <motion.header
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          isScrolled
            ? "bg-white/90 dark:bg-stone-950/90 backdrop-blur-md shadow-lg border-b border-amber-200/50 dark:border-amber-900/40"
            : "bg-transparent"
        }`}
        initial={{ y: -100 }}
        animate={{ y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <ProBanner />
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 lg:h-20">
            {/* 🔸 Logo */}
            <Link href="/">
              <motion.div
                className="flex items-center space-x-2 cursor-pointer"
                whileHover={{ scale: 1.05 }}
                transition={{ type: "spring", stiffness: 400, damping: 10 }}
                onClick={handleHomeClick}
              >
                <div className="w-10 h-10 bg-[#fdf8f4] border border-[#d6bfae] rounded-lg flex items-center justify-center shadow-md shadow-[#bfa07a]/20 transition-transform duration-200 hover:scale-105">
                  <Image src="/arti.webp" alt="Logo" width={100} height={100} loading="lazy" />
                </div>
                <span className="text-2xl font-bold bg-gradient-to-r from-amber-700 to-amber-900 bg-clip-text text-transparent">
                  ArtiVisio
                </span>
              </motion.div>
            </Link>

            {/* 🔸 Menu Desktop */}
            <nav className="hidden lg:flex items-center space-x-4 xl:space-x-6 2xl:space-x-8 mx-4 whitespace-nowrap">
              {/* Accueil avec dropdown */}
              <div
                className="relative"
                onMouseEnter={() => setIsHomeDropdownOpen(true)}
                onMouseLeave={() => setIsHomeDropdownOpen(false)}
              >
                <button
                  className="font-medium text-gray-700 dark:text-gray-200 hover:text-amber-700 flex items-center"
                  onClick={handleHomeClick}
                >
                  {t("nav.home")}
                  <ChevronDown className="ml-1 w-4 h-4" />
                </button>
                {isHomeDropdownOpen && (
                  <div className="absolute mt-0 w-56 bg-white dark:bg-stone-900 shadow-lg rounded-md z-50 border border-amber-100 dark:border-amber-900/40">
                    {homeSections.map((section) => (
                      <button
                        type="button"
                        key={section.id}
                        onClick={() => handleHomeSectionClick(section.id)}
                        className="block w-full text-left cursor-pointer px-4 py-2 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-gray-700 dark:text-gray-200 text-sm"
                      >
                        {section.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Services avec dropdown */}
              <div
                className="relative"
                onMouseEnter={() => setIsServicesDropdownOpen(true)}
                onMouseLeave={() => setIsServicesDropdownOpen(false)}
              >
                <button
                  className="font-medium text-gray-700 dark:text-gray-200 hover:text-amber-700 flex items-center"
                  onClick={handleServicesClick}
                >
                  {t("nav.services")}
                  <ChevronDown className="ml-1 w-4 h-4" />
                </button>
                {isServicesDropdownOpen && (
                  <div className="absolute mt-0 w-56 bg-white dark:bg-stone-900 shadow-lg rounded-md z-50 border border-amber-100 dark:border-amber-900/40">
                    {servicesSections.map((section) => (
                      <button
                        type="button"
                        key={section.id}
                        onClick={() => handleServicesSectionClick(section.id)}
                        className="block w-full text-left cursor-pointer px-4 py-2 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-gray-700 dark:text-gray-200 text-sm"
                      >
                        {section.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Autres liens */}
              {navItems.map((item, index) => (
                <motion.div
                  key={item.name}
                  initial={{ opacity: 0, y: -20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                >
                  <Link
                    href={item.href}
                    className={`font-medium whitespace-nowrap transition-colors duration-200 relative group ${
                      pathname === item.href
                        ? "text-amber-700"
                        : "text-gray-700 dark:text-gray-200 hover:text-amber-700"
                    }`}
                  >
                    {item.name}
                    <span
                      className={`absolute -bottom-1 left-0 h-0.5 bg-amber-600 transition-all duration-300 ${
                        pathname === item.href ? "w-full" : "w-0 group-hover:w-full"
                      }`}
                    ></span>
                  </Link>
                </motion.div>
              ))}
            </nav>

            {/* 🔸 Actions Desktop */}
            <div className="hidden lg:flex items-center space-x-2 xl:space-x-3 whitespace-nowrap">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setLanguage(language === "fr" ? "en" : "fr")}
                aria-label={language === "fr" ? "Switch to English" : "Passer en français"}
                className="text-gray-700 hover:text-amber-700 dark:text-gray-200"
              >
                <Globe className="h-4 w-4 mr-1" />
                {language.toUpperCase()}
              </Button>

              <a
                href={PRO_URL}
                className="inline-flex items-center gap-2 rounded-full border-2 border-amber-600 px-4 py-1.5 text-sm font-semibold text-amber-700 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/40 transition-colors"
                title="ArtiVisio Pro : votre espace CV, candidatures et coaching"
              >
                <LogIn className="h-4 w-4" />
                ArtiVisio Pro
              </a>

              <motion.div
                className="hidden xl:block"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.5 }}
              >
                <a href={WHATSAPP_COMMUNITY_URL} target="_blank" rel="noopener noreferrer">
                  <Button className="bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white px-6 py-2 rounded-full font-medium shadow-lg hover:shadow-xl transition-all duration-300 flex items-center gap-2" aria-label={t("nav.start")}>
                    <Users className="h-5 w-5" />
                    {t("nav.start")}
                  </Button>
                </a>
              </motion.div>
            </div>

            {/* 🔸 Bouton Mobile */}
            <button
              className="lg:hidden p-2 rounded-md text-gray-700 dark:text-gray-200 hover:text-amber-700 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-label={isMobileMenuOpen ? "Fermer le menu" : "Ouvrir le menu"}
              aria-expanded={isMobileMenuOpen}
              aria-controls="mobile-menu"
            >
              {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>

          {/* 🔸 Menu Mobile */}
          {isMobileMenuOpen && (
            <motion.div
              id="mobile-menu"
              className="lg:hidden max-h-[calc(100dvh-4rem)] overflow-y-auto bg-white/95 dark:bg-stone-950/95 backdrop-blur-md border-t border-amber-200/50 dark:border-amber-900/40"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
            >
              <div className="px-4 py-6 space-y-4">
                {/* Accueil avec flèche séparée */}
                <div className="flex items-center justify-between">
                  <button
                    onClick={handleHomeClick}
                    className="font-semibold text-gray-700 dark:text-gray-200"
                  >
                    {t("nav.home")}
                  </button>
                  <button
                    onClick={() => setIsHomeDropdownOpen(!isHomeDropdownOpen)}
                    className="text-gray-700 dark:text-gray-200 hover:text-amber-700"
                  >
                    {isHomeDropdownOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                  </button>
                </div>

                {isHomeDropdownOpen && (
                  <div className="pl-4 mt-2 space-y-1">
                    {homeSections.map((section) => (
                      <button
                        type="button"
                        key={section.id}
                        onClick={() => handleHomeSectionClick(section.id)}
                        className="block w-full text-left px-2 py-2 text-sm text-gray-700 dark:text-gray-300 hover:text-amber-700"
                      >

                      </button>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <button
                    onClick={handleServicesClick}
                    className="font-semibold text-gray-700 dark:text-gray-200"
                  >
                    {t("nav.services")}
                  </button>
                  <button
                    onClick={() => setIsServicesDropdownOpen(!isServicesDropdownOpen)}
                    className="text-gray-700 dark:text-gray-200 hover:text-amber-700"
                  >
                    {isServicesDropdownOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                  </button>
                </div>

                {isServicesDropdownOpen && (
                  <div className="pl-4 mt-2 space-y-1">
                    {servicesSections.map((section) => (
                      <button
                        type="button"
                        key={section.id}
                        onClick={() => handleServicesSectionClick(section.id)}
                        className="block w-full text-left px-2 py-2 text-sm text-gray-700 dark:text-gray-300 hover:text-amber-700"
                      >

                      </button>
                    ))}
                  </div>
                )}

                {/* Autres nav */}
                {navItems.map((item) => (
                  <Link
                    key={item.name}
                    href={item.href}
                    className={`block font-medium py-2 transition-colors ${
                      pathname === item.href
                        ? "text-amber-700"
                        : "text-gray-700 dark:text-gray-200 hover:text-amber-700"
                    }`}
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    {item.name}
                  </Link>
                ))}

                <a
                  href={PRO_URL}
                  className="flex items-center justify-between gap-3 rounded-xl border-2 border-amber-600 px-4 py-3 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                >
                  <span>
                    <span className="block font-semibold">ArtiVisio Pro</span>
                    <span className="block text-xs text-gray-600 dark:text-gray-400">CV, candidatures et coaching</span>
                  </span>
                  <LogIn className="h-5 w-5 shrink-0" />
                </a>

                {/* Langue & CTA */}
                <div className="flex items-center justify-between pt-4 border-t border-amber-200 dark:border-amber-900/40">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setLanguage(language === "fr" ? "en" : "fr")}
                    className="text-gray-700 dark:text-gray-200 hover:text-amber-700"
                  >
                    <Globe className="h-4 w-4 mr-1" />
                    {language.toUpperCase()}
                  </Button>

                  <a
                    href={WHATSAPP_COMMUNITY_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="inline-flex items-center gap-2 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white px-4 py-2 rounded-full font-medium text-sm"
                  >
                    <Users className="h-4 w-4" />
                    {t("nav.start")}
                  </a>
                </div>
              </div>
            </motion.div>
          )}
        </div>
      </motion.header>
    </>
  );
}
