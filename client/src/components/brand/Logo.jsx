import { useId } from 'react';
import { BRAND } from '../../config/brand';
import C from './casafChemins';

const ROUGE = '#E0252B';

/** Dégradés partagés ; identifiants uniques car plusieurs logos coexistent dans la page. */
function Degrades({ id }) {
  return (
    <defs>
      <linearGradient id={`${id}v`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#2E9E44" /><stop offset="1" stopColor="#7CC242" /></linearGradient>
      <linearGradient id={`${id}b`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#1E73BE" /><stop offset="1" stopColor="#5BB4E5" /></linearGradient>
      <linearGradient id={`${id}p`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" className="[stop-color:#7B3FB0] dark:[stop-color:#D3B1F2]" />
        <stop offset="1" className="[stop-color:#5B2A86] dark:[stop-color:#B387E0]" />
      </linearGradient>
    </defs>
  );
}

/** Icône carrée (favicon, en-tête mobile, chargement). */
export function LogoMark({ size = 36, className = '' }) {
  const id = `cf${useId().replace(/:/g, '')}`;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
      <Degrades id={id} />
      <rect width="64" height="64" rx="14" fill="#fff" />
      <path d={C.icone.vert} fill={`url(#${id}v)`} />
      <path d={C.icone.bleu} fill={`url(#${id}b)`} />
      <g transform={`translate(${C.icone.texteX},47)`}><path d={C.icone.texte} fill="#5B2A86" /></g>
      <path d={C.icone.etoile} fill={ROUGE} />
    </svg>
  );
}

/** Logo complet « CASAF » (adapte le violet en mode sombre). */
export function LogoWordmark({ width = 160, className = '' }) {
  const id = `cw${useId().replace(/:/g, '')}`;
  return (
    <svg width={width} height={typeof width === 'number' ? (width * 140) / 320 : undefined} viewBox="0 0 320 140" className={className} role="img" aria-label={BRAND.nom}>
      <Degrades id={id} />
      <path d={C.logo.vert} fill={`url(#${id}v)`} />
      <path d={C.logo.bleu} fill={`url(#${id}b)`} />
      <g transform={`translate(${C.logo.texteX},94)`}><path d={C.logo.texte} fill={`url(#${id}p)`} /></g>
      <path d={C.logo.etoile} fill={ROUGE} />
    </svg>
  );
}

/** Bloc de marque de la barre latérale. */
export default function Logo({ sub = true }) {
  return (
    <div className="min-w-0">
      <LogoWordmark width={128} className="-ml-1" />
      {sub && <p className="text-[11px] leading-snug text-slate-400 mt-0.5">{BRAND.slogan}</p>}
    </div>
  );
}
