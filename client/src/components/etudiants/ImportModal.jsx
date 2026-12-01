import { useState } from 'react';
import { FileSpreadsheet, Download, Upload, CheckCircle2, AlertTriangle, KeyRound } from 'lucide-react';
import toast from 'react-hot-toast';
import Modal from '../ui/Modal';
import { Spinner } from '../ui/Loader';
import { etudiantAPI } from '../../services/api';
import { downloadBlob } from '../../utils/helpers';

// Neutralise les formules dans un CSV ouvert par Excel (« injection CSV »)
const cellule = (v) => {
  const s = String(v ?? '');
  const sur = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${sur.replace(/"/g, '""')}"`;
};

const telechargerIdentifiants = (comptes) => {
  const lignes = [['Matricule', 'Nom', 'Prénom', 'Filière', 'Email', 'Mot de passe temporaire'],
    ...comptes.map((c) => [c.matricule, c.nom, c.prenom, c.filiere, c.email, c.motDePasse])];
  const csv = `﻿${lignes.map((l) => l.map(cellule).join(';')).join('\r\n')}`;
  downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `identifiants_portail_${new Date().toISOString().slice(0, 10)}.csv`);
};

/** Import Excel en 3 étapes : modèle → aperçu (aucune écriture) → import des lignes valides. */
export default function ImportModal({ isOpen, onClose, onImported }) {
  const [fichier, setFichier] = useState(null);
  const [apercu, setApercu] = useState(null);
  const [resultat, setResultat] = useState(null);
  const [busy, setBusy] = useState(false);

  const fermer = () => { if (busy) return; setFichier(null); setApercu(null); setResultat(null); onClose(); };

  const modele = async () => {
    try { downloadBlob(await etudiantAPI.modeleImport(), 'modele_import_etudiants.xlsx'); }
    catch { toast.error('Téléchargement impossible'); }
  };

  const analyser = async (f) => {
    setFichier(f); setApercu(null); setResultat(null);
    if (!f) return;
    setBusy(true);
    try { setApercu(await etudiantAPI.importer(f, 'apercu')); }
    catch (e) { toast.error(e.error || 'Fichier illisible'); setFichier(null); }
    finally { setBusy(false); }
  };

  const importer = async () => {
    setBusy(true);
    try {
      const r = await etudiantAPI.importer(fichier, 'import');
      setResultat(r); setApercu(null);
      toast.success(`${r.crees} étudiant(s) inscrit(s)`);
      onImported?.();
    } catch (e) { toast.error(e.error || 'Import impossible'); }
    finally { setBusy(false); }
  };

  return (
    <Modal isOpen={isOpen} onClose={fermer} title="Importer des étudiants" size="lg">
      {resultat ? (
        <div className="space-y-4 text-center py-2">
          <CheckCircle2 size={48} className="mx-auto text-success" />
          <p className="text-[22px] font-bold text-slate-900">{resultat.crees} étudiant(s) inscrit(s)</p>
          {resultat.ignores > 0 && <p className="text-[14px] text-slate-500">{resultat.ignores} ligne(s) ignorée(s) : corrigez-les puis importez un fichier ne contenant que ces lignes.</p>}
          {resultat.comptes.length > 0 && (
            <div className="card p-4 text-left space-y-3">
              <div className="text-[14px] text-slate-700 flex gap-2"><KeyRound size={18} className="text-primary-600 flex-shrink-0 mt-0.5" />
                <p>{resultat.comptes.length} accès portail créé(s). <strong>Téléchargez les identifiants maintenant</strong> : les mots de passe ne seront plus affichés.</p></div>
              <button onClick={() => telechargerIdentifiants(resultat.comptes)} className="btn-primary w-full"><Download size={16} /> Identifiants (CSV pour Excel)</button>
              <p className="text-[12px] text-slate-400">Fichier confidentiel : à distribuer individuellement puis à supprimer.</p>
            </div>
          )}
          <button onClick={fermer} className="btn-secondary w-full">Terminer</button>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="card p-4 flex items-center gap-3">
            <span className="w-9 h-9 rounded-lg bg-[#1D6F42] text-white flex items-center justify-center flex-shrink-0"><FileSpreadsheet size={18} /></span>
            <div className="flex-1 min-w-0">
              <p className="text-[15px] font-semibold text-slate-900">1. Téléchargez le modèle</p>
              <p className="text-[13px] text-slate-500">Vos filières et niveaux y sont proposés en listes déroulantes.</p>
            </div>
            <button onClick={modele} className="btn-secondary !min-h-[36px] text-[13px]"><Download size={15} /> Modèle</button>
          </div>

          <label className={`flex flex-col items-center justify-center gap-2 p-6 rounded-2xl border-2 border-dashed border-separator cursor-pointer hover:bg-slate-400/5 ${busy ? 'opacity-60 pointer-events-none' : ''}`}>
            {busy ? <Spinner size={24} className="text-primary-600" /> : <Upload size={24} className="text-primary-600" />}
            <span className="text-[15px] font-semibold text-slate-900">2. Déposez le fichier rempli</span>
            <span className="text-[13px] text-slate-500">{fichier ? fichier.name : 'Excel (.xlsx) ou CSV — 3 000 étudiants maximum'}</span>
            <input type="file" accept=".xlsx,.csv" className="sr-only" onChange={(e) => { analyser(e.target.files?.[0] || null); e.target.value = ''; }} />
          </label>

          {apercu && (
            <div className="space-y-3">
              <p className="text-[15px] font-semibold text-slate-900">3. Vérifiez avant d'importer</p>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="card p-3"><p className="text-[22px] font-bold tabular text-slate-900">{apercu.total}</p><p className="text-[12px] text-slate-500">lignes lues</p></div>
                <div className="card p-3"><p className="text-[22px] font-bold tabular text-success">{apercu.valides}</p><p className="text-[12px] text-slate-500">prêtes</p></div>
                <div className="card p-3"><p className={`text-[22px] font-bold tabular ${apercu.erreurs.length ? 'text-danger' : 'text-slate-400'}`}>{apercu.erreurs.length}</p><p className="text-[12px] text-slate-500">à corriger</p></div>
              </div>
              {apercu.avertissement && <p className="text-[13px] text-warning">{apercu.avertissement}</p>}

              {apercu.erreurs.length > 0 && (
                <div className="card overflow-hidden max-h-56 overflow-y-auto">
                  {apercu.erreurs.map((e) => (
                    <div key={e.ligne} className="flex gap-3 px-4 py-2.5 border-b border-separator/40 last:border-0">
                      <AlertTriangle size={16} className="text-danger flex-shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-slate-900">Ligne {e.ligne} · {e.etudiant}</p>
                        <p className="text-[12px] text-slate-500">{e.messages.join(' · ')}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {apercu.apercu.length > 0 && (
                <div className="card overflow-x-auto max-h-48">
                  <table className="w-full">
                    <thead><tr><th className="table-header">Ligne</th><th className="table-header">Étudiant</th><th className="table-header">Filière</th><th className="table-header">Niveau</th><th className="table-header">Accès</th></tr></thead>
                    <tbody>
                      {apercu.apercu.slice(0, 20).map((v) => (
                        <tr key={v.ligne} className="table-row">
                          <td className="table-cell text-slate-400">{v.ligne}</td>
                          <td className="table-cell">{v.nom} {v.prenom}</td>
                          <td className="table-cell">{v.filiere}</td>
                          <td className="table-cell">{v.niveau || '—'}</td>
                          <td className="table-cell">{v.acces ? 'oui' : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <button onClick={importer} disabled={busy || apercu.valides === 0} className="btn-primary w-full min-h-[48px]">
                {busy ? <Spinner className="text-white" /> : `Importer ${apercu.valides} étudiant(s)${apercu.erreurs.length ? ` — ${apercu.erreurs.length} ligne(s) ignorée(s)` : ''}`}
              </button>
              <p className="text-[12px] text-slate-400 text-center">Les lignes en erreur ne sont pas importées. Vous pourrez les corriger et les réimporter.</p>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
