/**
 * Audit d'homogénéité d'une page, exécuté dans le navigateur (testeur « homogénéité ») :
 * piles de polices (Fraunces pour les titres ; Mulish pour les textes, choix de la créatrice du
 * 28/11), italiques
 * (seulement les titres en Fraunces), textes sous 16 px, couleurs saturées (aucune dorure dans
 * l'interface), espacements sur la grille de 8 px, interlignage 1,6 du texte courant (et notes sur
 * la grille), paragraphes justifiés seulement sur tablette et ordinateur, avec césure et assez de
 * caractères par ligne pour qu'aucun trou ne se creuse entre les mots, et mesure des paragraphes
 * (75 caractères par ligne au plus).
 */
export interface DesignAudit {
  /** piles de polices des éléments qui portent du texte, telles que le navigateur les calcule */
  families: string[];
  /** italiques hors de la police des titres (les textes n'ont pas de face italique) */
  italics: string[];
  /** textes sous 16 px (le minimum du design system) */
  small: string[];
  saturated: string[];
  /** couleurs hors du noir et du blanc cassé (décision du 28/11 : deux couleurs, aucun gris, aucune opacité partielle) */
  grays: string[];
  spacing: string[];
  leading: string[];
  /** paragraphes justifiés (alignés à gauche sur téléphone, justifiés au-delà) */
  justified: string[];
  /** paragraphes justifiés dont un espace dépasse 2 fois l'espace normal, ou trop étroits (moins de 50 caractères par ligne) */
  gappy: string[];
  /** paragraphes de plusieurs lignes plus larges que 75 caractères */
  wide: string[];
  /** titres alignés à gauche dont le texte qui suit ne commence pas au même bord (à 2 px près) */
  misaligned: string[];
}

/** Exécutée dans la page. */
export function auditInPage(): DesignAudit {
  const describe = (el: Element) => {
    const cls = typeof (el as HTMLElement).className === "string" ? (el as HTMLElement).className.trim().split(/\s+/).slice(0, 2).join(".") : "";
    return `${el.tagName.toLowerCase()}${cls ? "." + cls : ""}`;
  };
  const shown = (el: Element) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return false;
    const cs = getComputedStyle(el);
    return cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0;
  };
  const skip = (el: Element) => Boolean(el.closest("svg, .sr-only, [data-audit-skip], .consent, script, style, noscript, canvas, video, iframe, nextjs-portal"));
  const ownText = (el: Element) => Array.from(el.childNodes).some((n) => n.nodeType === 3 && (n.textContent ?? "").trim().length > 1);
  // couleurs normalisées en sRGB par un canevas (les mélanges color-mix arrivent en oklab)
  const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
  const cache = new Map<string, number[]>();
  const rgb = (c: string) => {
    let v = cache.get(c);
    if (!v) {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = "rgba(0,0,0,0)";
      ctx.fillStyle = c;
      ctx.fillRect(0, 0, 1, 1);
      const d = ctx.getImageData(0, 0, 1, 1).data;
      v = [d[0], d[1], d[2], d[3] / 255];
      cache.set(c, v);
    }
    return v;
  };
  // chroma (écart entre la plus forte et la plus faible composante) : 0,05 pour le taupe, 0,37 pour l'ancien doré
  const saturation = (c: string) => {
    const [r, g, b, a = 1] = rgb(c);
    if (r === undefined || a < 0.05) return 0;
    return (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
  };
  const off8 = (v: number) => Math.abs(v) > 1.01 && Math.abs(v / 8 - Math.round(v / 8)) * 8 > 0.51;
  // deux couleurs seulement (28/11) : le noir #0A0A0A et le blanc cassé #F7F6F3, pleins ; une teinte
  // transparente à moitié ou une opacité partielle produisent du gris
  const PALETTE = [
    [10, 10, 10],
    [247, 246, 243],
  ];
  const horsPalette = (c: string) => {
    const [r, g, b, a = 1] = rgb(c);
    if (r === undefined || a < 0.02) return false;
    if (a < 0.98) return true;
    return !PALETTE.some(([pr, pg, pb]) => Math.abs(r - pr) <= 3 && Math.abs(g - pg) <= 3 && Math.abs(b - pb) <= 3);
  };

  const families = new Set<string>();
  const italics = new Set<string>();
  const small = new Set<string>();
  const saturated = new Set<string>();
  const grays = new Set<string>();
  const spacing = new Set<string>();
  const leading = new Set<string>();

  for (const el of Array.from(document.querySelectorAll("body *"))) {
    if (skip(el) || !shown(el)) continue;
    const cs = getComputedStyle(el);
    if (ownText(el)) {
      families.add(
        cs.fontFamily
          .split(",")
          .map((f) => f.replace(/["']/g, "").trim())
          .join(", "),
      );
      // l'italique appartient aux titres en Fraunces (petits titres en Fraunces 72pt Italic)
      if ((cs.fontStyle === "italic" || cs.fontStyle.startsWith("oblique")) && !/fraunces/i.test(cs.fontFamily)) italics.add(describe(el));
      const size = parseFloat(cs.fontSize);
      if (size > 0 && size < 15.9) small.add(`${describe(el)} ${cs.fontSize}`);
      // interlignage des paragraphes dans la police des textes : toujours sur la grille de 8 px ; 1,6
      // pour les chapeaux (20 → 32) ; le texte courant de 18 px prend la ligne de 32 px et les notes de
      // 16 px 24 px, car 18 × 1,6 et 16 × 1,6 sortiraient de la grille ; jamais plus lâche que 1,8
      if (el.tagName === "P" && /mulish/i.test(cs.fontFamily) && cs.textTransform !== "uppercase") {
        const lh = parseFloat(cs.lineHeight);
        const ratio = lh / size;
        if (off8(lh) || (size >= 19.5 && Math.abs(ratio - 1.6) > 0.02) || ratio < 1.45 || ratio > 1.8) leading.add(`${describe(el)} ${cs.fontSize}/${cs.lineHeight}`);
      }
    }
    for (const prop of ["color", "backgroundColor", "borderTopColor", "borderBottomColor", "borderLeftColor", "outlineColor"] as const) {
      const v = cs[prop];
      if (prop.startsWith("border") && cs[prop.replace("Color", "Width") as "borderTopWidth"] === "0px") continue;
      if (saturation(v) > 0.12) saturated.add(`${describe(el)} ${prop} ${v}`);
      if (prop === "outlineColor" && cs.outlineStyle === "none") continue;
      // la couleur du texte ne compte que pour un élément qui porte du texte
      if (prop === "color" && !ownText(el)) continue;
      if (horsPalette(v)) grays.add(`${describe(el)} ${prop} ${v}`);
    }
    const op = Number(cs.opacity);
    if (op > 0.02 && op < 0.98) grays.add(`${describe(el)} opacity ${op}`);
    if (cs.display === "inline" || cs.display === "contents") continue;
    const checks: [string, number][] = [
      ["margin-top", parseFloat(cs.marginTop)],
      ["margin-bottom", parseFloat(cs.marginBottom)],
      ["padding-top", parseFloat(cs.paddingTop)],
      ["padding-bottom", parseFloat(cs.paddingBottom)],
      ["padding-left", parseFloat(cs.paddingLeft)],
      ["padding-right", parseFloat(cs.paddingRight)],
    ];
    const ml = parseFloat(cs.marginLeft);
    const mr = parseFloat(cs.marginRight);
    if (Math.abs(ml - mr) > 0.5) checks.push(["margin-left", ml], ["margin-right", mr]);
    if (/flex|grid/.test(cs.display)) {
      if (cs.rowGap !== "normal") checks.push(["row-gap", parseFloat(cs.rowGap)]);
      if (cs.columnGap !== "normal") checks.push(["column-gap", parseFloat(cs.columnGap)]);
    }
    for (const [k, v] of checks) if (off8(v)) spacing.add(`${describe(el)} ${k} ${Math.round(v * 10) / 10}px`);
  }

  // ------------------------------------------------- alignement à gauche et mesure
  const justified: string[] = [];
  const gappy: string[] = [];
  const wide: string[] = [];
  for (const p of Array.from(document.querySelectorAll("p"))) {
    if (skip(p) || !shown(p) || !ownText(p)) continue;
    const cs = getComputedStyle(p);
    // capacité de la colonne en caractères : largeur / chasse moyenne du texte du paragraphe (sans
    // les coupures invisibles posées par la justification)
    const text = (p.textContent ?? "").replace(/\u00ad/g, "");
    ctx.font = `${cs.fontStyle === "normal" ? "" : `${cs.fontStyle} `}${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const advance = ctx.measureText(text).width / Math.max(1, text.length);
    const lines = Math.round(p.getBoundingClientRect().height / parseFloat(cs.lineHeight));
    const chars = Math.round(p.getBoundingClientRect().width / advance);
    if (lines > 1 && chars > 75) wide.push(`${describe(p)} ${chars} caractères`);
    if (cs.textAlign === "justify") {
      justified.push(describe(p));
      if (lines > 1) {
        // plus grand espace entre deux mots d'une même ligne (dernière ligne exclue), en espaces normaux
        const space = ctx.measureText(" ").width || 1;
        const rows: { y: number; boxes: [number, number][] }[] = [];
        const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          const node = walker.currentNode as Text;
          for (const m of node.data.matchAll(/[^\s\u00a0\u202f]+/g)) {
            const range = document.createRange();
            range.setStart(node, m.index);
            range.setEnd(node, m.index + m[0].length);
            for (const r of Array.from(range.getClientRects())) {
              if (!r.width) continue;
              const y = r.top + r.height / 2;
              let row = rows.find((x) => Math.abs(x.y - y) < r.height / 3);
              if (!row) rows.push((row = { y, boxes: [] }));
              row.boxes.push([r.left, r.right]);
            }
          }
        }
        rows.sort((a, b) => a.y - b.y);
        let widest = 0;
        for (const row of rows.slice(0, -1)) {
          const boxes = row.boxes.sort((a, b) => a[0] - b[0]);
          for (let i = 1; i < boxes.length; i++) widest = Math.max(widest, (boxes[i][0] - boxes[i - 1][1]) / space);
        }
        if (chars < 50 || widest > 2.05) gappy.push(`${describe(p)} ${chars} caractères, espace de ${widest.toFixed(2)} fois l'espace normal`);
      }
    }
  }

  // ------------------------------------------------- textes alignés sur leur titre
  // un titre aligné à gauche et le premier paragraphe qui le suit dans le même bloc commencent au
  // même bord, à 2 px près (cahier des modifications du 27/10)
  const misaligned: string[] = [];
  for (const h of Array.from(document.querySelectorAll("h1, h2, h3"))) {
    if (skip(h) || !shown(h) || !/^(left|start)$/.test(getComputedStyle(h).textAlign)) continue;
    let p: Element | null = null;
    let n = h.nextElementSibling;
    for (let i = 0; n && i < 3 && !p; i++, n = n.nextElementSibling) p = n.matches("p") ? n : n.querySelector(":scope > p");
    if (!p || skip(p) || !shown(p) || /^(center|right|end)$/.test(getComputedStyle(p).textAlign)) continue;
    const dx = Math.abs(p.getBoundingClientRect().left - h.getBoundingClientRect().left);
    if (dx > 2) misaligned.push(`${describe(h)} / ${describe(p)} ${Math.round(dx)} px`);
  }

  return {
    families: Array.from(families),
    italics: Array.from(italics),
    small: Array.from(small),
    saturated: Array.from(saturated),
    grays: Array.from(grays),
    spacing: Array.from(spacing),
    leading: Array.from(leading),
    justified,
    gappy,
    wide,
    misaligned,
  };
}
