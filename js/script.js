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

// ====== Total Sales (homepage) ======
// Admin enters the number of millions (62 = "$62 Million+")
function formatDollars(value) {
  return "$" + Number(value).toLocaleString("en-US", { maximumFractionDigits: 2 }) + " Million+";
}

// Counter and timeline are driven by one animation, so they start and finish together
function salesAnimate(section, target, duration) {
  const amountEl = $("sales-amount");
  const fill = $("sales-track-fill");
  const years = section.querySelectorAll(".sales-year");
  const decimals = (String(Math.round(target * 100) / 100).split(".")[1] || "").length; // no unnecessary decimals

  function render(p) {                               // p: 0 to 1
    const n = (target * p).toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
    amountEl.innerHTML = '$<span class="sales-num">' + n + '</span> Million+';
    fill.style.width = (p * 100) + "%";
    years.forEach((y, i) => y.classList.toggle("is-done", p * 100 >= (i / (years.length - 1)) * 100 - 0.001));
  }
  function finish() {
    render(1);
    section.classList.add("is-complete");            // automatic hover look + glowing 2027 marker
  }

  render(0);
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) { finish(); return; }
  const start = performance.now();
  function step(now) {
    const t = Math.min((now - start) / duration, 1);
    render(1 - Math.pow(1 - t, 3));                  // same ease-out for both
    if (t < 1) requestAnimationFrame(step);
    else finish();
  }
  requestAnimationFrame(step);
}

async function initTotalSales() {
  const section = $("total-sales-section");
  if (!section || !sb) return;                       // not the homepage, or Supabase not configured

  const { data, error } = await sb.from("total_sales").select("amount").eq("id", 1).maybeSingle();
  if (error || !data) { if (error) console.error(error); return; }

  const amount = Number(data.amount);
  if (!(amount > 0)) return;                         // 0 = keep the whole section hidden
  section.hidden = false;

  let started = false;
  function startAnimation() {
    if (started) return;
    started = true;
    salesAnimate(section, amount, 6000);
  }
  // Phones and small tablets: start when the timeline comes into view.
  // Desktop: start immediately, as soon as the page has loaded.
  const isMobile = window.matchMedia("(max-width: 860px), (pointer: coarse)").matches;
  if (isMobile && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { startAnimation(); observer.disconnect(); }
    }, { threshold: 0.5 });
    observer.observe($("sales-timeline"));
  } else {
    startAnimation();
  }
}

document.addEventListener("DOMContentLoaded", initTotalSales);

// ====== Total Sales Management (admin) ======
function initSalesAdmin() {
  const section = $("section-sales");
  const navBtn = $("sales-nav-btn");
  if (!section || !navBtn || !sb) return;

  const status = $("sales-admin-status");
  const form = $("sales-admin-form");
  const input = $("sales-amount-input");
  const current = $("sales-current-value");
  const saveBtn = $("sales-save-btn");
  const saveStatus = $("sales-save-status");

  async function loadSales() {
    status.hidden = false;
    status.textContent = "Loading...";
    form.hidden = true;
    const { data, error } = await sb.from("total_sales").select("amount").eq("id", 1).maybeSingle();
    if (error) { status.textContent = "Could not load total sales: " + error.message; return; }
    const amount = data ? Number(data.amount) : 0;
    input.value = amount;
    current.textContent = amount > 0 ? formatDollars(amount) : "Hidden (amount is 0)";
    status.hidden = true;
    form.hidden = false;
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

  saveBtn.addEventListener("click", async () => {
    saveStatus.className = "form-status";
    saveStatus.textContent = "";
    const value = Number(input.value);
    if (input.value === "" || !isFinite(value) || value < 0) {
      saveStatus.textContent = "Please enter a valid amount (0 or more).";
      saveStatus.classList.add("error");
      return;
    }
    saveBtn.disabled = true;
    const { data, error } = await sb.from("total_sales")
      .update({ amount: Math.round(value * 100) / 100, updated_at: new Date().toISOString() })
      .eq("id", 1)
      .select();
    saveBtn.disabled = false;

    if (error || !data || data.length === 0) {
      saveStatus.textContent = "Save failed: " + (error ? error.message : "you do not have permission.");
      saveStatus.classList.add("error");
      return;
    }
    saveStatus.textContent = "Saved. The homepage is updated.";
    saveStatus.classList.add("success");
    loadSales();
  });
}

document.addEventListener("DOMContentLoaded", initSalesAdmin);

// ====== Request Service form -> Supabase "inquiries" (kind = service) ======
function initServiceForm() {
  const form = $("service-form");
  if (!form) return;
  const status = $("service-status");
  const btn = $("service-submit");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    status.className = "form-status";
    status.textContent = "";

    const fd = new FormData(form);
    const name = String(fd.get("name") || "").trim();
    const email = String(fd.get("email") || "").trim();
    const phone = String(fd.get("phone") || "").trim();
    const message = String(fd.get("message") || "").trim();
    const services = fd.getAll("services");

    if (!name || !email || !phone) {
      status.textContent = "Please fill in your name, email and phone number.";
      status.classList.add("error");
      return;
    }
    if (!services.length) {
      status.textContent = "Please select at least one service.";
      status.classList.add("error");
      return;
    }
    if (!sb) {
      status.textContent = "The form is not available yet (Supabase is not configured).";
      status.classList.add("error");
      return;
    }

    const payload = { kind: "service", name, email, phone, product: services.join(", ") };
    if (message) payload.message = message;

    btn.disabled = true;
    const { error } = await sb.from("inquiries").insert(payload);
    btn.disabled = false;

    if (error) {
      console.error(error);
      status.textContent = "Sorry, something went wrong. Please try again or contact us by phone.";
      status.classList.add("error");
    } else {
      status.textContent = "Thank you! We have received your service request and will get in touch soon.";
      status.classList.add("success");
      form.reset();
    }
  });
}

document.addEventListener("DOMContentLoaded", initServiceForm);

// ====== Business / contact info (all pages) ======
function applyBusinessInfo(info) {
  document.querySelectorAll("[data-biz]").forEach((el) => {
    const v = info[el.dataset.biz];
    if (v) el.textContent = v;
  });
  document.querySelectorAll("[data-biz-href]").forEach((el) => {
    const key = el.dataset.bizHref;
    const v = info[key];
    let href = "";
    if (v) {
      if (key === "phone") href = "tel:" + String(v).replace(/[^\d+]/g, "");
      else if (key === "whatsapp") href = "https://wa.me/" + String(v).replace(/\D/g, "");
      else if (key === "email") href = "mailto:" + v;
      else href = v;
    }
    if (href) { el.href = href; el.hidden = false; }
    else if (key === "facebook" || key === "linkedin") el.hidden = true;
  });
  const wa = $("whatsapp-float");
  if (wa && info.whatsapp) wa.href = "https://wa.me/" + String(info.whatsapp).replace(/\D/g, "");
  const map = $("contact-map");
  if (map) {
    const q = (info.map_latitude != null && info.map_longitude != null)
      ? info.map_latitude + "," + info.map_longitude
      : info.address;
    if (q) map.src = "https://www.google.com/maps?q=" + encodeURIComponent(q) + "&output=embed";
  }
}

async function initBusinessInfo() {
  if (!sb || $("admin-page")) return;
  const { data, error } = await sb.from("business_info").select("*").eq("id", 1).maybeSingle();
  if (error || !data) { if (error) console.error(error); return; }
  applyBusinessInfo({
    phone: data.phone, whatsapp: data.whatsapp, email: data.email, address: data.address,
    map_latitude: data.map_latitude, map_longitude: data.map_longitude,
    facebook: data.facebook_url, linkedin: data.linkedin_url
  });
}
document.addEventListener("DOMContentLoaded", initBusinessInfo);

// ====== Contact Info management (admin) ======
function initContactAdmin() {
  const section = $("section-contact");
  const navBtn = $("contact-nav-btn");
  if (!section || !navBtn || !sb) return;

  const status = $("contact-admin-status");
  const form = $("contact-admin-form");
  const saveBtn = $("contact-save-btn");
  const saveStatus = $("contact-save-status");
  const f = {
    phone: $("biz-phone"), whatsapp: $("biz-whatsapp"), email: $("biz-email"), address: $("biz-address"),
    lat: $("biz-lat"), lng: $("biz-lng"), facebook: $("biz-facebook"), linkedin: $("biz-linkedin")
  };

  async function loadContact() {
    status.hidden = false;
    status.textContent = "Loading...";
    form.hidden = true;
    const { data, error } = await sb.from("business_info").select("*").eq("id", 1).maybeSingle();
    if (error) { status.textContent = "Could not load contact info: " + error.message; return; }
    const d = data || {};
    f.phone.value = d.phone || "";
    f.whatsapp.value = d.whatsapp || "";
    f.email.value = d.email || "";
    f.address.value = d.address || "";
    f.lat.value = d.map_latitude ?? "";
    f.lng.value = d.map_longitude ?? "";
    f.facebook.value = d.facebook_url || "";
    f.linkedin.value = d.linkedin_url || "";
    status.hidden = true;
    form.hidden = false;
  }

  navBtn.addEventListener("click", () => {
    ["dashboard", "news", "inquiries", "sales"].forEach((s) => { const el = $("section-" + s); if (el) el.hidden = true; });
    section.hidden = false;
    document.querySelectorAll(".admin-nav-btn").forEach((b) => b.classList.toggle("active", b === navBtn));
    $("admin-section-title").textContent = "Contact & Business Info";
    saveStatus.textContent = "";
    loadContact();
  });

  // Hide this section when any other menu item is clicked
  document.querySelectorAll(".admin-nav-btn:not(#contact-nav-btn)").forEach((b) => {
    b.addEventListener("click", () => { section.hidden = true; });
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    saveStatus.className = "form-status";
    saveStatus.textContent = "";
    const fail = (msg) => { saveStatus.textContent = msg; saveStatus.classList.add("error"); };

    const phone = f.phone.value.trim(), whatsapp = f.whatsapp.value.trim();
    const email = f.email.value.trim(), address = f.address.value.trim();
    if (!phone || !whatsapp || !email || !address) return fail("Phone, WhatsApp, email and address are required.");
    if (!/^\S+@\S+\.\S+$/.test(email)) return fail("Please enter a valid email address.");

    const latTxt = f.lat.value.trim(), lngTxt = f.lng.value.trim();
    let lat = null, lng = null;
    if (latTxt || lngTxt) {
      lat = Number(latTxt); lng = Number(lngTxt);
      if (!latTxt || !lngTxt || !isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
        return fail("Enter both latitude and longitude as valid numbers, or leave both empty.");
      }
    }
    const social = (v) => v.trim();
    for (const url of [social(f.facebook.value), social(f.linkedin.value)]) {
      if (url && !/^https?:\/\//i.test(url)) return fail("Social links must start with http:// or https://");
    }

    saveBtn.disabled = true;
    const { data, error } = await sb.from("business_info").upsert({
      id: 1, phone, whatsapp, email, address,
      map_latitude: lat, map_longitude: lng,
      facebook_url: social(f.facebook.value), linkedin_url: social(f.linkedin.value),
      updated_at: new Date().toISOString()
    }).select();
    saveBtn.disabled = false;

    if (error || !data || data.length === 0) {
      return fail("Save failed: " + (error ? error.message : "you do not have permission."));
    }
    saveStatus.textContent = "Saved. The website is updated.";
    saveStatus.classList.add("success");
  });
}
document.addEventListener("DOMContentLoaded", initContactAdmin);