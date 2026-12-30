"use client"

import { useState, useEffect, useRef } from "react"
import confetti from "canvas-confetti"
import { motion } from "framer-motion"
import ReCAPTCHA from "react-google-recaptcha"
import { readForPublicForm, type PublicOffer } from "@/lib/offer-public-form"

const domaines = [
  "Technologie & Informatique",
  "Finance & Comptabilité",
  "Marketing & Communication",
  "Stratégie & Management",
  "Ressources humaines",
  "Juridique & Droit",
  "Santé & Médical",
  "Industrie & Production",
  "BTP & Construction",
  "Énergie & Environnement",
  "Transport & Logistique",
  "Commerce & Vente",
  "Éducation & Formation",
  "Art, Design & Médias",
  "Tourisme & Hôtellerie",
  "Agriculture & Agroalimentaire",
  "Fonction publique & Administration",
  "Humanitaire & Développement",
]

const typesDePoste = [
  "C-Level",
  "VP",
  "Directeur",
  "Responsable",
  "Cadre",
  "Technicien",
  "Employé",
  "Stagiaire"
]

const niveaux = [
  "Junior",
  "Intermédiaire",
  "Senior",
  "Manager",
  "Directeur",
  "Exécutif",
]

const anneesExperience = [
  "0-1 an",
  "2-3 ans",
  "4-5 ans",
  "6-10 ans",
  "Plus de 10 ans",
]

const niveauxEtudes = [
  "Aucun diplôme requis",
  "BEPC",
  "CAP/BEP",
  "Bac",
  "Bac +2 (BTS, DUT)",
  "Bac +3 (Licence, Bachelor)",
  "Bac +4",
  "Bac +5 (Master, Ingénieur)",
  "Doctorat",
]

export default function FormulaireOffre() {
  const [showToast, setShowToast] = useState(false)
  const [toastProgress, setToastProgress] = useState(100)
  const [toastStatus, setToastStatus] = useState("idle")
  const recaptchaRef = useRef<ReCAPTCHA>(null)


  const [form, setForm] = useState({
    titre: "",
    entreprise: "",
    localisation: "",
    typePoste: "",
    domaine: "",
    niveau: "",
    description: "",
    salaire: "",
    anneesExperience: "",
    niveauEtudes: "",
    mail: "",
    dateLimite: "",
    datePublication: new Date().toISOString().split("T")[0],
    enAvant: false,
    noms: "",
    numero: "",
    mailpro:"",
    local:""
  })
  

  // Annonce collée : on remplit les champs vides (ou remplis par une lecture précédente), jamais ce qui a été saisi à la main.
  const [annonce, setAnnonce] = useState("")
  const [lecture, setLecture] = useState<{ remplis: number; gardes: number; manquants: string[]; notes: string[] } | null>(null)
  const auto = useRef<Partial<PublicOffer>>({})
  const [avant, setAvant] = useState<string | null>(null)

  const analyser = (texte: string, remplacerDescription = false) => {
    if (texte.trim().length < 20) return
    const { values, notes } = readForPublicForm(texte)
    const next = { ...form }
    let remplis = 0, gardes = 0
    for (const [k, value] of Object.entries(values) as [keyof PublicOffer, string][]) {
      const libre = !form[k].trim() || form[k] === auto.current[k] || (k === "description" && remplacerDescription)
      if (libre) { next[k] = value; auto.current[k] = value; remplis++ } else if (form[k] !== value) gardes++
    }
    // Une nouvelle annonce ne garde pas les réponses lues dans la précédente.
    if (!remplacerDescription) for (const k of Object.keys(auto.current) as (keyof PublicOffer)[])
      if (!values[k] && form[k] === auto.current[k]) { next[k] = ""; delete auto.current[k] }
    setForm(next)
    const attendus: [keyof PublicOffer, string][] = [["titre", "titre du poste"], ["entreprise", "entreprise"], ["localisation", "localisation"], ["typePoste", "type de poste"], ["domaine", "domaine"], ["niveau", "niveau de responsabilité"], ["anneesExperience", "années d'expérience"], ["niveauEtudes", "niveau d'études"], ["dateLimite", "date limite"], ["mail", "adresse de candidature"]]
    setLecture({ remplis, gardes, manquants: attendus.filter(([k]) => !next[k]).map(([, l]) => l), notes })
  }

  const mettreEnForme = () => {
    setAvant(form.description)
    analyser(form.description, true)
  }

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const target = e.target

    if (target.type === "checkbox" && target instanceof HTMLInputElement) {
      setForm((prev) => ({
        ...prev,
        [target.name]: target.checked,
      }))
    } else {
      setForm((prev) => ({
        ...prev,
        [target.name]: target.value,
      }))
    }
  }

  const launchConfetti = () => {
    confetti({
      particleCount: 1000,
      spread: 90,
      origin: { y: 0.6 },
      colors: ["#6B4226", "#A67C52", "#E76F51", "#2D2D2D"]
    })
  }

  useEffect(() => {
    if (toastStatus === "success") {
      let progress = 100
      const interval = setInterval(() => {
        progress -= 2.5
        setToastProgress(progress)
        if (progress <= 0) {
          clearInterval(interval)
          setShowToast(false)
          setToastStatus("idle")
        }
      }, 100)
      return () => clearInterval(interval)
    }
  }, [toastStatus])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setToastStatus("loading")
    setShowToast(true)

    try {
      // Exécution manuelle de reCAPTCHA v2 invisible
      const token = await recaptchaRef.current?.executeAsync()

      const res = await fetch("/api/jobs/user-offers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, recaptchaToken: token }),
      })

      recaptchaRef.current?.reset()

      if (!res.ok) throw new Error("Erreur serveur")

      const data = await res.json()
      setForm({
        titre: "",
        entreprise: "",
        localisation: "",
        typePoste: "",
        domaine: "",
        niveau: "",
        description: "",
        salaire: "",
        anneesExperience: "",
        niveauEtudes: "",
        dateLimite: "",
        mail: "",
        datePublication: new Date().toISOString().split("T")[0],
        enAvant: false,
        noms: "",
        numero: "",
        mailpro: "",
        local: ""
      })
      auto.current = {}
      setAnnonce("")
      setLecture(null)
      setAvant(null)
      setToastStatus("success")
      setToastProgress(100)
      launchConfetti()
      console.log(data)
    } catch (error) {
      setToastStatus("error")
      console.error("Erreur d'envoi :", error)
    }
  }

  return (
    <div className="av-page-top bg-gradient-to-br from-amber-50/50 to-stone-50/50 min-h-screen py-8 px-6 sm:px-10 lg:px-24 text-gray-800">
     
      {/* Comptes recruteurs : désormais sur ArtiVisio Pro (entreprise vérifiée, suivi des candidatures). */}
      <div className="mx-auto mt-4 max-w-4xl rounded-xl border border-amber-300 bg-white px-5 py-4 text-sm text-gray-700 shadow-sm">
        <strong className="text-amber-900">Recruteurs réguliers :</strong> créez plutôt un compte recruteur vérifié sur ArtiVisio Pro pour publier vos offres et recevoir les candidatures.{" "}
        <a href="/recruteurs" className="font-semibold text-amber-800 underline underline-offset-4">Découvrir l&apos;espace recruteur</a>
      </div>

      {/* Hero Section */}
      <section className="py-20 bg-gradient-to-br from-amber-50/50 to-stone-50/50">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            className="text-center mb-16"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
          >
            <h1 className="text-4xl lg:text-6xl font-bold mb-6">
              <span className="bg-gradient-to-r from-amber-700 to-amber-900 bg-clip-text text-transparent">
                Publiez vos offres gratuitement.
              </span>
            </h1>
            <p className="text-xl text-gray-600 max-w-3xl mx-auto">
                Recrutez les meilleurs talents, en Afrique et au-delà, en toute simplicité.
            </p>
          </motion.div>
        </div>
      </section>
     
      <form
        onSubmit={handleSubmit}
        className="max-w-3xl mx-auto p-8 bg-amber-200/5 rounded-xl shadow-lg space-y-6"
      >
      
        <section aria-labelledby="annonce-title" className="rounded-xl border-2 border-dashed border-amber-500 bg-white p-5">
          <h2 id="annonce-title" className="text-lg font-bold text-amber-900">Vous avez déjà une annonce ?</h2>
          <p id="annonce-aide" className="mt-1 text-sm text-gray-700">
            Collez-la telle quelle, même en vrac ou venant de WhatsApp : le formulaire se remplit et le texte est rangé par rubriques. Rien n&apos;est envoyé avant votre validation.
          </p>
          <textarea
            id="annonce"
            aria-labelledby="annonce-title"
            aria-describedby="annonce-aide"
            value={annonce}
            onChange={(e) => setAnnonce(e.target.value)}
            onPaste={(e) => {
              const colle = e.clipboardData.getData("text")
              if (annonce.trim() || colle.trim().length < 80) return
              e.preventDefault()
              setAnnonce(colle)
              analyser(colle)
            }}
            maxLength={20000}
            rows={6}
            placeholder="Collez votre annonce ici"
            className="mt-3 w-full resize-y rounded border-2 border-amber-500 px-4 py-3 focus:outline-none focus:ring-2"
          />
          <div className="mt-3 flex flex-wrap gap-3">
            <button type="button" onClick={() => analyser(annonce)} disabled={annonce.trim().length < 20} className="min-h-11 rounded-full bg-amber-700 px-6 font-semibold text-white hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-50">
              Remplir le formulaire
            </button>
            {annonce && (
              <button type="button" onClick={() => { setAnnonce(""); setLecture(null) }} className="min-h-11 rounded-full border border-amber-700 px-6 font-semibold text-amber-900 hover:bg-amber-50">
                Vider ce texte
              </button>
            )}
          </div>
          <div role="status" aria-live="polite">
            {lecture && (
              <div className="mt-4 space-y-3 rounded-lg bg-amber-50 p-4 text-sm text-gray-800">
                <p className="font-semibold text-amber-900">
                  {lecture.remplis === 0 ? "Aucune information reconnue." : lecture.remplis === 1 ? "1 champ rempli." : `${lecture.remplis} champs remplis.`} Relisez avant d&apos;envoyer.
                  {lecture.gardes > 0 && " Vos propres réponses ont été gardées."}
                </p>
                {lecture.manquants.length > 0 && <p><strong>À compléter :</strong> {lecture.manquants.join(", ")}.</p>}
                {lecture.notes.length > 0 && (
                  <div>
                    <strong>À éclaircir pour attirer de bons candidats :</strong>
                    <ul className="mt-1 list-disc space-y-1 pl-5">
                      {lecture.notes.map((n) => <li key={n}>{n}</li>)}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        <h3 className="text-xl pt-8 font-extrabold text-amber-900 mb-6 underline justify-center text-center ">
              Informations relatives à l’offre
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          
          <div>
            <label htmlFor="titre" className="block font-semibold text-primary mb-1">Titre du poste *</label>
            <input
              type="text"
              id="titre"
              name="titre"
              value={form.titre}
              onChange={handleChange}
              required
              className="w-full border-2 border-amber-500 rounded px-4 py-2 focus:outline-none focus:ring-2 "
            />
          </div>

          <div>
            <label htmlFor="entreprise" className="block font-semibold text-primary mb-1">Entreprise *</label>
            <input
              type="text"
              id="entreprise"
              name="entreprise"
              value={form.entreprise}
              onChange={handleChange}
              required
              className="w-full border-2 border-amber-500 rounded px-4 py-2 focus:outline-none focus:ring-2 "
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label htmlFor="localisation" className="block font-semibold text-primary mb-1">Localisation *</label>
            <input
              type="text"
              id="localisation"
              name="localisation"
              value={form.localisation}
              onChange={handleChange}
              required
              className="w-full border-2 border-amber-500 rounded px-4 py-2  focus:outline-none focus:ring-2 "
            />
          </div>

          <div>
            <label htmlFor="typePoste" className="block font-semibold text-primary mb-1">Type de poste *</label>
            <select
              id="typePoste"
              name="typePoste"
              value={form.typePoste}
              onChange={handleChange}
              required
              className="w-full border-2 border-amber-500 rounded px-4 py-2 bg-white focus:outline-none focus:ring-2 "
            >
              <option value="">-- Sélectionner --</option>
              {typesDePoste.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label htmlFor="domaine" className="block font-semibold text-primary mb-1">Domaine *</label>
            <select
              id="domaine"
              name="domaine"
              value={form.domaine}
              onChange={handleChange}
              required
              className="w-full border-2 border-amber-500 rounded px-4 py-2  bg-white focus:outline-none focus:ring-2 "
            >
              <option value="">-- Sélectionner --</option>
              {domaines.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>

          <div>
            <label htmlFor="niveau" className="block font-semibold text-primary mb-1">Niveau de responsabilité *</label>
            <select
              id="niveau"
              name="niveau"
              value={form.niveau}
              onChange={handleChange}
              required
              className="w-full border-2 border-amber-500 rounded px-4 py-2  bg-white focus:outline-none focus:ring-2 "
            >
              <option value="">-- Sélectionner --</option>
              {niveaux.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label htmlFor="anneesExperience" className="block font-semibold text-primary mb-1">Années d'expérience *</label>
            <select
              id="anneesExperience"
              name="anneesExperience"
              value={form.anneesExperience}
              onChange={handleChange}
              required
              className="w-full border-2 border-amber-500 rounded px-4 py-2  bg-white focus:outline-none focus:ring-2 "
            >
              <option value="">-- Sélectionner --</option>
              {anneesExperience.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
          </div>

          <div>
            <label htmlFor="niveauEtudes" className="block font-semibold text-primary mb-1">Niveau d'études *</label>
            <select
              id="niveauEtudes"
              name="niveauEtudes"
              value={form.niveauEtudes}
              onChange={handleChange}
              required
              className="w-full border-2 border-amber-500 rounded px-4 py-2 bg-white focus:outline-none focus:ring-2 "
            >
              <option value="">-- Sélectionner --</option>
              {niveauxEtudes.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 ">
          <div>

            <label className="block font-semibold text-primary mb-1"
              > Date limite * </label>    
              <input type="date"
                name="dateLimite"
                value={form.dateLimite}
                min={form.datePublication}
                required
                onChange={handleChange}
                placeholder="Date limite de candidature"
                className="input w-full border-2 border-amber-500 rounded px-4 py-2  bg-white focus:outline-none focus:ring-2 " />
          </div>


          <div>
            <label htmlFor="titre" className="block font-semibold text-primary mb-1">Adresse de candidature *</label>
            <input
              type="email"
              id="mail"
              name="mail"
              value={form.mail}
              onChange={handleChange}
              required
              className="w-full border-2 border-amber-500 rounded px-4 py-2  focus:outline-none focus:ring-2 "
            />
          </div>

        </div>

        <div>
          <label htmlFor="description" className="block font-semibold text-primary mb-1">Description *</label>
          <textarea
            id="description"
            name="description"
            value={form.description}
            onChange={handleChange}
            placeholder="Description de l'offre"
            required
            rows={form.description.length > 300 ? 16 : 6}
            maxLength={10000}
            className="w-full border-2 border-amber-500 rounded px-4 py-3  resize-y focus:outline-none focus:ring-2 "
          />
          {avant !== null && avant !== form.description ? (
            <button type="button" onClick={() => { setForm((p) => ({ ...p, description: avant })); setAvant(null) }} className="mt-2 min-h-11 text-sm font-semibold text-amber-900 underline underline-offset-4">
              Revenir à mon texte
            </button>
          ) : form.description.trim().length > 200 && !/^Missions :$/m.test(form.description) ? (
            <button type="button" onClick={mettreEnForme} className="mt-2 min-h-11 text-sm font-semibold text-amber-900 underline underline-offset-4">
              Ranger ce texte par rubriques
            </button>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="salaire"
            className="block font-semibold text-primary mb-1"
          >
            Salaire
          </label>
          <input
            type="text"
            maxLength={120}
            id="salaire"
            name="salaire"
            value={form.salaire}
            placeholder="500.000 - 700.000 FCFA/Mois"
            onChange={handleChange}
            className="w-full border-2 border-amber-500 rounded px-4 py-2  focus:outline-none focus:ring-2 "
          />
        </div>

        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="enAvant"
            name="enAvant"
            checked={form.enAvant}
            onChange={handleChange}
            className="w-5 h-5 border-2 border-amber-500 rounded focus:outline-none focus:ring-2 "
          />
          <label htmlFor="enAvant" className="text-primary font-semibold">
            Mettre en avant
          </label>
        </div>

        <h3 className="text-xl pt-8 font-extrabold text-amber-900 mb-6 underline justify-center text-center ">
          Informations sur la personne ayant soumis l’offre
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          
          <div>
            <label htmlFor="titre" className="block font-semibold text-primary mb-1">Nom et Prénom(s)*</label>
            <input
              type="text"
              id="noms"
              name="noms"
              value={form.noms}
              onChange={handleChange}
              required
              className="w-full border-2 border-amber-500 rounded px-4 py-2  focus:outline-none focus:ring-2 "
            />
          </div>

          <div>
            <label htmlFor="entreprise" className="block font-semibold text-primary mb-1">Localisation *</label>
            <input
              type="text"
              id="local"
              name="local"
              value={form.local}
              onChange={handleChange}
              required
              className="w-full border-2 border-amber-500 rounded px-4 py-2 focus:outline-none focus:ring-2 "
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-6">
          
          <div>
            <label htmlFor="titre" className="block font-semibold text-primary mb-1">Adresse Mail *</label>
            <input
              type="email"
              id="mailpro"
              name="mailpro"
              value={form.mailpro}
              onChange={handleChange}
              required
              className="w-full border-2 border-amber-500 rounded px-4 py-2  focus:outline-none focus:ring-2 "
            />
          </div>

          <div>
            <label htmlFor="entreprise" className="block font-semibold text-primary mb-1">Numéro de téléphone *</label>
            <input
              type="number"
              id="nummero"
              name="numero"
              value={form.numero}
              onChange={handleChange}
              required
              className="w-full border-2 rounded border-amber-500 px-4 py-2 focus:outline-none focus:ring-2 "
            />
          </div>
        </div>

        <ReCAPTCHA
          sitekey={process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY!}
          size="invisible"
          ref={recaptchaRef}
        />

        <button
          type="submit"
          className="w-full py-3 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white font-semibold rounded-full transition-all duration-300"
        >
          Publier l'offre
        </button>
      </form>

      {showToast && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 bg-white border border-amber-500 px-6 py-3 rounded-lg shadow-md w-[90%] max-w-md">
          <span className="text-primary font-semibold flex items-center gap-2">
            {toastStatus === "loading" && "⏳ Envoi de l’offre en cours..."}
            {toastStatus === "success" && "🎉 Votre offre a été envoyée avec succès. Elle sera examinée par notre équipe avant publication."}
            {toastStatus === "error" && "❌ Une erreur est survenue. Veuillez réessayer."}
          </span>
          {toastStatus == "error" && (
            <div className="relative mt-2 h-1 w-full bg-primary/20 rounded-full overflow-hidden">
              <div
                className="absolute h-full bg-primary rounded-full transition-all duration-100 ease-linear"
                style={{ width: `${toastProgress}%` }}
              />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
