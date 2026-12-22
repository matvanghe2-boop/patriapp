import React, { useMemo, useRef, useState } from "react";
import { UploadCloud, FileDown, Loader2, AlertTriangle, CheckCircle2, Wallet, Percent, TrendingUp, Sparkles, Trash2, Coins } from "lucide-react";
import { Card, CardLabel, GhostButton } from "./ui";
import {
  eur, pctPlain, corrigerPlusValueVente, generateOperationHash, sanitizeOperation, coutPosition, valeurPosition,
  applyOperationsToBourse, operationFigee, ventesDecouvertes, formatDateShort, uid,
} from "../lib/finance";
import { parseOperationPdf } from "../lib/api";
import TexteMasque from "./TexteMasque";
import ApercuImport from "./ApercuImport";
import OperationForm from "./OperationForm";
import OperationList from "./OperationList";
import OrderSimulator from "./OrderSimulator";
import ReparationJournal from "./ReparationJournal";
import ReconstruireHistorique from "./ReconstruireHistorique";
import { copieAvant } from "../lib/copieAvant";
import { useToast } from "../lib/ToastContext";
import { exporterOperationsCsv } from "../lib/exportOperations";
import { annoncerVoyage } from "../lib/voyage";


/**
 * Sous-onglet "Opérations" — le cœur comptable de Stratégie & Logs.
 *
 * Toute opération validée (import PDF ou saisie manuelle) met à jour de
 * façon atomique deux choses dans l'état `bourse` :
 *  - la position correspondante (quantité + PRU, via finance.js) ;
 *  - l'historique `bourse.operations` (source de vérité de la comptabilité).
 *
 * Anti-doublons : un `transactionId` déjà présent dans l'historique (ou un
 * hash généré à partir des données de l'ordre si l'ID est absent) rejette
 * l'import silencieusement — le fichier n'est jamais comptabilisé deux fois.
 *
 * Toutes les suppressions (opération, purge complète) passent par le Toast
 * Manager avec un bouton "Annuler" (5 secondes) plutôt qu'un window.confirm
 * bloquant — l'état précédent est capturé avant la mutation et restauré tel
 * quel si l'utilisateur clique sur Annuler.
 */
export default function Operations({ bourse, setBourse, presetOperation, onConsumePreset, onOpenThesis }) {
  // Mémoïsés : `x || []` crée un tableau neuf à chaque rendu, ce qui
  // invalidait les useMemo qui en dépendent.
  const positions = useMemo(() => bourse?.positions || [], [bourse]);
  const operations = useMemo(() => bourse?.operations || [], [bourse]);
  const { showToast } = useToast();

  const [formOpen, setFormOpen] = useState(false);
  const [formPreset, setFormPreset] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [importing, setImporting] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: "success"|"error", message }
  const fileInputRef = useRef(null);

  // Ouverture externe de la modale (passerelle Thèse ➔ Ordre).
  React.useEffect(() => {
    if (presetOperation) {
      // Effet de CHARGEMENT : Ouverture pilotée par le parent. Ne peut PAS passer
      // en ajustement pendant le rendu comme les autres : `onConsumePreset` met à
      // jour le parent, et React interdit de modifier un autre composant pendant
      // un rendu.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFormPreset({ asset: presetOperation.asset, type: presetOperation.type || "ACHAT" });
      setFormOpen(true);
      onConsumePreset?.();
    }
  }, [presetOperation, onConsumePreset]);

  /**
   * Applique un nouveau journal d'opérations à l'état `bourse`.
   *
   * C'est le SEUL chemin par lequel `operations` est modifié : positions,
   * PRU et poche de cash en sont systématiquement redéduits. Avant, chaque
   * ordre appliquait une petite retouche à `positions`, mais supprimer ou
   * modifier une opération ne rejouait rien — le journal et le portefeuille
   * divergeaient alors définitivement, sans moyen de les réconcilier.
   *
   * La ligne de base (créée à la première mutation) fige l'état existant :
   * les opérations déjà enregistrées et les positions/cash du jour ne sont
   * jamais réinterprétés, seules les opérations ajoutées ensuite sont
   * rejouées par-dessus.
   */
  const applyLedger = applyOperationsToBourse;

  /**
   * Dernier état connu, tenu à jour dans le fil des écritures.
   *
   * Un relevé PDF peut porter un achat PUIS la vente du même titre. Les deux
   * sont comptabilisés dans le même geste, avant tout nouveau rendu : contrôler
   * le second sur l'état affiché le refuserait faute de titres.
   */
  const dernier = useRef(bourse);
  React.useEffect(() => {
    dernier.current = bourse;
  }, [bourse]);
  const ecrire = (suite) => {
    dernier.current = suite(dernier.current);
    setBourse(suite);
  };

  const decrire = (op) => `la vente de ${op.quantity} ${op.asset} du ${formatDateShort(op.date)}`;

  /** Refuse un ajout qui laisserait une vente sans titres, la sienne ou une autre. */
  const refuserSiDecouvert = (nouvelle) => {
    const decouvertes = ventesDecouvertes(dernier.current, [nouvelle, ...(dernier.current?.operations || [])]);
    if (decouvertes.length === 0) return false;
    setFeedback({
      type: "error",
      message: decouvertes.includes(nouvelle)
        ? `Vente rejetée : quantité détenue insuffisante pour ${nouvelle.asset} au ${formatDateShort(nouvelle.date)}.`
        : `${nouvelle.type === "SPLIT" ? "Split refusé" : "Vente refusée"} : ${decrire(decouvertes[0])} n'aurait plus assez de titres. Vérifie la date, ou corrige d'abord cette vente.`,
    });
    return true;
  };

  // ─── Comptabilisation d'un ordre (commune import PDF / saisie manuelle) ──
  const dejaEnregistre = (order) => {
    const cle = order.transactionId || generateOperationHash(order);
    return (dernier.current?.operations || []).some((op) => (op.transactionId || generateOperationHash(op)) === cle);
  };

  const commitOperation = (order) => {
    if (dejaEnregistre(order)) {
      setFeedback({ type: "error", message: `Ordre déjà comptabilisé (${order.asset || order.type}, ${order.date}) — import ignoré.` });
      return false;
    }

    /*
     * Versement et retrait : traités AVANT tout ce qui suppose un titre.
     *
     * Le formulaire les envoie avec `asset: null` — ils ne portent sur aucune
     * ligne. Ils tombaient pourtant dans la branche des ordres et butaient sur
     * `order.asset.toUpperCase()` : l'exception partait dans le gestionnaire
     * d'événement, le formulaire restait ouvert, aucun message ne s'affichait
     * et rien n'était enregistré. C'est le « rien ne se passe » signalé, sur
     * un versement de 2 000 € depuis le compte courant. Et sans l'exception,
     * l'ordre aurait été traité comme une VENTE, rejetée faute de titres.
     */
    if (order.type === "VERSEMENT" || order.type === "RETRAIT") {
      const montant = Math.abs(Number(order.amount) || 0);
      const newOperation = sanitizeOperation({
        id: uid(), ...order, asset: null, amount: montant, montantNet: montant,
        quantity: null, price: null, fees: 0, plusValueRealisee: null,
      });
      ecrire((b) => applyLedger(b, [newOperation, ...(b.operations || [])]));
      setFeedback({
        type: "success",
        message: `${order.type === "VERSEMENT" ? "Versement" : "Retrait"} enregistré : ${order.type === "VERSEMENT" ? "+" : "−"}${eur(montant, 2)} sur la poche cash.`,
      });
      // Les pièces volent du compte courant vers l'enveloppe (voir voyage.js).
      if (order.type === "VERSEMENT") {
        annoncerVoyage({ de: "Compte courant", vers: bourse?.envelope || "PEA", montant, genre: "bourse" });
      }
      return true;
    }

    // Dividende / coupon perçu : crédite la poche de cash (via applyLedger),
    // ne touche à aucune position ni PRU.
    if (order.type === "DIVIDENDE") {
      const newOperation = sanitizeOperation({ id: uid(), ...order, montantNet: order.amount, plusValueRealisee: null });
      ecrire((b) => applyLedger(b, [newOperation, ...(b.operations || [])]));
      setFeedback({ type: "success", message: `Dividende enregistré : +${eur(order.amount, 2)} (${order.asset || "n/c"}).` });
      return true;
    }

    // Split : ni argent ni plus-value, seulement un nombre de titres.
    if (order.type === "SPLIT") {
      const newOperation = sanitizeOperation({ id: uid(), ...order, montantNet: 0, plusValueRealisee: null });
      if (refuserSiDecouvert(newOperation)) return false;
      ecrire((b) => applyLedger(b, [newOperation, ...(b.operations || [])]));
      setFeedback({ type: "success", message: `Split enregistré : ${order.asset}, ${order.ratio} titre(s) pour 1.` });
      return true;
    }

    const brut = order.quantity * order.price;
    const montantNet = order.type === "ACHAT" ? brut + (order.fees || 0) : brut - (order.fees || 0);
    // La plus-value n'est pas calculée ici : `applyLedger` la tire du rejeu, sur
    // le PRU que la ligne avait À LA DATE de la vente.
    const newOperation = sanitizeOperation({ id: uid(), ...order, montantNet, plusValueRealisee: null });
    if (refuserSiDecouvert(newOperation)) return false;

    // Les positions ne sont plus retouchées à la main ici : `applyLedger` les
    // redéduit intégralement du journal mis à jour.
    ecrire((b) => applyLedger(b, [newOperation, ...(b.operations || [])]));
    setFeedback({ type: "success", message: `Opération enregistrée : ${order.type} ${order.quantity} ${order.asset}.` });
    return true;
  };

  const [apercuImport, setApercuImport] = useState(null); // { lignes, aCompleter } : lu dans le PDF, pas encore enregistré
  const [reviewQueue, setReviewQueue] = useState([]); // ordres incomplets à finaliser manuellement, un par un

  // ─── Import PDF ────────────────────────────────────────────────────────────
  const handleFiles = async (fileList) => {
    const files = Array.from(fileList || []).filter((f) => f.type === "application/pdf");
    if (files.length === 0) return;
    setImporting(true);
    setFeedback(null);
    setApercuImport(null);
    const pendingReview = [];
    const lus = [];
    const dateDe = (o) => String(o.date);
    for (const file of files) {
      try {
        // `rawExcerpt` (extrait du texte brut, renvoyé en cas d'échec) n'est
        // pas lu : le contenu du relevé ne va dans aucun state.
        // Le fichier PDF lui-même (`file`) n'est jamais chargé via
        // URL.createObjectURL — il est lu en mémoire le temps de l'encodage
        // base64 (voir lib/api.js) puis relâché sans laisser de référence.
        const { orders = [] } = await parseOperationPdf(file);
        if (orders.length === 0) {
          setFeedback({ type: "error", message: `${file.name} : aucun mouvement reconnu dans ce document.` });
          continue;
        }
        const complets = orders.filter((order) => order.complete);
        pendingReview.push(...orders.filter((order) => !order.complete));
        // Du plus ancien au plus récent. Un relevé liste souvent à l'envers : on
        // le retourne d'abord, pour garder l'ordre des mouvements d'un même jour.
        if (complets.length > 1 && dateDe(complets[0]) > dateDe(complets.at(-1))) complets.reverse();
        lus.push(...complets.map((order) => ({ order, fichier: file.name, connu: dejaEnregistre(order) })));
      } catch (err) {
        setFeedback({ type: "error", message: `${file.name} : ${err.message}` });
      }
    }
    setImporting(false);
    if (lus.length === 0) {
      completerALaMain(pendingReview);
      return;
    }
    lus.sort((a, b) => dateDe(a.order).localeCompare(dateDe(b.order)));
    setApercuImport({ lignes: lus.map((l, cle) => ({ ...l, cle })), aCompleter: pendingReview });
  };

  /** Enregistre les ordres retenus dans l'aperçu, puis ouvre les incomplets. */
  const enregistrerImport = (retenus) => {
    const { aCompleter } = apercuImport;
    setApercuImport(null);
    // Second essai pour les refusés : une vente lue avant l'achat du même jour
    // n'avait pas encore ses titres.
    const recales = retenus.filter((order) => !commitOperation(order));
    const refuses = recales.filter((order) => !commitOperation(order)).length;
    setFeedback({
      type: refuses > 0 ? "error" : "success",
      message:
        `${retenus.length - refuses} mouvement(s) importé(s)` +
        (refuses > 0 ? `, ${refuses} laissé(s) de côté (déjà enregistrés, ou vente sans titres à sa date).` : "."),
    });
    completerALaMain(aCompleter);
  };

  /** Ordres dont il manque une donnée : le formulaire, pré-rempli, un par un. */
  const completerALaMain = (ordres) => {
    if (ordres.length === 0) return;
    const [first, ...rest] = ordres;
    setReviewQueue(rest);
    setFormPreset({ asset: first.asset || "", type: first.type === "DIVIDENDE" ? "ACHAT" : (first.type || "ACHAT"), ...first });
    setFormOpen(true);
    setFeedback({
      type: "error",
      message: `${ordres.length} ligne(s) incomplète(s) à compléter manuellement (formulaire pré-rempli).`,
    });
  };

  // Après validation/annulation d'une révision manuelle, on enchaîne sur la
  // ligne incomplète suivante s'il en reste dans la file.
  const advanceReviewQueue = () => {
    if (reviewQueue.length === 0) return;
    const [next, ...rest] = reviewQueue;
    setReviewQueue(rest);
    setFormPreset({ asset: next.asset || "", type: next.type === "DIVIDENDE" ? "ACHAT" : (next.type || "ACHAT"), ...next });
    setFormOpen(true);
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    handleFiles(e.dataTransfer.files);
  };

  // ─── KPIs ───────────────────────────────────────────────────────────────────
  const kpis = useMemo(() => {
    const totalFees = operations.reduce((s, op) => s + (op.fees || 0), 0);
    const totalVerse = operations
      .filter((op) => op.type === "ACHAT")
      .reduce((s, op) => s + op.quantity * op.price + (op.fees || 0), 0);
    const tauxEffort = totalVerse > 0 ? (totalFees / totalVerse) * 100 : 0;
    const plusValuesRealisees = operations.reduce((s, op) => s + (op.plusValueRealisee || 0), 0);
    const plusValuesLatentes = positions.reduce((s, p) => s + valeurPosition(p) - coutPosition(p), 0);
    const dividendesTotal = operations
      .filter((op) => op.type === "DIVIDENDE")
      .reduce((s, op) => s + (op.amount ?? op.montantNet ?? 0), 0);
    return { totalFees, tauxEffort, plusValuesRealisees, plusValuesLatentes, dividendesTotal };
  }, [operations, positions]);

  const editOperation = (order) => {
    const original = operations.find((op) => op.id === order.id);
    if (!original) return false;

    let updated;
    if (original.type === "AJUSTEMENT") {
      // Correction de solde : le montant est SIGNÉ, son sens fait partie de
      // l'information. Le forcer en valeur absolue, comme pour un versement,
      // transformerait une correction à la baisse en correction à la hausse.
      const amount = Number(order.amount ?? original.amount) || 0;
      updated = { ...original, date: order.date || original.date, amount, montantNet: amount };
    } else if (original.type === "VERSEMENT" || original.type === "RETRAIT") {
      // Mouvement de trésorerie : seul le montant (et la date) a un sens ;
      // le formulaire d'ordre ne sait pas les représenter, on préserve le type.
      const amount = Math.abs(Number(order.amount ?? original.amount) || 0);
      updated = { ...original, date: order.date || original.date, amount, montantNet: amount };
    } else if (order.type === "DIVIDENDE") {
      updated = sanitizeOperation({ ...order, montantNet: order.amount, plusValueRealisee: null });
    } else {
      const montantNet =
        order.type === "ACHAT" ? order.quantity * order.price + (order.fees || 0) : order.quantity * order.price - (order.fees || 0);
      // Une vente rejouée tire sa plus-value du rejeu. Celle que la ligne de base
      // a figée garde le PRU de son enregistrement, et suit le prix corrigé.
      const plusValueRealisee = order.type === "VENTE" ? corrigerPlusValueVente(original, order) ?? original.plusValueRealisee : null;
      // Le taux de change de l'ordre reste le sien tant qu'il porte sur le même titre.
      const fxRate = order.asset === original.asset ? original.fxRate : undefined;
      updated = sanitizeOperation({ ...order, montantNet, plusValueRealisee, fxRate });
    }

    const figee = operationFigee(bourse, order.id);
    const suivantes = operations.map((op) => (op.id === order.id ? updated : op));
    const [decouverte] = ventesDecouvertes(bourse, suivantes);
    if (decouverte) {
      setFeedback({
        type: "error",
        message: `Modification refusée : ${decrire(decouverte)} n'aurait plus assez de titres. Corrige ou supprime d'abord cette vente.`,
      });
      return false;
    }
    ecrire((b) => applyLedger(b, (b.operations || []).map((op) => (op.id === order.id ? updated : op))));
    setFeedback({
      type: "success",
      message: figee
        ? "Opération modifiée dans l'historique. Titres et cash ne bougent pas : ils ont été fixés après elle, par ta dernière saisie à la main."
        : "Opération modifiée — positions, PRU, cash et plus-values recalculés.",
    });
    return true;
  };

  const handleEditClick = (op) => {
    setFeedback(null);
    setFormPreset(op);
    setFormOpen(true);
  };

  // Suppression d'une opération — capture l'état précédent et propose un
  // Undo via le Toast Manager (5 secondes) plutôt qu'une confirmation
  // bloquante. Positions, PRU et cash sont redéduits du journal restant : une
  // suppression annule bien l'effet comptable de l'ordre, ce qui n'était pas
  // le cas avant (le journal changeait, le portefeuille non).
  const deleteOperation = (id) => {
    const rang = operations.findIndex((op) => op.id === id);
    if (rang < 0) return;
    const removed = operations[rang];
    const suivantes = operations.filter((op) => op.id !== id);
    const [decouverte] = ventesDecouvertes(bourse, suivantes);
    if (decouverte) {
      // En notification : le bandeau du haut est loin de la ligne qu'on vient de cliquer.
      showToast({ type: "error", message: `Suppression refusée : ${decrire(decouverte)} n'aurait plus assez de titres. Supprime d'abord cette vente.` });
      return;
    }
    const lignesPerdues = positions.length - applyLedger(bourse, suivantes).positions.length;
    ecrire((b) => applyLedger(b, (b.operations || []).filter((op) => op.id !== id)));
    showToast({
      message:
        `Opération supprimée : ${removed.type} ${removed.asset || ""}`.trim() +
        (lignesPerdues > 0 ? `. La ligne ${removed.asset} part avec elle.` : "."),
      // Remise à SA place : à date égale, c'est l'ordre de la liste qui dit
      // lequel de deux ordres est venu en premier.
      onUndo: () => {
        const remettre = (b) => {
          const remises = [...(b.operations || [])];
          remises.splice(Math.min(rang, remises.length), 0, removed);
          return remises;
        };
        // Le journal a pu changer entre-temps : ses titres sont peut-être déjà
        // revendus, ou l'achat dont elle dépend supprimé à son tour.
        const [prise] = ventesDecouvertes(dernier.current, remettre(dernier.current), bourse);
        if (prise) {
          showToast({ type: "error", message: `Annulation refusée : ${decrire(prise)} n'aurait plus assez de titres.` });
          return;
        }
        ecrire((b) => applyLedger(b, remettre(b), { modeles: positions }));
      },
    });
  };

  // Purge complète de l'historique — même logique d'Undo, on restaure le
  // tableau entier tel quel si l'utilisateur annule.
  const clearAllOperations = () => {
    if (operations.length === 0) return;
    const previousOperations = operations;
    const lignesPerdues = positions.length - applyLedger(bourse, []).positions.length;
    copieAvant("avant d'effacer le journal");
    ecrire((b) => applyLedger(b, []));
    showToast({
      message:
        `Historique effacé (${previousOperations.length} opération(s))` +
        (lignesPerdues > 0 ? `. ${lignesPerdues} ligne(s) achetée(s) par ces ordres partent avec eux.` : "."),
      onUndo: () => ecrire((b) => applyLedger(b, previousOperations, { modeles: positions })),
    });
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Simulateur d'ordre — calculs instantanés avant de passer un ordre.
          Il recevait `bourse`/`bourseTotal`, deux props que le composant
          n'attend pas : `positions` retombait sur son tableau vide par défaut
          et le simulateur se masquait tout seul, sans la moindre erreur. */}
      <OrderSimulator positions={positions} cashPocket={bourse?.cash_pocket || 0} />

      {/* Réparation du journal — ne s'affiche QUE s'il y a quelque chose à
          réparer : une carte permanente « tout va bien » n'apprend rien et
          finit par être ignorée le jour où elle a quelque chose à dire. */}
      <ReparationJournal bourse={bourse} setBourse={setBourse} appliquerJournal={applyLedger} />
      <ReconstruireHistorique bourse={bourse} setBourse={setBourse} />

      {/* En-tête d'action & import */}
      <Card>
        <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
          <CardLabel icon={UploadCloud}>Import & saisie</CardLabel>
          <div className="flex items-center gap-2 flex-wrap">
            {/* Le journal n'était consultable qu'à l'écran, alors que c'est la
                pièce à ressortir pour la déclaration ou un changement de
                courtier. */}
            <GhostButton
              icon={FileDown}
              theme="rose"
              disabled={operations.length === 0}
              onClick={() => exporterOperationsCsv(operations)}
            >
              Exporter en CSV
            </GhostButton>
            <GhostButton onClick={() => { setFeedback(null); setFormPreset(null); setFormOpen(true); }} theme="cyan">
              Nouvelle Opération
            </GhostButton>
          </div>
        </div>

        <div
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-8 text-center cursor-pointer transition-colors ${
            dragOver ? "border-cyan-400/70 bg-cyan-500/5" : "border-slate-700 hover:border-slate-600"
          }`}
        >
          {importing ? (
            <Loader2 size={26} className="text-cyan-300 animate-spin" />
          ) : (
            <UploadCloud size={26} className="text-slate-500" />
          )}
          <p className="text-sm text-slate-300">
            Glisse-dépose tes documents PDF ici (avis d'opéré, relevé de titres, relevé d'espèces, relevé de coupons/dividendes — Boursorama, Fortuneo, Bourse Direct)
          </p>
          <p className="text-xs text-slate-500">ou clique pour sélectionner un fichier</p>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf"
            multiple
            className="hidden"
            onChange={(e) => { handleFiles(e.target.files); e.target.value = ""; }}
          />
        </div>

        {apercuImport && (
          <ApercuImport
            lignes={apercuImport.lignes}
            incomplets={apercuImport.aCompleter.length}
            onValider={enregistrerImport}
            onAnnuler={() => setApercuImport(null)}
          />
        )}

        {feedback && (
          <div
            className={`mt-3 flex items-center gap-2 text-xs rounded-lg border px-3 py-2 ${
              feedback.type === "success"
                ? "text-emerald-300 border-emerald-500/30 bg-emerald-500/10"
                : "text-amber-300 border-amber-500/30 bg-amber-500/10"
            }`}
          >
            {feedback.type === "success" ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
            <span><TexteMasque>{feedback.message}</TexteMasque></span>
          </div>
        )}
      </Card>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Card>
          <CardLabel icon={Wallet}>Frais totaux</CardLabel>
          <div className="font-data text-xl font-bold text-slate-100 ghost-blur">{eur(kpis.totalFees, 2)}</div>
        </Card>
        <Card>
          <CardLabel icon={Percent}>Taux d'effort des frais</CardLabel>
          <div className={`font-data text-xl font-bold ${kpis.tauxEffort < 0.5 ? "text-emerald-400" : "text-amber-400"}`}>
            {pctPlain(kpis.tauxEffort, 2)}
          </div>
          <p className="text-micro text-slate-500 mt-0.5">Objectif pro : &lt; 0,5 %</p>
        </Card>
        <Card>
          <CardLabel icon={Sparkles}>Plus-values réalisées</CardLabel>
          <div className={`font-data text-xl font-bold ghost-blur ${kpis.plusValuesRealisees >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
            {eur(kpis.plusValuesRealisees, 2)}
          </div>
        </Card>
        <Card>
          <CardLabel icon={TrendingUp}>Plus-values latentes</CardLabel>
          <div className={`font-data text-xl font-bold ghost-blur ${kpis.plusValuesLatentes >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
            {eur(kpis.plusValuesLatentes, 2)}
          </div>
          <p className="text-micro text-slate-500 mt-0.5">Rappel virtuel — onglet Bourse</p>
        </Card>
        <Card>
          <CardLabel icon={Coins}>Dividendes totaux</CardLabel>
          <div className="font-data text-xl font-bold text-cyan-300 ghost-blur">{eur(kpis.dividendesTotal, 2)}</div>
        </Card>
      </div>

      {/* Historique */}
      <Card>
        <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
          <CardLabel icon={UploadCloud}>Historique des opérations</CardLabel>
          {operations.length > 0 && (
            <button onClick={clearAllOperations} className="btn-flash flex items-center gap-1.5 text-xs text-slate-500 hover:text-rose-400 transition-colors">
              <Trash2 size={13} /> Tout effacer
            </button>
          )}
        </div>
        <OperationList operations={operations} onRowClick={(op) => onOpenThesis?.(op.asset)} onDelete={deleteOperation} onEdit={handleEditClick} />
      </Card>

      <OperationForm
        open={formOpen}
        onClose={() => { setFormOpen(false); advanceReviewQueue(); }}
        onSubmit={(order) => {
          const ok = order.id ? editOperation(order) : commitOperation(order);
          if (ok) { setFormOpen(false); advanceReviewQueue(); }
        }}
        positions={positions}
        preset={formPreset}
        erreur={feedback?.type === "error" ? feedback.message : null}
      />
    </div>
  );
}
