# DeepSea · Sector AL-IX
Prototipo italiano e mobile-first per consultare le carte e costruire flotte **Raid**. Progetto indipendente, non ufficiale.

## Avvio
Usa Node 22.13+ (Node 22 LTS consigliato).
```sh
npm ci
npm run dev
```
`npm test` controlla il List Builder; `npm run check` controlla i tipi; `npm run build` produce il sito statico in `dist/`. Su Vercel seleziona il preset Astro, con la root del repository e Node 22. Non servono database, segreti o variabili d'ambiente.

## Giro di prova
1. Nel catalogo seleziona **Navy Deserter** come capitano e aggiungi **Boat** e **Captain’s Mate**.
2. In Lista seleziona Captain’s Mate come Primo ufficiale. Il totale è **5 FP e 600 G**.
3. Salva e riapri la lista da **Le mie liste**. I dati non vengono sincronizzati tra i dispositivi.

## Immagini e fonti
Le 161 schede mostrano immagini WebP ritagliate da Cards.pdf, usate con autorizzazione di Bishok e disponibili in public/cards. Il PDF sorgente resta fuori dalla repo. Se una risorsa WebP manca, la scheda consente ancora di aprire la copia locale di Cards.pdf come ripiego.

Il catalogo in `src/data/catalog-data.json` contiene 161 voci da Cards.pdf, con pagina, posizione e immagine WebP per ciascuna. I retro non sono schede e il duplicato di Modified Diving Suit compare una sola volta. Le due versioni di Modified Short Cannon restano separate. La logica Raid è separata in `src/data/raid.ts`: Manuale Base, sezione Create Your Fleet (p. 75), limite 25 FP e nessun tetto al Gold. I controlli base non sostituiscono il regolamento: in particolare non verificano configurazione delle navi, imbarco, equipaggiamento, eccezioni scenario o campagna. Il Primo ufficiale è assegnato manualmente dall'equipaggio; il builder non certifica l'idoneità del personaggio per ogni scenario. Armi, fauna, carte regola e profili che richiedono regole speciali sono di sola consultazione. Le 95 voci abilitate nel builder sono soggette ai controlli base Raid; il filtro dedicato le distingue dal resto del catalogo. Il progetto preserva gli ID già in uso nelle liste salvate.

## Consultazione e deploy
In **Le mie liste**, apri una lista salvata per la scheda partita in sola lettura. Usa **Modifica lista** per tornare alla composizione. Il tema segue il sistema finche non scegli Chiaro o Scuro: la scelta resta nel browser.

Vercel usa il preset Astro con npm ci e npm run build, output statico in dist e nessuna variabile di ambiente obbligatoria. Il file vercel.json imposta la cache lunga solo per gli asset Astro con hash; le carte WebP hanno cache breve con rivalidazione per permettere correzioni. Non serve un adapter SSR. Il PDF sorgente resta fuori dalla repo. Testa la build pubblicabile con npm run preview.

## Interface language
English is the default. Use EN / IT / FR in the header to change the interface language. The preference is saved locally; original card names, artwork and saved list names are unchanged.

## SEO and social sharing

The default canonical origin is `https://deepsea-astro.vercel.app/`. Set the optional build-time `SITE_URL` to the canonical production URL if the domain changes. Vercel Preview deployments have `noindex` and still point to the canonical production URL. EN / IT / FR is a browser preference, not a second indexable URL.

`src/components/Seo.astro` renders the page metadata, social tags and WebApplication JSON-LD. The home page also includes WebSite microdata. The favicon source is `public/favicon.svg`; the editable social cover is `design/social-card.svg` and its published export is `public/social-card.png` (1200 x 630).

## Frenzy

Use the list mode selector in Fleet or Catalog. Frenzy accepts all unit and equipment profiles, adds wildlife alongside ships and vehicles, and shows equipment separately in the match sheet. FP and Gold are totals from the catalog, with no Raid caps or eligibility checks; equipment is listed separately and is not assigned to a specific ship. The two rules-only cards remain reference material. Older lists still open as Raid, and switching back to Raid never discards Frenzy-only entries.
