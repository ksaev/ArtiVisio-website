"use client";

import { KSTA_URL, PRO_URL } from "@/lib/site";
import { motion } from "framer-motion";
import {
  Linkedin,
  Instagram,
  MessageCircle,
  Facebook,
  Download,
} from "lucide-react";
import { FaWhatsapp, FaFacebook, FaLinkedin } from "react-icons/fa";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/language-context";
import Link from "next/link";
import Image from "next/image";
import { useState, useEffect, useRef } from "react";
import ReCAPTCHA from "react-google-recaptcha";
import { RobotTrap, captchaToken } from "@/components/ui/anti-robot";
import { ArrowUp } from "lucide-react";
import { toast } from "react-hot-toast";
import { Input } from "@/components/ui/input";

const scrollToTop = () => {
  window.scrollTo({ top: 0, behavior: "smooth" });
};

const scrollToTopWhatsApp = () => {
  const message = encodeURIComponent(
    "Bonjour, je vous contacte via le site web ArtiVisio concernant vos services.",
  );
  window.open(
    `https://wa.me/22508976737?text=${message}`,
    "_blank",
    "noopener,noreferrer",
  );
};

export default function Footer() {
  const { t } = useLanguage();
  const currentYear = new Date().getFullYear();
  const [email, setEmail] = useState("");
  // Le script reCAPTCHA n'est chargé que si le visiteur touche au champ : le pied de page est sur toutes les pages.
  const [captchaOn, setCaptchaOn] = useState(false);
  const [subscribing, setSubscribing] = useState(false);
  const captchaRef = useRef<ReCAPTCHA>(null);
  const trapRef = useRef<HTMLInputElement>(null);
  const linksRef = useRef<HTMLDivElement>(null);
  const floatingRef = useRef<HTMLDivElement>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      const isScrollable = window.innerHeight < document.body.scrollHeight;
      const isScrolledDown = window.scrollY > 100;
      setShowScrollTop(isScrollable && isScrolledDown);
    };

    handleScroll(); // Évaluer immédiatement au chargement
    window.addEventListener("scroll", handleScroll);
    window.addEventListener("resize", handleScroll);

    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleScroll);
    };
  }, []);

  // En bas de page, les boutons flottants s'arrêtent au-dessus de la newsletter au lieu de recouvrir « S'inscrire ».
  useEffect(() => {
    const dock = () => {
      if (!linksRef.current || !floatingRef.current) return;
      const covered = window.innerHeight - linksRef.current.getBoundingClientRect().bottom;
      floatingRef.current.style.bottom = `${Math.max(32, covered + 16)}px`;
    };
    dock();
    window.addEventListener("scroll", dock, { passive: true });
    window.addEventListener("resize", dock);
    return () => {
      window.removeEventListener("scroll", dock);
      window.removeEventListener("resize", dock);
    };
  }, []);

  const socialLinks = [
    {
      icon: FaLinkedin,
      href: "https://www.linkedin.com/company/artivisioco/?viewAsMember=true",
      label: "LinkedIn",
    },
    { icon: FaWhatsapp, href: "https://wa.me/22508976737", label: "WhatsApp" },
    {
      icon: FaFacebook,
      href: "https://www.facebook.com/profile.php?id=61552513933160",
      label: "Facebook",
    },
  ];

  const footerLinks = [
    {
      title: t("footer.services"),
      links: [
        { name: "CV et lettre", href: "/services#cv-lettre" },
        { name: "Profil LinkedIn", href: "/services#linkedin" },
        { name: "Portfolio en ligne", href: "/services#portfolio" },
        { name: "Préparation aux entretiens", href: "/services#entretien" },
        { name: "Orientation de carrière", href: "/services#orientation" },
      ],
    },
    {
      title: t("footer.resources"),
      links: [
        { name: t("footer.jobs"), href: "/offres-emploi" },
        { name: "Recruteurs : publier une offre", href: "/add-offres" },
        { name: "Réalisations", href: "/realisations" },
        { name: t("footer.blog"), href: "/blog" },
        { name: t("footer.faq"), href: "/faq" },
        { name: "Espace ArtiVisio Pro", href: PRO_URL },
      ],
    },
    {
      title: t("footer.legal"),
      links: [
        { name: t("footer.mentions"), href: "/mentions" },
        { name: t("footer.privacy"), href: "/politique" },
        { name: "Conditions d'utilisation", href: "/conditions" },
        { name: "Conditions de vente", href: "/cgv" },
        { name: t("footer.cookies"), href: "/cookies" },
      ],
    },
  ];

  useEffect(() => {
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 500);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const handleSubscribe = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (subscribing) return;
    if (!email) return toast.error("Veuillez entrer votre adresse e-mail.");
    setCaptchaOn(true);
    setSubscribing(true);

    const loadingToast = toast.loading("Envoi en cours...");

    try {
      const recaptchaToken = await captchaToken(captchaRef);
      if (!recaptchaToken)
        throw new Error("La vérification anti-robot n'a pas abouti. Réessayez.");
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          siteWeb: trapRef.current?.value ?? "",
          recaptchaToken,
        }),
      });

      const text = await res.text(); // lire en texte brut
      let data;
      try {
        data = JSON.parse(text); // parse seulement si c'est du JSON
      } catch {
        console.error("Réponse non JSON:", text);
        throw new Error("Réponse serveur inattendue");
      }

      if (!res.ok) throw new Error(data.error || "Erreur serveur");

      toast.success(`🎉 Merci pour votre inscription, ${email} !`, {
        id: loadingToast,
      });
      setEmail("");
    } catch (err: any) {
      toast.error(
        err.message || "Une erreur est survenue. Veuillez réessayer.",
        {
          id: loadingToast,
        },
      );
    } finally {
      captchaRef.current?.reset();
      setSubscribing(false);
    }
  };

  return (
    <footer className="bg-gray-900 text-white">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        {/* Main Footer Content */}
        <div ref={linksRef} className="py-16">
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-12">
            {/* Brand Section */}
            <motion.div
              className="lg:col-span-1"
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
              viewport={{ once: true }}
            >
              <Link href="/">
                <motion.div
                  className="flex items-center space-x-2"
                  whileHover={{ scale: 1.05 }}
                  transition={{ type: "spring", stiffness: 400, damping: 10 }}
                >
                  <Image
                    src="/artivisio/svg/logo-light.svg"
                    alt="ArtiVisio"
                    width={848}
                    height={284}
                    loading="lazy"
                    className="h-14 w-auto -ml-3"
                  />
                </motion.div>
              </Link>
              <p className="text-gray-400 mb-6 leading-relaxed">
                {t("footer.description")}
              </p>

              {/* Social Links */}
              <div className="flex space-x-4">
                {socialLinks.map((social, index) => (
                  <motion.a
                    key={social.label}
                    href={social.href}
                    className="w-10 h-10 bg-gray-800 rounded-full flex items-center justify-center hover:bg-amber-600 transition-colors duration-300"
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.95 }}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, delay: index * 0.1 }}
                    viewport={{ once: true }}
                  >
                    <social.icon style={{ width: "25px", height: "25px" }} />
                    <span className="sr-only">{social.label}</span>
                  </motion.a>
                ))}
              </div>
            </motion.div>

            {/* Footer Links */}
            {footerLinks.map((section, sectionIndex) => (
              <motion.div
                key={section.title}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: sectionIndex * 0.1 }}
                viewport={{ once: true }}
              >
                <h3 className="text-lg font-semibold mb-6 text-amber-400">
                  {section.title}
                </h3>
                <ul className="space-y-3">
                  {section.links.map((link) => (
                    <li key={link.name}>
                      <Link
                        href={link.href}
                        className="text-gray-400 hover:text-amber-400 transition-colors duration-200"
                      >
                        {link.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Download Section */}
        <motion.div
          className="border-t border-gray-800 py-8"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          viewport={{ once: true }}
        >
          {/* Newsletter */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
            <div>
              <h4 className="text-lg font-semibold mb-2 text-amber-400">
                Newsletter
              </h4>
              <p className="text-gray-400">
                Restez informé de nos nouveautés et offres spéciales.
              </p>
            </div>
            <form
              onSubmit={handleSubscribe}
              className="flex flex-col sm:flex-row space-y-3 sm:space-y-0 sm:space-x-3"
            >
              <Input
                type="email"
                placeholder="Votre adresse e-mail"
                aria-label="Votre adresse e-mail pour la newsletter"
                autoComplete="email"
                onFocus={() => setCaptchaOn(true)}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="border-amber-600 text-amber-400  hover:text-white transition-all duration-300 bg-transparent"
              />
              <Button
                type="submit"
                disabled={subscribing}
                className="border-amber-600 text-amber-400 hover:bg-amber-600 hover:text-white transition-all duration-300 bg-transparent"
                variant="outline"
              >
                S’inscrire
              </Button>
              <RobotTrap id="newsletter-site-web" inputRef={trapRef} />
              {captchaOn && (
                <ReCAPTCHA
                  sitekey={process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY!}
                  size="invisible"
                  ref={captchaRef}
                />
              )}
            </form>
          </div>
        </motion.div>

        {/* Bottom Footer */}
        <motion.div
          className="border-t border-gray-800 py-8"
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          transition={{ duration: 0.8 }}
          viewport={{ once: true }}
        >
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-gray-400 text-sm">
              © {new Date().getFullYear()} ArtiVisio. {t("footer.copyright")}
            </p>
            <p className="text-gray-400 text-sm">
              Site, hébergement et bureautique :{" "}
              <a href={KSTA_URL} target="_blank" rel="noopener noreferrer" className="text-gray-300 underline underline-offset-4 hover:text-amber-400">
                notre partenaire KSTA GROUP
              </a>
            </p>
          </div>
        </motion.div>
      </div>

      <div ref={floatingRef} className="pointer-events-none fixed bottom-8 right-8 z-40 flex flex-col gap-2">
      <Button
        aria-label="Contact WhatsApp"
        onClick={scrollToTopWhatsApp}
        className={`sm:w-14 sm:h-14 w-14 h-14 rounded-full bg-gradient-to-r from-green-800 to-green-700 hover:from-green-600 hover:to-green-900 text-white shadow-2xl transition-all duration-300 ${
          showScrollTop
            ? "pointer-events-auto opacity-100 translate-y-0"
            : "opacity-0 translate-y-10 pointer-events-none"
        }`}
      >
        <FaWhatsapp style={{ width: "30px", height: "30px" }} />
      </Button>

      <Button
        aria-label="Revenir en haut"
        onClick={scrollToTop}
        className={`sm:w-14 sm:h-14 w-14 h-14 rounded-full bg-gradient-to-r from-amber-800 to-amber-700 hover:from-amber-600 hover:to-amber-700 text-white shadow-2xl transition-all duration-300 ${
          showScrollTop
            ? "pointer-events-auto opacity-100 translate-y-0"
            : "opacity-0 translate-y-10 pointer-events-none"
        }`}
      >
        <ArrowUp style={{ width: "30px", height: "30px" }} />
      </Button>
      </div>
    </footer>
  );
}
