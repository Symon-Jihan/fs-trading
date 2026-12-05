const SUPABASE_URL = "https://ajyymobgjbsudtcgfpxp.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_JPwkc0Rv66L5_X3f6vUFeQ_5YQKV3K0";

const IMAGE_FILES = [
  "Agricultural_field.jpg", "bran.jpeg", "bulk_oil_and_agricultural_processing_yard.jfif",
  "car.jpg", "Cargo_ship.jpg", "cooking_oil_bottles.jfif", "corn.jpg", "Excavator_and_truck.jpg",
  "Flour.jpeg", "gold.jpeg", "Green_agricultural_field.jpg", "lentil_and_peas1.jpeg",
  "lentil_and_peas2.jpeg", "lentil_and_peas3.jpeg", "machinery.jpg",
  "Main_hero_Bangladesh_cargo_port.jpg", "river_and_city.jfif", "sugar.jpg", "warehouse.jfif",
  "wheat.jpeg", "Wheat_grains.jpg", "wheat_grains_as_product.jpg"
];

// ====== Setup ======
const BASE_PATH = document.body.dataset.base || "";   // "" on index.html, "../" inside /html
const CONFIGURED = !SUPABASE_URL.startsWith("YOUR_") && !SUPABASE_PUBLISHABLE_KEY.startsWith("YOUR_");
const sb = (CONFIGURED && window.supabase)
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY)
  : null;

// ====== Helpers ======
const $ = (id) => document.getElementById(id);

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

function imgSrc(path) {
  if (!path) return BASE_PATH + "images/Cargo_ship.jpg";
  if (/^https?:\/\//i.test(path)) return path;
  return BASE_PATH + path.replace(/^\/+/, "");
}

function fmtDate(d) {
  if (!d) return "";
  const dt = new Date(d + "T00:00:00");
  if (isNaN(dt)) return d;
  return dt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

// ====== Mobile nav, footer year ======
function initCommon() {
  const toggle = $("nav-toggle");
  const nav = $("main-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", () => {
      const open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }
  const year = $("footer-year");
  if (year) year.textContent = new Date().getFullYear();
}

// ====== Public news (news.html + home preview) ======
function fetchNews(limit) {
  let q = sb.from("news").select("*")
    .order("published_date", { ascending: false })
    .order("created_at", { ascending: false });
  if (limit) q = q.limit(limit);
  return q;
}

function newsItemHTML(n) {
  return `
    <article class="news-item">
      <img class="news-item-img" src="${esc(imgSrc(n.image_url))}" alt="${esc(n.title)}" loading="lazy">
      <div class="news-item-body">
        <p class="news-date">${esc(fmtDate(n.published_date))}</p>
        <h2>${esc(n.title)}</h2>
        <p>${esc(n.description)}</p>
      </div>
    </article>`;
}

function homeNewsRowHTML(n) {
  return `
    <div class="home-news-row">
      <img src="${esc(imgSrc(n.image_url))}" alt="${esc(n.title)}" loading="lazy">
      <div>
        <p class="news-date">${esc(fmtDate(n.published_date))}</p>
        <p class="row-title">${esc(n.title)}</p>
      </div>
      <a href="html/news.html">Read More &rarr;</a>
    </div>`;
}

async function initPublicNews() {
  const fullList = $("news-list");
  const homeList = $("home-news-list");
  const list = fullList || homeList;
  if (!list) return;
  const status = $(fullList ? "news-status" : "home-news-status");

  if (!sb) {
    status.textContent = "Upcoming News will be announced. Stay tuned !";
    return;
  }
  const { data, error } = await fetchNews(fullList ? null : 2);
  if (error) {
    console.error(error);
    status.textContent = "Sorry, news could not be loaded right now.";
    return;
  }
  if (!data || data.length === 0) {
    status.textContent = "No news or announcements are available at the moment. Please check back soon.";
    return;
  }
  status.hidden = true;
  list.innerHTML = data.map(fullList ? newsItemHTML : homeNewsRowHTML).join("");
}

// ====== Contact + quotation forms -> Supabase "inquiries" ======
function initInquiryForms() {
  const select = $("quotation-product");
  if (select) {
    const p = new URLSearchParams(location.search).get("product");
    if (p) {
      const match = Array.from(select.options).find((o) => o.value === p || o.text === p);
      if (match) select.value = match.value || match.text;
    }
  }

  document.querySelectorAll(".inquiry-form").forEach((form) => {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const status = form.querySelector(".form-status");
      const btn = form.querySelector("button[type=submit]");
      status.className = "form-status";

      if (!sb) {
        status.textContent = "The form is not available yet (Supabase is not configured).";
        status.classList.add("error");
        return;
      }
      const fd = new FormData(form);
      const payload = { kind: form.dataset.kind };
      ["name", "company", "email", "phone", "product", "quantity", "unit", "message"].forEach((k) => {
        const v = fd.get(k);
        if (v !== null && String(v).trim() !== "") payload[k] = String(v).trim();
      });

      btn.disabled = true;
      const { error } = await sb.from("inquiries").insert(payload);
      btn.disabled = false;

      if (error) {
        console.error(error);
        status.textContent = "Sorry, something went wrong. Please try again or contact us by phone.";
        status.classList.add("error");
      } else {
        status.textContent = "Thank you! We have received your message and will get back to you soon.";
        status.classList.add("success");
        form.reset();
      }
    });
  });
}

// ====== ADMIN ======
async function initAdmin() {
  if (!$("admin-page")) return;

  const loginBox = $("admin-login-section");
  const app = $("admin-app");
  const loginForm = $("admin-login-form");
  const loginError = $("login-error");
  let newsCache = [];

  if (!sb) {
    loginError.textContent = "";
    return;
  }

  // ---- Auth helpers ----
  async function isAdmin(user) {
    // RLS lets a user read only their own row in "admins"
    const { data, error } = await sb.from("admins").select("user_id").eq("user_id", user.id).maybeSingle();
    return !error && !!data;
  }
  function showLogin() { app.hidden = true; loginBox.hidden = false; }
  async function showApp(user) {
    loginBox.hidden = true;
    app.hidden = false;
    $("admin-user-email").textContent = user.email || "";
    await Promise.all([loadNews(), loadInquiries()]);
  }

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    loginError.textContent = "";
    const btn = $("admin-login-btn");
    btn.disabled = true;
    const { data, error } = await sb.auth.signInWithPassword({
      email: $("admin-email").value.trim(),
      password: $("admin-password").value
    });
    if (error) {
      loginError.textContent = "Login failed: " + error.message;
      btn.disabled = false;
      return;
    }
    if (!(await isAdmin(data.user))) {
      await sb.auth.signOut();
      loginError.textContent = "This account is not authorized as an administrator.";
      btn.disabled = false;
      return;
    }
    btn.disabled = false;
    loginForm.reset();
    await showApp(data.user);
  });

  $("admin-logout-btn").addEventListener("click", async () => {
    await sb.auth.signOut();
    showLogin();
  });

  sb.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_OUT") showLogin();
  });

  // ---- Section switching ----
  const titles = { dashboard: "Dashboard Overview", news: "News & Announcements", inquiries: "Inquiries" };
  function showSection(name) {
    ["dashboard", "news", "inquiries"].forEach((s) => { $("section-" + s).hidden = (s !== name); });
    document.querySelectorAll(".admin-nav-btn[data-section]").forEach((b) => {
      b.classList.toggle("active", b.dataset.section === name);
    });
    $("admin-section-title").textContent = titles[name];
  }
  document.querySelectorAll(".admin-nav-btn[data-section]").forEach((b) => {
    b.addEventListener("click", () => showSection(b.dataset.section));
  });
  $("quick-add-news").addEventListener("click", () => { showSection("news"); openNewsForm(); });
  $("quick-view-inquiries").addEventListener("click", () => showSection("inquiries"));

  // ---- News: image select + preview ----
  const imgSelect = $("news-image-select");
  imgSelect.innerHTML = IMAGE_FILES.map((f) => `<option value="images/${esc(f)}">${esc(f)}</option>`).join("");
  function updatePreview() {
    const custom = $("news-image-custom").value.trim();
    $("news-image-preview").src = imgSrc(custom || imgSelect.value);
  }
  imgSelect.addEventListener("change", updatePreview);
  $("news-image-custom").addEventListener("input", updatePreview);

  // ---- News: list ----
  async function loadNews() {
    const status = $("admin-news-status");
    status.hidden = false;
    status.textContent = "Loading...";
    const { data, error } = await fetchNews();
    if (error) {
      status.textContent = "Could not load news: " + error.message;
      return;
    }
    newsCache = data || [];
    $("stat-news").textContent = newsCache.length;
    $("stat-latest").textContent = newsCache.length ? fmtDate(newsCache[0].published_date) : "-";
    status.hidden = newsCache.length > 0;
    if (!newsCache.length) status.textContent = "No news items yet. Click \"+ Add News\" to create one.";

    $("admin-news-body").innerHTML = newsCache.map((n) => `
      <tr>
        <td><img src="${esc(imgSrc(n.image_url))}" alt=""></td>
        <td><strong>${esc(n.title)}</strong></td>
        <td>${esc(fmtDate(n.published_date))}</td>
        <td class="desc-cell">${esc(n.description)}</td>
        <td><div class="actions">
          <button type="button" class="btn btn-outline btn-sm" data-action="edit" data-id="${esc(n.id)}">Edit</button>
          <button type="button" class="btn btn-danger btn-sm" data-action="delete" data-id="${esc(n.id)}">Delete</button>
        </div></td>
      </tr>`).join("");
  }

  $("admin-news-body").addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const item = newsCache.find((n) => n.id === btn.dataset.id);
    if (!item) return;
    if (btn.dataset.action === "edit") {
      openNewsForm(item);
    } else if (btn.dataset.action === "delete") {
      if (!confirm(`Delete "${item.title}"? This cannot be undone.`)) return;
      const { data, error } = await sb.from("news").delete().eq("id", item.id).select();
      if (error || !data || data.length === 0) {
        alert("Delete failed: " + (error ? error.message : "you do not have permission."));
        return;
      }
      await loadNews();
    }
  });

  // ---- News: form ----
  const newsForm = $("news-form");
  const formStatus = $("news-form-status");

  function openNewsForm(item) {
    formStatus.textContent = "";
    formStatus.className = "form-status";
    $("news-form-title").textContent = item ? "Edit News" : "Add News";
    $("news-id").value = item ? item.id : "";
    $("news-title").value = item ? item.title : "";
    $("news-date").value = item ? item.published_date : todayISO();
    $("news-description").value = item ? item.description : "";
    $("news-image-custom").value = "";
    imgSelect.selectedIndex = 0;
    if (item && item.image_url) {
      const inList = Array.from(imgSelect.options).some((o) => o.value === item.image_url);
      if (inList) imgSelect.value = item.image_url;
      else $("news-image-custom").value = item.image_url;
    }
    updatePreview();
    newsForm.hidden = false;
    newsForm.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function closeNewsForm() { newsForm.hidden = true; newsForm.reset(); }

  $("add-news-btn").addEventListener("click", () => openNewsForm());
  $("news-cancel-btn").addEventListener("click", closeNewsForm);

  newsForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    formStatus.className = "form-status";
    formStatus.textContent = "";
    const id = $("news-id").value;
    const payload = {
      title: $("news-title").value.trim(),
      description: $("news-description").value.trim(),
      published_date: $("news-date").value || todayISO(),
      image_url: $("news-image-custom").value.trim() || imgSelect.value
    };
    const saveBtn = $("news-save-btn");
    saveBtn.disabled = true;

    let result;
    if (id) result = await sb.from("news").update(payload).eq("id", id).select();
    else result = await sb.from("news").insert(payload).select();
    saveBtn.disabled = false;

    if (result.error || !result.data || result.data.length === 0) {
      formStatus.textContent = "Save failed: " + (result.error ? result.error.message : "you do not have permission.");
      formStatus.classList.add("error");
      return;
    }
    closeNewsForm();
    await loadNews();
  });

  // ---- Inquiries ----
  async function loadInquiries() {
    const status = $("admin-inquiries-status");
    const { data, error } = await sb.from("inquiries").select("*").order("created_at", { ascending: false });
    if (error) {
      status.textContent = "Could not load inquiries: " + error.message;
      return;
    }
    $("stat-inquiries").textContent = data.length;
    status.hidden = data.length > 0;
    if (!data.length) status.textContent = "No inquiries yet.";
    $("admin-inquiries-body").innerHTML = data.map((q) => `
      <tr>
        <td>${esc(new Date(q.created_at).toLocaleDateString("en-GB"))}</td>
        <td>${esc(q.kind)}</td>
        <td>${esc(q.name)}${q.company ? "<br><small>" + esc(q.company) + "</small>" : ""}</td>
        <td>${esc(q.email || "")}${q.phone ? "<br>" + esc(q.phone) : ""}</td>
        <td>${esc(q.product || "")}${q.quantity ? "<br>" + esc(q.quantity + " " + (q.unit || "")) : ""}</td>
        <td class="desc-cell">${esc(q.message || "")}</td>
        <td><button type="button" class="btn btn-danger btn-sm" data-id="${esc(q.id)}">Delete</button></td>
      </tr>`).join("");
  }
  $("admin-inquiries-body").addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-id]");
    if (!btn || !confirm("Delete this inquiry?")) return;
    const { data, error } = await sb.from("inquiries").delete().eq("id", btn.dataset.id).select();
    if (error || !data || data.length === 0) {
      alert("Delete failed: " + (error ? error.message : "you do not have permission."));
      return;
    }
    await loadInquiries();
  });

  // ---- Start: restore an existing session if the user is a verified admin ----
  const { data: { session } } = await sb.auth.getSession();
  if (session && (await isAdmin(session.user))) await showApp(session.user);
  else {
    if (session) await sb.auth.signOut();
    showLogin();
  }
}

// ====== Init ======
document.addEventListener("DOMContentLoaded", () => {
  initCommon();
  initPublicNews();
  initInquiryForms();
  initAdmin();
});

// ====== Total Sales chart (homepage) ======
function salesCountUp(el, target, duration) {
  const isInt = Number.isInteger(target);
  const fmt = (v) => v.toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    el.textContent = fmt(target);
    return;
  }
  const start = performance.now();
  function step(now) {
    const t = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - t, 3);                 // ease-out
    const value = target * eased;
    el.textContent = fmt(isInt ? Math.round(value) : value);
    if (t < 1) requestAnimationFrame(step);
    else el.textContent = fmt(target);
  }
  requestAnimationFrame(step);
}

async function initTotalSales() {
  const section = $("total-sales-section");
  if (!section || !sb) return;                            // not the homepage, or Supabase not configured

  const { data, error } = await sb.from("sales_statistics").select("product_name, quantity");
  if (error || !data) { console.error(error); return; }

  const quantities = {};
  data.forEach((r) => { quantities[r.product_name] = Number(r.quantity); });

  let visibleCount = 0;
  section.querySelectorAll(".sales-card").forEach((card) => {
    const qty = quantities[card.dataset.product];
    if (qty > 0) {
      card.querySelector(".sales-count").dataset.target = qty;
      card.hidden = false;
      visibleCount++;
    }
  });
  if (visibleCount === 0) return;                         // all zero: keep the whole section hidden
  section.hidden = false;

  let started = false;
  function startCounting() {
    if (started) return;
    started = true;
    section.querySelectorAll(".sales-card:not([hidden]) .sales-count").forEach((el) => {
      salesCountUp(el, Number(el.dataset.target), 1800);
    });
  }
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { startCounting(); observer.disconnect(); }
    }, { threshold: 0.25 });
    observer.observe(section);
  } else {
    startCounting();
  }
}

document.addEventListener("DOMContentLoaded", initTotalSales);

// ====== Total Sales Management (admin) ======
function initSalesAdmin() {
  const section = $("section-sales");
  const navBtn = $("sales-nav-btn");
  if (!section || !navBtn || !sb) return;

  const body = $("sales-admin-body");
  const status = $("sales-admin-status");
  const saveBtn = $("sales-save-btn");
  const saveStatus = $("sales-save-status");

  async function loadSales() {
    status.hidden = false;
    status.textContent = "Loading...";
    const { data, error } = await sb.from("sales_statistics").select("*").order("display_order");
    if (error) { status.textContent = "Could not load sales data: " + error.message; return; }
    if (!data.length) { status.textContent = "No products found. Run the sales_statistics SQL first."; body.innerHTML = ""; return; }
    status.hidden = true;
    body.innerHTML = data.map((r) => `
      <tr>
        <td>${esc(r.display_order)}</td>
        <td><strong>${esc(r.product_name)}</strong></td>
        <td>${esc(r.unit)}</td>
        <td><input type="number" class="sales-qty-input" min="0" step="any" value="${esc(Number(r.quantity))}" data-id="${esc(r.id)}" aria-label="${esc(r.product_name)} quantity"></td>
        <td><span class="sales-badge ${Number(r.quantity) > 0 ? "is-visible" : "is-off"}">${Number(r.quantity) > 0 ? "Visible" : "Hidden"}</span></td>
      </tr>`).join("");
  }

  // Show this section (the existing showSection() only knows the original three)
  navBtn.addEventListener("click", () => {
    ["dashboard", "news", "inquiries"].forEach((s) => { $("section-" + s).hidden = true; });
    section.hidden = false;
    document.querySelectorAll(".admin-nav-btn").forEach((b) => b.classList.toggle("active", b === navBtn));
    $("admin-section-title").textContent = "Total Sales Management";
    saveStatus.textContent = "";
    loadSales();
  });

  // When another menu item is clicked, hide this section again
  document.querySelectorAll(".admin-nav-btn[data-section]").forEach((b) => {
    b.addEventListener("click", () => { section.hidden = true; navBtn.classList.remove("active"); });
  });

  // Live Visible / Hidden badge while typing
  body.addEventListener("input", (e) => {
    const input = e.target.closest(".sales-qty-input");
    if (!input) return;
    const badge = input.closest("tr").querySelector(".sales-badge");
    const on = Number(input.value) > 0;
    badge.textContent = on ? "Visible" : "Hidden";
    badge.className = "sales-badge " + (on ? "is-visible" : "is-off");
  });

  // Save all quantities
  saveBtn.addEventListener("click", async () => {
    const inputs = Array.from(body.querySelectorAll(".sales-qty-input"));
    saveStatus.className = "form-status";
    saveStatus.textContent = "";
    if (!inputs.length) return;

    const bad = inputs.find((i) => i.value === "" || !isFinite(Number(i.value)) || Number(i.value) < 0);
    if (bad) {
      saveStatus.textContent = "Please enter a valid quantity (0 or more) for every product.";
      saveStatus.classList.add("error");
      return;
    }

    saveBtn.disabled = true;
    const now = new Date().toISOString();
    const results = await Promise.all(inputs.map((i) =>
      sb.from("sales_statistics")
        .update({ quantity: Number(i.value), updated_at: now })
        .eq("id", i.dataset.id)
        .select()
    ));
    saveBtn.disabled = false;

    const failed = results.find((r) => r.error || !r.data || r.data.length === 0);
    if (failed) {
      saveStatus.textContent = "Save failed: " + (failed.error ? failed.error.message : "you do not have permission.");
      saveStatus.classList.add("error");
      return;
    }
    saveStatus.textContent = "Saved. The homepage chart is updated.";
    saveStatus.classList.add("success");
    loadSales();
  });
}

document.addEventListener("DOMContentLoaded", initSalesAdmin);