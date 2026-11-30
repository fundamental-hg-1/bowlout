/* ==========================================================================
   FUNDAMENTAL HOSPITALITY GROUP — SHARED CORE JS (/shared/js/core.js)
   Single source of truth for sticky metrics, menu rendering & filtering,
   blog hub filtering, Toast CTA syncing, and GTM order_online_click events.
   Reads brand settings from window.SITE_CONFIG (js/site-config.js).
   ========================================================================== */

(function () {
  "use strict";

  function escapeHtml(str) {
    if (!str) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function formatMultiline(str) {
    return escapeHtml(str).split("\r").join("").split("\n").join("<br>");
  }

  document.addEventListener("DOMContentLoaded", () => {
    const cfg = window.SITE_CONFIG || {};

    // 1. Sync Copyright Year
    const yearEl = document.getElementById("year");
    if (yearEl) yearEl.textContent = new Date().getFullYear();

    // 2. Sticky Header & Filter Bar Metrics
    const header = document.querySelector(".site-header, header.top, header.header, header");
    const menuSection = document.getElementById("menu");
    const filtersBar = document.getElementById("menu-filters") || document.querySelector(".filters");
    const menuContainer = document.getElementById("menu-container");
    const upgradeContainer = document.getElementById("upgrade-container");

    function syncStickyMetrics() {
      if (!header) return;
      const headerHeight = header.getBoundingClientRect().height;
      document.documentElement.style.setProperty("--header-height", headerHeight + "px");

      if (filtersBar) {
        const filtersTop = filtersBar.getBoundingClientRect().top;
        const isStuck = Math.abs(filtersTop - headerHeight) <= 2;
        filtersBar.classList.toggle("is-stuck", isStuck);
      }
    }

    syncStickyMetrics();
    window.addEventListener("scroll", syncStickyMetrics, { passive: true });
    window.addEventListener("resize", syncStickyMetrics, { passive: true });
    window.addEventListener("load", syncStickyMetrics);

    if ("ResizeObserver" in window && header) {
      new ResizeObserver(syncStickyMetrics).observe(header);
    }

    // 3. Mobile Nav Toggle (if present)
    const navToggle = document.querySelector(".navtoggle");
    const navMenu = document.querySelector(".header nav, .site-header nav");
    if (navToggle && navMenu) {
      navToggle.addEventListener("click", () => {
        const isOpen = navMenu.classList.toggle("open");
        navToggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
      });
      navMenu.querySelectorAll("a").forEach((link) => {
        link.addEventListener("click", () => {
          navMenu.classList.remove("open");
          navToggle.setAttribute("aria-expanded", "false");
        });
      });
    }

    // 4. Unified Menu Renderer & Category Filter
    const rawMenuData = typeof menuData !== "undefined" ? menuData : window.menuData;
    const layoutMode = cfg.menuLayout || "panels"; // "panels" (default) or "cards" (Smash & Grab)

    function applyCategoryFilter(filterValue, activeBtn) {
      if (!menuContainer) return;

      if (filtersBar) {
        filtersBar.querySelectorAll("button").forEach((btn) => {
          const isMatch = btn === activeBtn || btn.dataset.filter === filterValue;
          btn.classList.toggle("active", isMatch);
          btn.setAttribute("aria-selected", isMatch ? "true" : "false");
        });
      }

      const isAll = filterValue === "all";
      menuContainer.classList.toggle("is-filtered", !isAll);

      const selector = layoutMode === "cards" ? ".menu-card" : ".menu-category-group, .panel";
      menuContainer.querySelectorAll(selector).forEach((el) => {
        const show = isAll || el.dataset.categoryIndex === filterValue;
        el.hidden = !show;
      });

      if (activeBtn && activeBtn.scrollIntoView) {
        activeBtn.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
      }

      if (menuSection) {
        const headerOffset = header ? header.getBoundingClientRect().height : 0;
        const menuTop = menuSection.getBoundingClientRect().top + window.scrollY - headerOffset;
        if (window.scrollY > menuTop + 32) {
          window.scrollTo({ top: menuTop, behavior: "smooth" });
        }
      }

      requestAnimationFrame(syncStickyMetrics);
    }

    if (menuContainer && Array.isArray(rawMenuData)) {
      menuContainer.innerHTML = "";
      if (upgradeContainer) upgradeContainer.innerHTML = "";
      if (filtersBar) filtersBar.innerHTML = "";

      const validCategories = rawMenuData.filter(
        (catObj) => catObj && typeof catObj.category === "string" && Array.isArray(catObj.items)
      );

      if (filtersBar) {
        const allBtn = document.createElement("button");
        allBtn.type = "button";
        allBtn.className = "active";
        allBtn.dataset.filter = "all";
        allBtn.setAttribute("role", "tab");
        allBtn.setAttribute("aria-selected", "true");
        allBtn.textContent = "ALL ITEMS";
        filtersBar.appendChild(allBtn);
      }

      let filterIdx = 0;

      validCategories.forEach((catObj) => {
        const catName = catObj.category;
        const catNameUpper = catName.toUpperCase();
        const catNameLower = catName.toLowerCase();

        // Separate "Customize & Upgrade" block (Smash & Grab)
        if (catNameUpper.includes("CUSTOMIZE & UPGRADE")) {
          if (upgradeContainer) {
            let upgradeHTML = `
              <div class="upgrade-section">
                <h3>${escapeHtml(catName)}</h3>
                <div class="upgrade-grid">
            `;
            catObj.items.forEach((item) => {
              if (!item) return;
              upgradeHTML += `
                <div class="upgrade-card">
                  <div class="item-top menu-card-header"><h4>${escapeHtml(item.name)}</h4><strong class="menu-price">${escapeHtml(item.price || "")}</strong>
                  </div>
                  ${item.description ? `<p>${formatMultiline(item.description)}</p>` : ""}
                </div>
              `;
            });
            upgradeHTML += `</div></div>`;
            upgradeContainer.innerHTML = upgradeHTML;
          }
          return;
        }

        const catIndex = String(filterIdx++);
        const isSalsa = catNameLower.includes("salsa");
        const isBowl = catNameLower.includes("build your own bowl");

        if (filtersBar) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.dataset.filter = catIndex;
          btn.setAttribute("role", "tab");
          btn.setAttribute("aria-selected", "false");
          btn.textContent = isSalsa ? "House Salsas" : catName;
          filtersBar.appendChild(btn);
        }

        if (layoutMode === "cards") {
          catObj.items.forEach((item) => {
            if (!item) return;
            const card = document.createElement("article");
            card.className = "menu-card";
            card.dataset.categoryIndex = catIndex;
            card.innerHTML = `
              <div>
                <div class="menu-card-header">
                  <h3>${escapeHtml(item.name)}</h3>
                  <span class="menu-price">${escapeHtml(item.price || "")}</span>
                </div>
                ${item.description ? `<p>${formatMultiline(item.description)}</p>` : ""}
              </div>
              <span class="menu-tag">${escapeHtml(catName)}</span>
            `;
            menuContainer.appendChild(card);
          });
        } else {
          const groupEl = document.createElement("div");
          groupEl.className = isSalsa ? "menu-category-group panel salsa" : "menu-category-group panel";
          groupEl.dataset.categoryIndex = catIndex;

          let groupHtml = `
            <div class="menu-category-header panel-header">
              <div class="menu-category-title-row">
                <h3>${escapeHtml(catName)}</h3>
                ${catObj.price ? `<span class="menu-category-price cat-price menu-price">${escapeHtml(catObj.price)}</span>` : ""}
              </div>
              ${catObj.description ? `<p class="menu-category-desc category-desc">${formatMultiline(catObj.description)}</p>` : ""}
            </div>
            <div class="menu-category-items">
          `;

          catObj.items.forEach((item) => {
            if (!item) return;
            const badgeClass = isSalsa ? "salsa-badge" : isBowl ? "bowl-tag" : (item.price && item.price.includes("|") ? "price-dual" : "price");
            groupHtml += `
              <div class="menu-item item">
                ${item.number ? `<div class="menu-number">${escapeHtml(item.number)}</div>` : ""}
                <div class="item-heading item-top menu-card-header">
                  <h4 class="item-title">${escapeHtml(item.name)}</h4>
                  ${item.price ? `<strong class="menu-price ${badgeClass}">${escapeHtml(item.price)}</strong>` : ""}
                </div>
                ${item.description ? `<p class="desc">${formatMultiline(item.description)}</p>` : ""}
              </div>
            `;
          });

          groupHtml += `</div>`;
          groupEl.innerHTML = groupHtml;
          menuContainer.appendChild(groupEl);
        }
      });

      if (filtersBar) {
        filtersBar.addEventListener("click", (e) => {
          const btn = e.target.closest("button");
          if (!btn || !btn.dataset.filter) return;
          applyCategoryFilter(btn.dataset.filter, btn);
        });
      }

      // Consumer Advisory (Bowl Out / raw or undercooked items)
      if (cfg.consumerAdvisory && upgradeContainer) {
        upgradeContainer.innerHTML = `
          <div class="menu-advisory" id="consumer-advisory">
            <strong>*Consumer Advisory:</strong> ${escapeHtml(cfg.consumerAdvisory)}
          </div>
        `;
      }
    }

    // 5. Blog Hub Topic Filter (if on /blog/index.html)
    const blogFilterBtns = document.querySelectorAll(".blog-filter-btn");
    const blogCards = document.querySelectorAll(".blog-card");
    if (blogFilterBtns.length > 0 && blogCards.length > 0) {
      blogFilterBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          const topic = btn.dataset.topic || "all";
          blogFilterBtns.forEach((b) => b.classList.toggle("active", b === btn));
          blogCards.forEach((card) => {
            const cardTopic = card.dataset.topic || "";
            card.hidden = topic !== "all" && cardTopic !== topic;
          });
        });
      });
    }

    // 6. Direct Toast Online Ordering Sync & GTM Analytics
    const orderUrl = cfg.orderUrl;
    if (orderUrl) {
      document.querySelectorAll(".order-direct-link, .order-trigger").forEach((link) => {
        link.setAttribute("href", orderUrl);
        link.setAttribute("target", "_blank");
        link.setAttribute("rel", "noopener noreferrer");
        link.addEventListener("click", () => {
          if (Array.isArray(window.dataLayer)) {
            window.dataLayer.push({
              event: "order_online_click",
              brand: cfg.brandSlug || "unknown",
              order_destination: "toast_online_ordering",
              order_url: orderUrl
            });
          }
        });
      });
    }
  });
})();
/* Keep --header-height synced with actual sticky header height across mobile/desktop */
(function () {
  function syncHeaderHeight() {
    var hdr = document.querySelector('.site-header, header.top, header.header');
    if (hdr) {
      document.documentElement.style.setProperty('--header-height', Math.ceil(hdr.getBoundingClientRect().height) + 'px');
    }
  }
  syncHeaderHeight();
  window.addEventListener('resize', syncHeaderHeight, { passive: true });
  window.addEventListener('load', syncHeaderHeight);
  if ('ResizeObserver' in window) {
    var h = document.querySelector('.site-header, header.top, header.header');
    if (h) new ResizeObserver(syncHeaderHeight).observe(h);
  }
})();