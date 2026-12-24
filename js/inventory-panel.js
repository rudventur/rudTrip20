(function () {
  const KEY = "rudTrip20.inventory.v2";
  const host = document.getElementById("inventory");
  if (!host) return;

  function uid() { return Math.random().toString(36).slice(2, 8); }
  function blank() {
    return {
      bags: [
        { id: uid(), name: "On body", mode: "on-body", items: [] },
        { id: uid(), name: "Luggage", mode: "stationary", items: [] },
        { id: uid(), name: "Wish.list", mode: "stationary", items: [] }
      ]
    };
  }
  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || "null");
      if (raw && Array.isArray(raw.bags)) return raw;
    } catch {}
    try {
      const old = JSON.parse(localStorage.getItem("rudTrip20.inventory.v1") || "null");
      if (old && (old.body || old.luggage || old.wish)) {
        const data = blank();
        data.bags[0].items = (old.body || []).map((name) => ({ id: uid(), name }));
        data.bags[1].items = (old.luggage || []).map((name) => ({ id: uid(), name }));
        data.bags[2].items = (old.wish || []).map((name) => ({ id: uid(), name }));
        return data;
      }
    } catch {}
    const fresh = blank();
    save(fresh); // first visit: keep the same bag ids, so "Add item" finds its bag
    return fresh;
  }
  function save(data) {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {}
  }

  const SLOTS = [
    ["head", "Head", "🎩"],
    ["eyes", "Eyes", "🕶️"],
    ["neck", "Neck", "🧣"],
    ["torso", "Torso", "🧥"],
    ["hands", "Hands", "🧤"],
    ["back", "Back", "🎒"],
    ["legs", "Legs", "👖"],
    ["feet", "Feet", "👢"]
  ];
  const EMOJI = { hat:"🎩", cap:"🧢", glasses:"🕶️", scarf:"🧣", coat:"🧥", jacket:"🧥", shirt:"👕", gloves:"🧤", bag:"🎒", pack:"🎒", trousers:"👖", pants:"👖", boots:"👢", shoes:"👟", watch:"⌚", ring:"💍" };
  function emojiFor(name) {
    const n = (name || "").toLowerCase();
    for (const [word, emoji] of Object.entries(EMOJI)) if (n.includes(word)) return emoji;
    return "📦";
  }
  function figure(bag, data) {
    const wrap = document.createElement("div");
    wrap.className = "vitru";
    wrap.innerHTML = `<svg viewBox="0 0 120 140" aria-label="Vitruvian figure"><circle cx="60" cy="70" r="52" fill="none" stroke="#c4b06a" stroke-width="1"/><rect x="18" y="16" width="84" height="108" fill="none" stroke="#8a6a32" stroke-width="1"/><circle cx="60" cy="28" r="8" fill="none" stroke="#e6d3a3"/><line x1="60" y1="36" x2="60" y2="78" stroke="#e6d3a3"/><line x1="28" y1="50" x2="92" y2="50" stroke="#e6d3a3"/><line x1="36" y1="78" x2="84" y2="78" stroke="#e6d3a3"/><line x1="60" y1="78" x2="40" y2="112" stroke="#e6d3a3"/><line x1="60" y1="78" x2="80" y2="112" stroke="#e6d3a3"/></svg>`;
    const grid = document.createElement("div");
    grid.className = "body-boxes";
    const worn = bag.worn || {};
    SLOTS.forEach(([key, label, fallback]) => {
      const box = document.createElement("button");
      box.type = "button";
      box.className = "body-box";
      const used = worn[key];
      box.textContent = (used ? emojiFor(used) : fallback) + " " + label;
      box.title = used || "empty " + label.toLowerCase();
      box.addEventListener("click", () => {
        const names = bag.items.map((it) => it.name);
        const pick = prompt(label + " equipment. Type a name, or blank to clear.\nIn this bag: " + (names.join(", ") || "none"), used || "");
        if (pick == null) return;
        const next = load();
        const found = next.bags.find((b) => b.id === bag.id);
        if (!found) return;
        found.worn = found.worn || {};
        if (!pick.trim()) delete found.worn[key];
        else found.worn[key] = pick.trim();
        save(next);
        paint();
      });
      grid.appendChild(box);
    });
    wrap.appendChild(grid);
    return wrap;
  }

  // ── Product pictures for items that are links (added) ──
  // Order: a picture link the user pasted by hand → the link itself if it is a
  // picture → Amazon product picture from the product code → the page's own
  // preview picture (og:image) through microlink.io (free, works from the
  // browser) → the shop's small icon → the emoji. Answers are kept in
  // localStorage so each link is looked up only once.
  const PIC_KEY = "rudTrip20.inventory.pictures.v1";
  const PIC_RETRY_MS = 24 * 3600 * 1000;
  const picPending = {};
  function picCache() { try { return JSON.parse(localStorage.getItem(PIC_KEY) || "{}") || {}; } catch { return {}; } }
  function picCacheSet(url, entry) {
    try { const c = picCache(); c[url] = entry; localStorage.setItem(PIC_KEY, JSON.stringify(c)); } catch {}
  }
  function linkIn(text) {
    const m = String(text || "").match(/https?:\/\/[^\s<>"']+/i);
    if (m) return m[0].replace(/[),.]+$/, "");
    const bare = String(text || "").trim().match(/^((?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|co\.uk|de|fr|pl|net|org|it|es|nl|eu|ca|com\.au)(?:\/[^\s]*)?)$/i);
    return bare ? "https://" + bare[1] : null;
  }
  function isPictureLink(url) {
    try { return /\.(png|jpe?g|gif|webp|avif|bmp|svg)$/i.test(new URL(url).pathname); } catch { return false; }
  }
  function amazonPicture(url) {
    try {
      const u = new URL(url);
      if (!/(^|\.)(amazon\.[a-z.]+|amzn\.[a-z]+|a\.co)$/i.test(u.hostname)) return null;
      const m = u.pathname.match(/\/(?:dp|gp\/product|gp\/aw\/d|product|ASIN)\/([A-Z0-9]{10})(?:[\/?]|$)/i) || u.pathname.match(/\/([A-Z0-9]{10})(?:[\/?]|$)/);
      return m ? "https://images-na.ssl-images-amazon.com/images/P/" + m[1].toUpperCase() + ".jpg" : null;
    } catch { return null; }
  }
  function shopIcon(url) {
    try { return "https://www.google.com/s2/favicons?domain=" + encodeURIComponent(new URL(url).hostname) + "&sz=64"; } catch { return null; }
  }
  // Resolves true when the address really loads as a picture (and is not a 1x1 blank).
  function loadsAsPicture(src) {
    return new Promise((done) => {
      if (!src) return done(false);
      const im = new Image();
      const t = setTimeout(() => done(false), 15000);
      im.onload = () => { clearTimeout(t); done(im.naturalWidth > 2 && im.naturalHeight > 2); };
      im.onerror = () => { clearTimeout(t); done(false); };
      im.src = src;
    });
  }
  async function previewPicture(url) {
    try {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), 20000);
      const res = await fetch("https://api.microlink.io/?url=" + encodeURIComponent(url), { signal: ctl.signal });
      clearTimeout(t);
      const j = await res.json().catch(() => null);
      if (!j || j.status !== "success" || !j.data) return null;
      const title = String(j.data.title || "");
      // Bot-check pages are not the product.
      if (/challenge|captcha|access denied|robot|error page|pardon our interruption/i.test(title + " " + (j.data.url || ""))) return null;
      const img = j.data.image && j.data.image.url;
      return img && /^https?:\/\//i.test(img) ? img : null;
    } catch { return null; }
  }
  async function findPicture(item, url) {
    if (item.picture) return { src: item.picture, kind: "hand" };
    if (isPictureLink(url)) return { src: url, kind: "direct" };
    const cached = picCache()[url];
    if (cached && (cached.src || Date.now() - (cached.at || 0) < PIC_RETRY_MS)) return cached;
    if (picPending[url]) return picPending[url];
    picPending[url] = lookupPicture(url).finally(() => { delete picPending[url]; });
    return picPending[url];
  }
  async function lookupPicture(url) {
    let found = null;
    const amz = amazonPicture(url);
    if (amz && await loadsAsPicture(amz)) found = { src: amz, kind: "amazon" };
    if (!found) {
      const og = await previewPicture(url);
      if (og && await loadsAsPicture(og)) found = { src: og, kind: "preview" };
    }
    const entry = found ? { src: found.src, kind: found.kind, at: Date.now() } : { src: null, kind: "none", at: Date.now() };
    picCacheSet(url, entry);
    return entry;
  }
  function setThumb(thumb, src, kind, url) {
    thumb.innerHTML = "";
    thumb.dataset.kind = kind;
    if (src) {
      const a = document.createElement("a");
      a.href = url; a.target = "_blank"; a.rel = "noopener";
      a.title = "Open the product link";
      const img = document.createElement("img");
      img.src = src; img.alt = "product picture"; img.loading = "lazy"; img.referrerPolicy = "no-referrer";
      img.className = "inv-pic" + (kind === "icon" ? " inv-pic-icon" : "");
      img.addEventListener("error", () => { if (kind !== "icon") setThumb(thumb, shopIcon(url), "icon", url); else { thumb.textContent = "📦"; thumb.dataset.kind = "emoji"; } });
      a.appendChild(img);
      thumb.appendChild(a);
    } else {
      thumb.textContent = "📦";
    }
  }
  function pictureBox(bag, item) {
    const url = linkIn(item.name);
    if (!url && !item.picture) return null;
    const wrap = document.createElement("div");
    wrap.className = "inv-picbox";
    const thumb = document.createElement("div");
    thumb.className = "inv-thumb";
    thumb.textContent = "⏳";
    thumb.dataset.kind = "loading";
    const hand = document.createElement("button");
    hand.type = "button";
    hand.className = "inv-picbtn";
    hand.textContent = item.picture ? "🖼️ change picture" : "🖼️ picture link";
    hand.title = "Paste a link to the picture, if the shop does not give one";
    hand.addEventListener("click", () => {
      const pick = prompt("Paste a link to the picture of this product.\nLeave blank to go back to the automatic picture.", item.picture || "");
      if (pick == null) return;
      const next = load();
      const fb = next.bags.find((b) => b.id === bag.id);
      const fi = fb && fb.items.find((it) => it.id === item.id);
      if (!fi) return;
      const v = pick.trim();
      if (v && /^https?:\/\//i.test(v)) fi.picture = v; else delete fi.picture;
      save(next);
      paint();
    });
    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "inv-picbtn";
    retry.textContent = "↻";
    retry.title = "Look for the picture again";
    retry.addEventListener("click", () => {
      try { const c = picCache(); if (url) delete c[url]; localStorage.setItem(PIC_KEY, JSON.stringify(c)); } catch {}
      paint();
    });
    wrap.append(thumb, hand, retry);
    (async () => {
      let res;
      if (!url) res = { src: item.picture, kind: "hand" };
      else res = await findPicture(item, url);
      if (!thumb.isConnected) return;
      if (res.src) setThumb(thumb, res.src, res.kind, url || res.src);
      else {
        const icon = url && shopIcon(url);
        if (icon && await loadsAsPicture(icon)) setThumb(thumb, icon, "icon", url);
        else { thumb.textContent = "📦"; thumb.dataset.kind = "emoji"; }
      }
    })();
    return wrap;
  }

  // Same header as every panel: title + hide / show toggle (js/panel-toggle.js)
  function panelHead(id, text) {
    const head = document.createElement("div");
    head.className = "sf-phead";
    const title = document.createElement("span");
    title.className = "sf-ptitle";
    title.textContent = text;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "sf-ptoggle";
    btn.dataset.panelToggle = id;
    btn.innerHTML = '<span class="sf-pt-icon"></span><span class="sf-pt-label"></span>';
    head.append(title, btn);
    return head;
  }

  function paint() {
    const data = load();
    host.innerHTML = "";
    host.appendChild(panelHead("inventory", "🎒 Inventory"));
    const body = document.createElement("div");
    body.className = "sf-pbody";
    host.appendChild(body);

    const menu = document.createElement("details");
    menu.className = "inv-menu";
    menu.open = true;
    const sum = document.createElement("summary");
    sum.textContent = "New";
    menu.appendChild(sum);
    const newItem = document.createElement("input");
    newItem.placeholder = "new item";
    const newBag = document.createElement("input");
    newBag.placeholder = "new luggage name";
    const addItem = document.createElement("button");
    addItem.type = "button";
    addItem.textContent = "Add item to first bag";
    addItem.addEventListener("click", () => {
      const name = newItem.value.trim();
      if (!name) return;
      const next = load();
      if (!next.bags.length) next.bags.push({ id: uid(), name: "Luggage", mode: "stationary", items: [] });
      next.bags[0].items.push({ id: uid(), name });
      save(next);
      newItem.value = "";
      paint();
    });
    const addBag = document.createElement("button");
    addBag.type = "button";
    addBag.textContent = "New luggage";
    addBag.addEventListener("click", () => {
      const name = newBag.value.trim() || "Luggage";
      const next = load();
      next.bags.push({ id: uid(), name, mode: "stationary", items: [] });
      save(next);
      paint();
    });
    menu.append(newItem, newBag, addItem, addBag);
    body.appendChild(menu);

    data.bags.forEach((bag) => {
      const details = document.createElement("details");
      details.className = "inv-bag";
      details.open = true;
      const summary = document.createElement("summary");
      summary.textContent = bag.name + " · " + (bag.mode === "on-body" ? "on-body" : "stationary");
      details.appendChild(summary);

      const nameInput = document.createElement("input");
      nameInput.value = bag.name;
      nameInput.addEventListener("change", () => {
        const next = load();
        const found = next.bags.find((b) => b.id === bag.id);
        if (!found) return;
        found.name = nameInput.value.trim() || found.name;
        save(next);
        paint();
      });
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.textContent = bag.mode === "on-body" ? "Switch to stationary" : "Switch to on-body";
      toggle.addEventListener("click", () => {
        const next = load();
        const found = next.bags.find((b) => b.id === bag.id);
        if (!found) return;
        found.mode = found.mode === "on-body" ? "stationary" : "on-body";
        save(next);
        paint();
      });
      const binBag = document.createElement("button");
      binBag.type = "button";
      binBag.textContent = "Bin luggage";
      binBag.addEventListener("click", () => {
        const next = load();
        next.bags = next.bags.filter((b) => b.id !== bag.id);
        save(next);
        paint();
      });
      details.append(nameInput, toggle, binBag);
      if (bag.mode === "on-body") details.appendChild(figure(bag, data));

      bag.items.forEach((item) => {
        const row = document.createElement("div");
        row.className = "inv-item";
        const input = document.createElement("input");
        input.value = item.name;
        input.addEventListener("change", () => {
          const next = load();
          const foundBag = next.bags.find((b) => b.id === bag.id);
          const found = foundBag && foundBag.items.find((it) => it.id === item.id);
          if (!found) return;
          found.name = input.value.trim() || found.name;
          save(next);
          paint();
        });
        const bin = document.createElement("button");
        bin.type = "button";
        bin.textContent = "bin";
        bin.addEventListener("click", () => {
          const next = load();
          const foundBag = next.bags.find((b) => b.id === bag.id);
          if (foundBag) foundBag.items = foundBag.items.filter((it) => it.id !== item.id);
          save(next);
          paint();
        });
        row.append(input, bin);
        const picBox = pictureBox(bag, item);
        if (picBox) row.appendChild(picBox);
        details.appendChild(row);
      });

      const itemInput = document.createElement("input");
      itemInput.placeholder = "item in this luggage";
      const addHere = document.createElement("button");
      addHere.type = "button";
      addHere.textContent = "Add item";
      addHere.addEventListener("click", () => {
        const name = itemInput.value.trim();
        if (!name) return;
        const next = load();
        const found = next.bags.find((b) => b.id === bag.id);
        if (!found) return;
        found.items.push({ id: uid(), name });
        save(next);
        paint();
      });
      details.append(itemInput, addHere);
      body.appendChild(details);
    });
    if (window.sfPanels) window.sfPanels.sync("inventory");
  }
  paint();
})();
