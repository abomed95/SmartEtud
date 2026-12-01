import { useState } from 'react';
import { FileSpreadsheet, Download, Upload, CheckCircle2, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';
import Modal from '../ui/Modal';
import { Spinner } from '../ui/Loader';
import { noteAPI } from '../../services/api';
import { downloadBlob } from '../../utils/helpers';

const TYPES = [['DEVOIR', 'Devoir'], ['EXAMEN', 'Examen'], ['INTERROGATION', 'Interrogation'], ['TP', 'Travaux pratiques'], ['PROJET', 'Projet']];

/** Import des notes d'une évaluation : modèle pré-rempli avec la classe → aperçu → import. */
export default function NotesImportModal({ isOpen, onClose, matiere, niveauId, periode, annee, onImported }) {
  const [type, setType] = useState('EXAMEN');
  const [fichier, setFichier] = useState(null);
  const [apercu, setApercu] = useState(null);
  const [resultat, setResultat] = useState(null);
  const [busy, setBusy] = useState(false);
  const params = { matiereId: matiere?.id, niveauId: niveauId || undefined, type, periode, annee };

  const fermer = () => { if (busy) return; setFichier(null); setApercu(null); setResultat(null); onClose(); };

  const modele = async () => {
    try { downloadBlob(await noteAPI.modeleImport(params), `notes_${matiere.nom}.xlsx`); }
    catch (e) { toast.error(e.error || 'Téléchargement impossible'); }
  };
  const analyser = async (f) => {
    setFichier(f); setApercu(null);
    if (!f) return;
    setBusy(true);
    try { setApercu(await noteAPI.importer(f, { ...params, mode: 'apercu' })); }
    catch (e) { toast.error(e.error || 'Fichier illisible'); setFichier(null); }
    finally { setBusy(false); }
  };
  const importer = async () => {
    setBusy(true);
    try {
      const r = await noteAPI.importer(fichier, { ...params, mode: 'import' });
      setResultat(r); setApercu(null); onImported?.();
      toast.success(`${r.crees} note(s) enregistrée(s)`);
    } catch (e) { toast.error(e.error || 'Import impossible'); }
    finally { setBusy(false); }
  };

  return (
    <Modal isOpen={isOpen} onClose={fermer} title={`Importer des notes — ${matiere?.nom || ''}`} size="lg">
      {resultat ? (
        <div className="space-y-3 text-center py-2">
          <CheckCircle2 size={48} className="mx-auto text-success" />
          <p className="text-[22px] font-bold text-slate-900">{resultat.crees} note(s) enregistrée(s)</p>
          <p className="text-[14px] text-slate-500">Moyenne de l'évaluation : <strong>{resultat.moyenne}/20</strong>{resultat.vides ? ` · ${resultat.vides} élève(s) sans note` : ''}</p>
          {resultat.ignores > 0 && <p className="text-[13px] text-danger">{resultat.ignores} ligne(s) en erreur non importée(s).</p>}
          <button onClick={fermer} className="btn-secondary w-full">Terminer</button>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-3 gap-3 text-[13px]">
            <div><label className="block font-medium mb-1.5">Type d'évaluation</label>
              <select value={type} onChange={(e) => { setType(e.target.value); setApercu(null); setFichier(null); }} className="input-field">
                {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select></div>
            <div><p className="font-medium mb-1.5">Période</p><p className="input-field flex items-center text-slate-500">{periode || '—'}</p></div>
            <div><p className="font-medium mb-1.5">Année</p><p className="input-field flex items-center text-slate-500">{annee || '—'}</p></div>
          </div>

          <div className="card p-4 flex items-center gap-3">
            <span className="w-9 h-9 rounded-lg bg-[#1D6F42] text-white flex items-center justify-center flex-shrink-0"><FileSpreadsheet size={18} /></span>
            <div className="flex-1 min-w-0">
              <p className="text-[15px] font-semibold text-slate-900">1. Téléchargez la liste de la classe</p>
              <p className="text-[13px] text-slate-500">Les élèves sont déjà listés : remplissez seulement la colonne « Note /20 ».</p>
            </div>
            <button onClick={modele} className="btn-secondary !min-h-[36px] text-[13px]"><Download size={15} /> Modèle</button>
          </div>

          <label className={`flex flex-col items-center justify-center gap-2 p-6 rounded-2xl border-2 border-dashed border-separator cursor-pointer hover:bg-slate-400/5 ${busy ? 'opacity-60 pointer-events-none' : ''}`}>
            {busy ? <Spinner size={24} className="text-primary-600" /> : <Upload size={24} className="text-primary-600" />}
            <span className="text-[15px] font-semibold text-slate-900">2. Déposez le fichier rempli</span>
            <span className="text-[13px] text-slate-500">{fichier ? fichier.name : 'Excel (.xlsx) ou CSV — case vide ou « ABS » = élève absent'}</span>
            <input type="file" accept=".xlsx,.csv" className="sr-only" onChange={(e) => { analyser(e.target.files?.[0] || null); e.target.value = ''; }} />
          </label>

          {apercu && (
            <div className="space-y-3">
              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="card p-3"><p className="text-[22px] font-bold tabular text-success">{apercu.valides}</p><p className="text-[12px] text-slate-500">notes</p></div>
                <div className="card p-3"><p className="text-[22px] font-bold tabular text-slate-900">{apercu.moyenne ?? '—'}</p><p className="text-[12px] text-slate-500">moyenne</p></div>
                <div className="card p-3"><p className="text-[22px] font-bold tabular text-slate-400">{apercu.vides}</p><p className="text-[12px] text-slate-500">sans note</p></div>
                <div className="card p-3"><p className={`text-[22px] font-bold tabular ${apercu.erreurs.length ? 'text-danger' : 'text-slate-400'}`}>{apercu.erreurs.length}</p><p className="text-[12px] text-slate-500">erreurs</p></div>
              </div>
              {apercu.erreurs.length > 0 && (
                <div className="card overflow-hidden max-h-48 overflow-y-auto">
                  {apercu.erreurs.map((e) => (
                    <div key={e.ligne} className="flex gap-3 px-4 py-2.5 border-b border-separator/40 last:border-0">
                      <AlertTriangle size={16} className="text-danger flex-shrink-0 mt-0.5" />
                      <div><p className="text-[13px] font-medium text-slate-900">Ligne {e.ligne} · {e.etudiant}</p><p className="text-[12px] text-slate-500">{e.messages.join(' · ')}</p></div>
                    </div>
                  ))}
                </div>
              )}
              <button onClick={importer} disabled={busy || !apercu.valides} className="btn-primary w-full min-h-[48px]">
                {busy ? <Spinner className="text-white" /> : `Enregistrer ${apercu.valides} note(s)`}
              </button>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
