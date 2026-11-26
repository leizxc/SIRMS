(() => {
  "use strict";

  const recentRows = document.getElementById("dashboard-recent-incident-rows");
  if (!recentRows) return;

  const base = "../../backend/public/auth/";
  const endpoints = {
    incidents: `${base}incidents.php`,
    officers: `${base}officers.php`,
    reporters: `${base}reporters.php`,
    sectors: `${base}plant_sectors.php`,
  };
  const escapeHtml = (value) =>
    String(value ?? "").replace(
      /[&<>"']/g,
      (char) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[char],
    );
  const statusClass = (status) =>
    ({
      Pending: "gray-pill",
      "Under Review": "blue-pill",
      "In Progress": "blue-pill",
      Resolved: "green-pill",
    })[status] || "gray-pill";

  async function load(endpoint, key) {
    const response = await fetch(endpoint, {
      credentials: "same-origin",
      headers: { Accept: "application/json" },
    });
    const result = await response.json();
    if (!response.ok || !result.ok)
      throw new Error(result.message || `Unable to load ${key}.`);
    return Array.isArray(result[key]) ? result[key] : [];
  }

  function setCount(id, records, activeOnly = false) {
    const target = document.getElementById(id);
    if (!target) return;
    target.textContent = activeOnly
      ? records.filter((record) => Number(record.is_active) === 1).length
      : records.length;
  }

  function renderSeverity(incidents) {
    const counts = new Map(
      ["Low", "Moderate", "High", "Critical"].map((severity) => [severity, 0]),
    );
    incidents.forEach((incident) => {
      const severity = String(incident.severity || "")
        .trim()
        .toLowerCase();
      const key = [...counts.keys()].find(
        (item) => item.toLowerCase() === severity,
      );
      if (key) counts.set(key, counts.get(key) + 1);
    });
    const total = [...counts.values()].reduce((sum, count) => sum + count, 0);
    document.getElementById("dashboard-severity-total").textContent = total;
    const colors = {
      Low: "#3b82f6",
      Moderate: "#0d9488",
      High: "#f59e0b",
      Critical: "#e5484d",
    };
    let angle = 0;
    const segments = [...counts].map(([severity, count]) => {
      const start = angle;
      angle += total ? (count / total) * 360 : 0;
      return `${colors[severity]} ${start}deg ${angle}deg`;
    });
    const donut = document.getElementById("dashboard-severity-donut");
    donut.style.background = total
      ? `conic-gradient(${segments.join(", ")})`
      : "conic-gradient(#e9eff6 0deg 360deg)";
    donut.setAttribute("aria-label", `${total} incident reports by severity`);
    document
      .querySelectorAll("#dashboard-severity-summary [data-severity]")
      .forEach((row) => {
        const count = counts.get(row.dataset.severity) || 0;
        row.querySelector("strong").textContent = count;
      });
  }

  function renderStatusSummary(incidents) {
    const statuses = ["Pending", "Under Review", "In Progress", "Resolved"];
    const counts = new Map(statuses.map((status) => [status, 0]));
    incidents.forEach((incident) => {
      const status = String(incident.status || "")
        .trim()
        .toLowerCase();
      const key = statuses.find((item) => item.toLowerCase() === status);
      if (key) counts.set(key, counts.get(key) + 1);
    });
    const total = incidents.length;
    document
      .querySelectorAll("#dashboard-status-summary [data-status]")
      .forEach((row) => {
        const count = counts.get(row.dataset.status) || 0;
        row.querySelector("strong").textContent = count;
        row.querySelector(".incident-status-track > i").style.width =
          `${total ? (count / total) * 100 : 0}%`;
      });
  }

  function renderRecentIncidents(incidents) {
    if (!incidents.length) {
      recentRows.innerHTML =
        '<tr><td colspan="6">No incident reports have been submitted yet.</td></tr>';
      return;
    }
    recentRows.innerHTML = incidents
      .slice(0, 5)
      .map((incident) => {
        const reporter = [incident.first_name, incident.last_name]
          .filter(Boolean)
          .join(" ");
        return `<tr>
        <td><a href="#incidents">#${escapeHtml(incident.incident_code)}</a></td>
        <td>${escapeHtml(incident.category)}</td>
        <td class="muted-cell">${escapeHtml(incident.location)}</td>
        <td class="muted-cell">${escapeHtml(reporter)}</td>
        <td><span class="status-pill ${statusClass(incident.status)}">${escapeHtml(incident.status)}</span></td>
        <td><a class="view-button" href="#incidents">View</a></td>
      </tr>`;
      })
      .join("");
  }

  function renderUrgentAlert(incidents) {
    const alert = document.getElementById("urgent-alert");
    const message = document.getElementById("urgent-alert-message");
    if (!alert || !message) return;
    const activeCritical = incidents.filter(
      (incident) =>
        incident.status !== "Resolved" && incident.severity === "Critical",
    ).length;
    const pending = incidents.filter(
      (incident) => incident.status === "Pending",
    ).length;
    alert.hidden = activeCritical + pending === 0;
    if (!alert.hidden) {
      const parts = [];
      if (activeCritical)
        parts.push(`${activeCritical} active critical ${activeCritical === 1 ? "case" : "cases"}`);
      if (pending)
        parts.push(`${pending} pending ${pending === 1 ? "report" : "reports"}`);
      message.textContent = `${parts.join(" and ")} require immediate attention.`;
    }
  }

  function renderSectorRisk(sectors, incidents) {
    const grid = document.getElementById("dashboard-sector-risk-grid");
    if (!grid) return;
    const activeSectors = sectors
      .filter((sector) => Number(sector.is_active) === 1)
      .map((sector) => {
        const related = incidents.filter(
          (incident) => Number(incident.plant_sector_id) === Number(sector.id),
        );
        const open = related.filter((incident) => incident.status !== "Resolved");
        const critical = open.filter((incident) => incident.severity === "Critical").length;
        return { sector, openCount: open.length, critical };
      })
      .sort((a, b) => b.critical - a.critical || b.openCount - a.openCount || String(a.sector.sector_name).localeCompare(String(b.sector.sector_name)))
      .slice(0, 8);

    if (!activeSectors.length) {
      grid.innerHTML = '<p class="sector-risk-empty">No active plant sectors found.</p>';
      return;
    }
    grid.replaceChildren(
      ...activeSectors.map(({ sector, openCount, critical }) => {
        const card = document.createElement("article");
        const riskTier = String(sector.risk_tier || "TIER 2").toUpperCase();
        const level = critical ? "critical" : openCount || riskTier === "TIER 1" ? "watch" : "clear";
        card.className = `sector-risk-card ${level}`;
        const heading = document.createElement("div");
        heading.className = "sector-risk-card-heading";
        const name = document.createElement("h3");
        name.textContent = sector.sector_name || "Plant sector";
        const tier = document.createElement("span");
        tier.className = "sector-risk-tier";
        tier.textContent = riskTier;
        heading.append(name, tier);
        const status = document.createElement("p");
        status.className = `sector-risk-status ${level}`;
        status.textContent = critical
          ? `${critical} critical ${critical === 1 ? "incident" : "incidents"}`
          : openCount
            ? `${openCount} open ${openCount === 1 ? "incident" : "incidents"}`
            : riskTier === "TIER 1"
              ? "Elevated-risk zone · no open incidents"
              : "No open incidents";
        card.append(heading, status);
        return card;
      }),
    );
  }

  function addTableExportActions() {
    document.querySelectorAll(".table-scroll, .reporter-table-wrap").forEach((container) => {
      const table = container.querySelector("table");
      if (!table || table.id === "admin-incident-table") return;
      if (table.tBodies[0]?.id === "admin-incident-rows") return;
      if (container.previousElementSibling?.classList.contains("table-export-bar")) return;
      const bar = document.createElement("div");
      bar.className = "table-export-bar";
      const button = document.createElement("button");
      button.className = "export-data-button";
      button.type = "button";
      button.textContent = "Export Data";
      button.addEventListener("click", () => exportTable(table));
      bar.append(button);
      container.before(bar);
    });
  }

  function exportTable(table, rowsOverride) {
    const headers = [...(table.tHead?.rows[0]?.cells || [])].map((cell) => cell.innerText.trim());
    const rows = rowsOverride || [...(table.tBodies[0]?.rows || [])].filter(
      (row) => row.dataset.filteredOut !== "1" && !row.hasAttribute("data-filter-empty") && !row.querySelector("td[colspan]"),
    );
    const quote = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
    const csv = [headers, ...rows.map((row) => [...row.cells].map((cell) => cell.innerText.trim()))]
      .map((record) => record.map(quote).join(","))
      .join("\r\n");
    const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${table.classList.contains("sector-table") ? "plant-sectors" : table.classList.contains("reporter-table") ? "accounts" : "incident-reports"}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  document.querySelector(".urgent-alert-dismiss")?.addEventListener("click", () => {
    document.getElementById("urgent-alert").hidden = true;
  });

  document.getElementById("export-incidents")?.addEventListener("click", () => {
    const table = document.querySelector("#admin-incident-rows")?.closest("table");
    if (!table) return;
    const rows = [...table.tBodies[0].rows].filter(
      (row) => row.dataset.filteredOut !== "1" && row.dataset.incidentId,
    );
    exportTable(table, rows);
  });

  async function initializeDashboard() {
    const results = await Promise.allSettled([
      load(endpoints.incidents, "incidents"),
      load(endpoints.officers, "officers"),
      load(endpoints.reporters, "reporters"),
      load(endpoints.sectors, "sectors"),
    ]);
    const [incidentsResult, officersResult, reportersResult, sectorsResult] =
      results;

    if (incidentsResult.status === "fulfilled") {
      const incidents = incidentsResult.value;
      setCount("dashboard-stat-incidents", incidents);
      renderSeverity(incidents);
      renderStatusSummary(incidents);
      renderRecentIncidents(incidents);
      renderUrgentAlert(incidents);
      if (sectorsResult.status === "fulfilled")
        renderSectorRisk(sectorsResult.value, incidents);
    } else {
      recentRows.innerHTML =
        '<tr><td colspan="6">Unable to load recent incident reports.</td></tr>';
      if (sectorsResult.status === "fulfilled")
        renderSectorRisk(sectorsResult.value, []);
      window.showAdminToast?.(
        incidentsResult.reason?.message ||
          "Unable to load dashboard incidents.",
        "error",
      );
    }
    if (officersResult.status === "fulfilled")
      setCount("dashboard-stat-officers", officersResult.value, true);
    if (reportersResult.status === "fulfilled")
      setCount("dashboard-stat-reporters", reportersResult.value, true);
    if (sectorsResult.status === "fulfilled")
      setCount("dashboard-stat-sectors", sectorsResult.value, true);
    if (sectorsResult.status === "rejected") {
      const grid = document.getElementById("dashboard-sector-risk-grid");
      if (grid) grid.innerHTML = '<p class="sector-risk-empty">Unable to load plant sector activity.</p>';
    }
    addTableExportActions();
  }

  initializeDashboard();
})();
