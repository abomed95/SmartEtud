import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Scissors, ChefHat, Laptop, Sparkles, Video, BookOpen, HeartHandshake, GraduationCap, Rocket,
  PenLine, Store, Coins, Phone, MapPin, Clock, MessageCircle, ArrowRight, Facebook, Instagram, Youtube, Twitter, Mail,
} from 'lucide-react';
import { LogoWordmark } from '../../components/brand/Logo';
import { useAuth } from '../../context/AuthContext';
import { BRAND } from '../../config/brand';
import { LANDING } from '../../config/landing';
import api from '../../services/api';

const VIOLET = '#5B2A86';
const TEINTES = ['from-[#7B3FB0] to-[#5B2A86]', 'from-[#2E9E44] to-[#7CC242]', 'from-[#1E73BE] to-[#5BB4E5]', 'from-[#E0252B] to-[#F2766B]', 'from-[#5B2A86] to-[#1E73BE]'];

/** Icône de formation devinée à partir de son nom. */
const iconeFormation = (nom) => {
  const n = nom.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  if (/coutur|brod|styl|textile/.test(n)) return Scissors;
  if (/cuisin|patiss|restaur|traiteur/.test(n)) return ChefHat;
  if (/inform|bureaut|numer|web/.test(n)) return Laptop;
  if (/coiff|esthet|beaute/.test(n)) return Sparkles;
  if (/audiovis|video|photo/.test(n)) return Video;
  if (/alphab|lecture|francais/.test(n)) return PenLine;
  return BookOpen;
};

const apparition = {
  initial: { opacity: 0, y: 18 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-60px' },
  transition: { duration: 0.5, ease: [0.25, 0.1, 0.25, 1] },
};

/** Photo réelle si le fichier existe, sinon illustration de repli. */
function Photo({ src, alt, className = '', children }) {
  const [ok, setOk] = useState(true);
  return (
    <div className={`relative overflow-hidden ${className}`}>
      {children}
      {ok && src && <img src={src} alt={alt} loading="lazy" onError={() => setOk(false)} className="absolute inset-0 w-full h-full object-cover" />}
    </div>
  );
}

const POSITIONS = ['left-[8%] top-[16%]', 'right-[10%] top-[10%]', 'left-[14%] bottom-[14%]', 'right-[8%] bottom-[20%]'];
const COULEURS = ['bg-[#7B3FB0]', 'bg-[#2E9E44]', 'bg-[#1E73BE]', 'bg-[#E0252B]'];

/** Majuscule initiale à l'affichage (les filières sont parfois saisies en minuscules). */
const capitaliser = (t) => (t ? t.charAt(0).toLocaleUpperCase('fr-FR') + t.slice(1) : t);

/** Illustration du héros : logo + vignettes des formations réellement proposées. */
function IllustrationHero({ formations }) {
  const tuiles = formations.slice(0, 4).map((f, i) => ({
    Icon: iconeFormation(f.nom), label: capitaliser(f.nom), pos: POSITIONS[i], c: COULEURS[i], d: i * 0.4,
  }));
  return (
    <div className="absolute inset-0 bg-gradient-to-br from-[#F4ECFB] via-[#EEF6FD] to-[#EAF7EC] dark:from-[#2A1640] dark:via-[#0F2238] dark:to-[#10291A]">
      <div className="absolute -left-16 -top-16 w-72 h-72 rounded-full bg-[#7B3FB0]/15 blur-3xl" />
      <div className="absolute -right-10 -bottom-20 w-80 h-80 rounded-full bg-[#2E9E44]/15 blur-3xl" />
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="w-[62%] max-w-[340px] drop-shadow-[0_10px_30px_rgba(91,42,134,0.18)]"><LogoWordmark width="100%" /></div>
      </div>
      {tuiles.map(({ Icon, label, pos, c, d }) => (
        <motion.div key={label} className={`absolute ${pos} flex items-center gap-2 bg-surface/90 backdrop-blur rounded-2xl shadow-card-hover pl-2 pr-3 py-2`}
          animate={{ y: [0, -8, 0] }} transition={{ duration: 4, repeat: Infinity, delay: d, ease: 'easeInOut' }}>
          <span className={`w-8 h-8 rounded-xl ${c} text-white flex items-center justify-center`}><Icon size={17} /></span>
          <span className="text-[13px] font-semibold text-slate-900">{label}</span>
        </motion.div>
      ))}
    </div>
  );
}

export default function Accueil() {
  const { user } = useAuth();
  const [centre, setCentre] = useState(null);
  const [galerie, setGalerie] = useState([]);
  const { contact, reseaux } = LANDING;

  useEffect(() => {
    document.title = `${BRAND.nom} — ${BRAND.slogan}`;
    api.get('/public/centre').then(setCentre).catch(() => setCentre({ etablissements: [] }));
    // Galerie : on n'affiche que les photos réellement présentes
    LANDING.photos.galerie.forEach((src) => {
      const img = new Image();
      img.onload = () => setGalerie((g) => (g.includes(src) ? g : [...g, src]));
      img.src = src;
    });
  }, []);

  const filieres = centre?.etablissements?.flatMap((e) => e.filieres) || [];
  const formations = filieres.length ? filieres : LANDING.formationsParDefaut;
  const liensReseaux = [
    ['facebook', Facebook, 'Facebook'], ['instagram', Instagram, 'Instagram'], ['youtube', Youtube, 'YouTube'], ['x', Twitter, 'X'],
  ].filter(([k]) => reseaux[k]);
  const tel = (t) => `tel:${t.replace(/\s/g, '')}`;
  const whatsapp = `https://wa.me/${contact.whatsapp}?text=${encodeURIComponent('Bonjour, je souhaite des informations sur les formations du CASAF.')}`;

  return (
    <div className="min-h-[100dvh] bg-slate-50 text-slate-900">
      {/* Barre de navigation translucide */}
      <header className="sticky top-0 z-30 material border-b border-separator/40">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center gap-6">
          <a href="#haut" aria-label="CASAF, accueil"><LogoWordmark width={104} /></a>
          <nav className="hidden md:flex items-center gap-6 text-[14px] text-slate-600 flex-1" aria-label="Sections">
            <a href="#formations" className="hover:text-slate-900">Formations</a>
            <a href="#services" className="hover:text-slate-900">Services</a>
            <a href="#centre" className="hover:text-slate-900">Le centre</a>
            <a href="#contact" className="hover:text-slate-900">Contact</a>
          </nav>
          <Link to={user ? '/dashboard' : '/login'} className="ml-auto md:ml-0 btn-primary !min-h-[36px] text-[14px] !bg-[#5B2A86] hover:!bg-[#4A2270]">
            {user ? 'Mon espace' : 'Espace membres'}
          </Link>
        </div>
      </header>

      <main id="haut">
        {/* Héros */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 sm:pt-16 pb-16 grid lg:grid-cols-2 gap-10 items-center">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
            <p className="eyebrow !text-[#5B2A86] dark:!text-[#C9A3EE]">{BRAND.ville} · {BRAND.pays}</p>
            <h1 className="text-[40px] sm:text-[56px] font-bold leading-[1.05] tracking-tight mt-3">
              {LANDING.accroche.split(', ').map((m, i, a) => (
                <span key={m} className={i === a.length - 1 ? 'bg-gradient-to-r from-[#5B2A86] to-[#1E73BE] dark:from-[#C9A3EE] dark:to-[#5BB4E5] bg-clip-text text-transparent' : ''}>
                  {m}{i < a.length - 1 ? ', ' : ''}
                </span>
              ))}
            </h1>
            <p className="text-[18px] text-slate-600 mt-5 max-w-xl">{LANDING.intro}</p>
            <div className="flex flex-wrap gap-3 mt-8">
              <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="btn-primary !min-h-[48px] !px-6 !bg-[#25D366] hover:!bg-[#1EB956]">
                <MessageCircle size={18} /> Nous écrire sur WhatsApp
              </a>
              <a href={tel(contact.telephones[0])} className="btn-secondary !min-h-[48px] !px-6 !text-[#5B2A86] dark:!text-[#C9A3EE]">
                <Phone size={18} /> {contact.telephones[0]}
              </a>
            </div>
            <p className="text-[13px] text-slate-500 mt-4 flex items-center gap-2"><Clock size={14} /> {contact.horaires}</p>
          </motion.div>
          <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.7, delay: 0.1 }}>
            <Photo src={LANDING.photos.hero} alt="Apprenantes du CASAF en formation" className="aspect-[4/3.4] rounded-[28px] shadow-sheet">
              <IllustrationHero formations={formations} />
            </Photo>
          </motion.div>
        </section>

        {/* Piliers */}
        <section className="bg-surface border-y border-separator/40">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 grid md:grid-cols-3 gap-6">
            {LANDING.piliers.map((p, i) => {
              const Icon = [HeartHandshake, GraduationCap, Rocket][i];
              return (
                <motion.div key={p.titre} {...apparition} transition={{ ...apparition.transition, delay: i * 0.08 }}>
                  <span className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${TEINTES[i]} text-white flex items-center justify-center shadow-lg`}><Icon size={22} /></span>
                  <h2 className="text-[22px] font-bold mt-4">{p.titre}</h2>
                  <p className="text-[15px] text-slate-600 mt-1.5">{p.texte}</p>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* Formations (lues dans l'application : toujours à jour) */}
        <section id="formations" className="max-w-6xl mx-auto px-4 sm:px-6 py-20 scroll-mt-16">
          <motion.div {...apparition} className="max-w-2xl">
            <p className="eyebrow !text-[#5B2A86] dark:!text-[#C9A3EE]">Nos formations</p>
            <h2 className="text-[32px] sm:text-[40px] font-bold leading-tight tracking-tight mt-2">Apprendre un métier, à son rythme.</h2>
            <p className="text-[17px] text-slate-600 mt-3">Des formations pratiques et qualifiantes, pensées pour déboucher sur un emploi ou une activité.</p>
          </motion.div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-10">
            {formations.map((f, i) => {
              const Icon = iconeFormation(f.nom);
              return (
                <motion.article key={f.nom} {...apparition} transition={{ ...apparition.transition, delay: (i % 3) * 0.08 }}
                  className="card overflow-hidden group hover:shadow-card-hover transition-shadow">
                  <div className={`h-28 bg-gradient-to-br ${TEINTES[i % TEINTES.length]} relative`}>
                    <Icon size={88} strokeWidth={1.25} className="absolute -right-3 -bottom-4 text-white/25 group-hover:scale-110 transition-transform duration-500" />
                    <span className="absolute left-5 bottom-4 w-11 h-11 rounded-xl bg-white/20 backdrop-blur text-white flex items-center justify-center"><Icon size={22} /></span>
                  </div>
                  <div className="p-5">
                    <h3 className="text-[18px] font-semibold">{capitaliser(f.nom)}</h3>
                    {f.description && <p className="text-[14px] text-slate-600 mt-1">{capitaliser(f.description)}</p>}
                    {(f.duree || f.niveaux?.length > 0) && (
                      <p className="text-[13px] text-slate-400 mt-3">
                        {f.duree ? `${f.duree} mois` : ''}{f.duree && f.niveaux?.length ? ' · ' : ''}{f.niveaux?.length ? `${f.niveaux.length} niveau(x)` : ''}
                      </p>
                    )}
                  </div>
                </motion.article>
              );
            })}
          </div>
        </section>

        {/* Services */}
        <section id="services" className="bg-gradient-to-br from-[#3B1A5C] via-[#5B2A86] to-[#1E4F86] text-white scroll-mt-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-20">
            <motion.div {...apparition} className="max-w-2xl">
              <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-white/70">Au-delà de la formation</p>
              <h2 className="text-[32px] sm:text-[40px] font-bold leading-tight tracking-tight mt-2">Un accompagnement complet.</h2>
            </motion.div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-10">
              {LANDING.services.map((s, i) => {
                const Icon = [GraduationCap, PenLine, Store, Coins][i] || BookOpen;
                return (
                  <motion.div key={s.titre} {...apparition} transition={{ ...apparition.transition, delay: i * 0.08 }}
                    className="rounded-2xl bg-white/10 backdrop-blur border border-white/15 p-5">
                    <Icon size={24} className="text-[#7CC242]" />
                    <h3 className="text-[17px] font-semibold mt-3">{s.titre}</h3>
                    <p className="text-[14px] text-white/75 mt-1">{s.texte}</p>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Le centre + repères */}
        <section id="centre" className="max-w-6xl mx-auto px-4 sm:px-6 py-20 grid lg:grid-cols-2 gap-12 items-start scroll-mt-16">
          <motion.div {...apparition}>
            <p className="eyebrow !text-[#5B2A86] dark:!text-[#C9A3EE]">Le centre</p>
            <h2 className="text-[32px] sm:text-[40px] font-bold leading-tight tracking-tight mt-2">Engagé pour l'autonomisation des femmes.</h2>
            <p className="text-[17px] text-slate-600 mt-4">
              Le {BRAND.nom} d'{BRAND.ville} offre aux femmes de la région un lieu pour se former, échanger et construire un projet professionnel, près de chez elles.
            </p>
            <ol className="mt-8 space-y-5 border-l-2 border-[#5B2A86]/25 pl-6">
              {LANDING.reperes.map((r) => (
                <li key={r.date} className="relative">
                  <span className="absolute -left-[33px] top-1 w-4 h-4 rounded-full bg-[#5B2A86] ring-4 ring-slate-50" />
                  <p className="text-[13px] font-semibold text-[#5B2A86] dark:text-[#C9A3EE]">{r.date}</p>
                  <p className="text-[15px] text-slate-700 mt-0.5">{r.texte}</p>
                </li>
              ))}
            </ol>
          </motion.div>
          <motion.div {...apparition} className="grid grid-cols-2 gap-3">
            {galerie.length > 0 ? galerie.map((src, i) => (
              <img key={src} src={src} alt={`Le CASAF d'Ali-Sabieh, photo ${i + 1}`} loading="lazy"
                className={`w-full object-cover rounded-2xl shadow-card ${i === 0 ? 'col-span-2 aspect-[16/9]' : 'aspect-square'}`} />
            )) : [Scissors, ChefHat, Laptop].map((Icon, i) => (
              <div key={i} className={`rounded-2xl bg-gradient-to-br ${TEINTES[i]} flex items-center justify-center ${i === 0 ? 'col-span-2 aspect-[16/9]' : 'aspect-square'}`}>
                <Icon size={i === 0 ? 72 : 48} strokeWidth={1.3} className="text-white/90" />
              </div>
            ))}
          </motion.div>
        </section>

        {/* Contact */}
        <section id="contact" className="max-w-6xl mx-auto px-4 sm:px-6 pb-20 scroll-mt-16">
          <motion.div {...apparition} className="card p-6 sm:p-10 grid md:grid-cols-2 gap-8">
            <div>
              <h2 className="text-[28px] sm:text-[34px] font-bold leading-tight tracking-tight">Venez nous rencontrer.</h2>
              <p className="text-[16px] text-slate-600 mt-2">Inscriptions et renseignements au centre, par téléphone ou sur WhatsApp.</p>
              <div className="flex flex-wrap gap-3 mt-6">
                <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="btn-primary !bg-[#25D366] hover:!bg-[#1EB956]"><MessageCircle size={17} /> WhatsApp</a>
                <a href={contact.carte} target="_blank" rel="noopener noreferrer" className="btn-secondary"><MapPin size={17} /> Itinéraire</a>
              </div>
            </div>
            <ul className="space-y-4 text-[15px]">
              {contact.telephones.map((t) => (
                <li key={t} className="flex items-center gap-3"><span className="w-9 h-9 rounded-xl bg-[#5B2A86]/10 text-[#5B2A86] dark:text-[#C9A3EE] flex items-center justify-center"><Phone size={17} /></span><a href={tel(t)} className="hover:underline">{t}</a></li>
              ))}
              {contact.email && <li className="flex items-center gap-3"><span className="w-9 h-9 rounded-xl bg-[#5B2A86]/10 text-[#5B2A86] flex items-center justify-center"><Mail size={17} /></span><a href={`mailto:${contact.email}`}>{contact.email}</a></li>}
              <li className="flex items-center gap-3"><span className="w-9 h-9 rounded-xl bg-[#2E9E44]/10 text-[#2E9E44] flex items-center justify-center"><MapPin size={17} /></span>{contact.adresse}</li>
              <li className="flex items-center gap-3"><span className="w-9 h-9 rounded-xl bg-[#1E73BE]/10 text-[#1E73BE] flex items-center justify-center"><Clock size={17} /></span>{contact.horaires}</li>
            </ul>
          </motion.div>
        </section>
      </main>

      <footer className="border-t border-separator/40 bg-surface">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center gap-4 justify-between">
          <div className="flex items-center gap-3">
            <LogoWordmark width={84} />
            <p className="text-[12px] text-slate-500 max-w-[260px]">{BRAND.slogan} · {BRAND.ville}</p>
          </div>
          {liensReseaux.length > 0 && (
            <div className="flex gap-2">
              {liensReseaux.map(([k, Icon, label]) => (
                <a key={k} href={reseaux[k]} target="_blank" rel="noopener noreferrer" aria-label={label} className="icon-btn"><Icon size={18} /></a>
              ))}
            </div>
          )}
          <p className="text-[12px] text-slate-400">© {BRAND.annee} {BRAND.nom} · <Link to="/login" className="hover:underline">Espace membres</Link></p>
        </div>
      </footer>
    </div>
  );
}
