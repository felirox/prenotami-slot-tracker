// Reads the services table out of a Prenot@mi services page, from either the
// live page or downloaded HTML. Exposes `SRRows`.

(function (root) {
  "use strict";

  const BOOKING = /\/Services\/Booking\/(\d+)/i;
  const clean = (s) => (s || "").replace(/\s+/g, " ").trim();

  // The table that holds booking links; failing that, the one with most rows
  // of three or more cells.
  function findTable(doc) {
    const link = doc.querySelector('a[href*="/Services/Booking/"]');
    if (link && link.closest("table")) return link.closest("table");
    let best = null, most = 0;
    for (const table of doc.querySelectorAll("table")) {
      const n = [...table.querySelectorAll("tr")].filter((tr) => tr.querySelectorAll("td").length >= 3).length;
      if (n > most) { best = table; most = n; }
    }
    return best;
  }

  function rowFrom(tr, base) {
    const cells = [...tr.querySelectorAll("td")];
    const a = tr.querySelector('a[href*="/Services/Booking/"]');
    const url = a ? new URL(a.getAttribute("href"), base).href : null;
    const m = url && url.match(BOOKING);
    return {
      cat: clean(cells[0] && cells[0].textContent),
      name: clean(cells[1] && cells[1].textContent),
      desc: clean(cells[2] && cells[2].textContent),
      note: a ? "" : clean(cells[3] && cells[3].textContent),
      url,
      id: m ? m[1] : null
    };
  }

  function read(doc, base) {
    const table = findTable(doc);
    if (!table) return [];
    const rows = [];
    for (const tr of table.querySelectorAll("tr")) {
      if (tr.querySelectorAll("td").length < 3) continue;
      const row = rowFrom(tr, base);
      if (row.name) rows.push(row);
    }
    return rows;
  }

  const loggedIn = (doc) =>
    !!doc.querySelector("#logoutForm, form[action*='logoff' i], form[action*='logout' i]");

  root.SRRows = { read, loggedIn, findTable };
})(typeof window !== "undefined" ? window : self);
