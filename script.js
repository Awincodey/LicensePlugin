import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import {
  getFirestore,
  collection,
  doc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  getDoc
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyC7zBumb8t1vtfEwwznk9Tcb7PUfO8tH30",
  authDomain: "autocount-plugin-license.firebaseapp.com",
  projectId: "autocount-plugin-license",
  storageBucket: "autocount-plugin-license.firebasestorage.app",
  messagingSenderId: "244905733686",
  appId: "1:244905733686:web:3ac83b4986ef0da7f5b297"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const state = {
  licenses: [],
  editingId: null
};

const licenseModal = document.getElementById("licenseModal");
const btnOpenLicenseModal = document.getElementById("btnOpenLicenseModal");
const btnCloseLicenseModal = document.getElementById("btnCloseLicenseModal");

const licenseKey = document.getElementById("licenseKey");
const licenseType = document.getElementById("licenseType");
const status = document.getElementById("status");
const expiryDate = document.getElementById("expiryDate");
const pluginName = document.getElementById("pluginName");
const companyName = document.getElementById("companyName");
const accountBookCode = document.getElementById("accountBookCode");
const isBlocked = document.getElementById("isBlocked");
const isUsedReadonly = document.getElementById("isUsedReadonly");
const notes = document.getElementById("notes");
const formTitle = document.getElementById("formTitle");
const formMessage = document.getElementById("formMessage");
const listMessage = document.getElementById("listMessage");
const btnGenerate = document.getElementById("btnGenerate");
const btnSave = document.getElementById("btnSave");
const btnReset = document.getElementById("btnReset");
const btnDelete = document.getElementById("btnDelete");
const btnRefresh = document.getElementById("btnRefresh");
const searchInput = document.getElementById("searchInput");
const filterType = document.getElementById("filterType");
const filterStatus = document.getElementById("filterStatus");
const filterBook = document.getElementById("filterBook");
const btnClearFilters = document.getElementById("btnClearFilters");
const licenseTableBody = document.getElementById("licenseTableBody");

function openLicenseModal() {
  licenseModal.classList.remove("hidden");
  document.body.classList.add("modal-open");

  setTimeout(() => {
    licenseKey.focus();
  }, 100);
}

function closeLicenseModal() {
  licenseModal.classList.add("hidden");
  document.body.classList.remove("modal-open");
}

function showMessage(container, type, text) {
  container.innerHTML = text ? `<div class="notice ${type}">${text}</div>` : "";
}

function generateKey(type) {
  const prefix = type === "full" ? "EMBM-FULL" : "EMBM-TRIAL";
  const randomA = Math.floor(10000 + Math.random() * 90000);
  const randomB = Math.floor(10000 + Math.random() * 90000);

  return `${prefix}-${randomA}-${randomB}`;
}

function formatDate(value) {
  if (!value) return "-";

  const d = new Date(value);

  if (isNaN(d)) return value;

  return d.toLocaleString();
}

function toDatetimeLocal(value) {
  if (!value) return "";

  const d = new Date(value);

  if (isNaN(d)) return "";

  const pad = (n) => String(n).padStart(2, "0");

  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromDatetimeLocal(value) {
  return value ? new Date(value).toISOString() : "";
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function normalizeBookCode(value) {
  return String(value || "").trim().toUpperCase();
}

function resetForm() {
  state.editingId = null;

  formTitle.textContent = "Create License";

  licenseKey.value = "";
  licenseType.value = "trial";
  status.value = "active";
  expiryDate.value = "";
  pluginName.value = "MyAutoCountPlugin";
  companyName.value = "";
  accountBookCode.value = "";
  isBlocked.value = "false";
  isUsedReadonly.value = "false";
  notes.value = "";

  licenseKey.disabled = false;
  btnDelete.classList.add("hidden");

  showMessage(formMessage, "", "");
}

function fillForm(item) {
  state.editingId = item.id;

  formTitle.textContent = `Edit License: ${item.id}`;

  licenseKey.value = item.id;
  licenseType.value = item.licenseType || "trial";
  status.value = item.status || "active";
  expiryDate.value = toDatetimeLocal(item.expiryDate);
  pluginName.value = item.pluginName || "MyAutoCountPlugin";
  companyName.value = item.companyName || "";
  accountBookCode.value = item.accountBookCode || "";
  isBlocked.value = String(item.isBlocked ?? false);
  isUsedReadonly.value = String(item.isUsed ?? false);
  notes.value = item.notes || "";

  licenseKey.disabled = true;
  btnDelete.classList.remove("hidden");

  showMessage(formMessage, "", "");

  openLicenseModal();
}

function getFormData() {
  return {
    id: licenseKey.value.trim(),
    licenseType: licenseType.value,
    status: status.value,
    expiryDate: fromDatetimeLocal(expiryDate.value),
    pluginName: pluginName.value.trim(),
    companyName: companyName.value.trim(),
    accountBookCode: normalizeBookCode(accountBookCode.value),
    isBlocked: isBlocked.value === "true",
    notes: notes.value.trim(),
    updatedAt: new Date().toISOString()
  };
}

function validateForm(data) {
  if (!data.id) return "License key is required.";

  if (!data.pluginName) return "Plugin name is required.";

  if (data.licenseType === "trial" && !data.expiryDate) {
    return "Expiry date is required for trial license.";
  }

  return "";
}

function getFilteredItems() {
  const q = searchInput.value.trim().toLowerCase();
  const bookFilter = normalizeBookCode(filterBook.value);

  return state.licenses.filter((item) => {
    const matchesSearch = !q || [
      item.id,
      item.companyName,
      item.pluginName,
      item.notes,
      item.activatedMachine,
      item.accountBookCode
    ]
      .join(" ")
      .toLowerCase()
      .includes(q);

    const matchesType =
      filterType.value === "all" || item.licenseType === filterType.value;

    const matchesStatus =
      filterStatus.value === "all" || item.status === filterStatus.value;

    const matchesBook =
      !bookFilter || normalizeBookCode(item.accountBookCode).includes(bookFilter);

    return matchesSearch && matchesType && matchesStatus && matchesBook;
  });
}

function renderTable() {
  const items = getFilteredItems();

  licenseTableBody.innerHTML = "";

  if (!items.length) {
    licenseTableBody.innerHTML = `<tr><td colspan="11">No licenses found.</td></tr>`;
    return;
  }

  for (const item of items) {
    const row = document.createElement("tr");

    row.innerHTML = `
      <td>${escapeHtml(item.id)}</td>

      <td>
        <span class="tag">${escapeHtml(item.licenseType || "-")}</span>
      </td>

      <td>
        <span class="tag">${escapeHtml(item.status || "-")}</span>
      </td>

      <td>${item.isBlocked ? "true" : "false"}</td>

      <td>${item.isUsed ? "true" : "false"}</td>

      <td>${escapeHtml(formatDate(item.expiryDate))}</td>

      <td>${escapeHtml(item.companyName || "-")}</td>

      <td>${escapeHtml(item.accountBookCode || "-")}</td>

      <td>${escapeHtml(item.activatedMachine || "-")}</td>

      <td>${escapeHtml(item.pluginName || "-")}</td>

      <td>
        <div class="small-actions">

          <button data-action="edit" data-id="${escapeHtml(item.id)}">
            Edit
          </button>

          <button data-action="toggle" data-id="${escapeHtml(item.id)}">
            ${item.isBlocked ? "Unblock" : "Block"}
          </button>

          <button data-action="reset-use" data-id="${escapeHtml(item.id)}">
            Reset Use
          </button>

          <button data-action="reset-binding" data-id="${escapeHtml(item.id)}">
            Reset Binding
          </button>

          <button data-action="delete" data-id="${escapeHtml(item.id)}">
            Delete
          </button>

        </div>
      </td>
    `;

    licenseTableBody.appendChild(row);
  }
}

async function loadLicenses() {
  try {
    showMessage(listMessage, "info", "Loading licenses...");

    const snap = await getDocs(collection(db, "plugin_licenses"));

    state.licenses = snap.docs.map((d) => ({
      id: d.id,
      ...d.data()
    }));

    // NEWEST LICENSE ALWAYS ON TOP
    state.licenses.sort((a, b) => {
      const dateA = new Date(a.createdAt || a.updatedAt || 0).getTime();
      const dateB = new Date(b.createdAt || b.updatedAt || 0).getTime();

      return dateB - dateA;
    });

    renderTable();

    showMessage(listMessage, "", "");
  } catch (error) {
    showMessage(listMessage, "error", error.message || "Failed to load licenses.");
  }
}

async function saveLicense() {
  const data = getFormData();
  const error = validateForm(data);

  if (error) {
    showMessage(formMessage, "error", error);
    return;
  }

  try {
    const ref = doc(db, "plugin_licenses", data.id);

    if (!state.editingId) {
      const existing = await getDoc(ref);

      if (existing.exists()) {
        showMessage(formMessage, "error", "License key already exists.");
        return;
      }

      await setDoc(ref, {
        ...data,
        accountBookCode: data.accountBookCode || "",
        isUsed: false,
        activatedMachine: "",
        activatedAt: "",
        lastCheckedAt: "",
        createdAt: new Date().toISOString()
      });
    } else {
      await updateDoc(ref, {
        licenseType: data.licenseType,
        status: data.status,
        expiryDate: data.expiryDate,
        pluginName: data.pluginName,
        companyName: data.companyName,
        accountBookCode: data.accountBookCode || "",
        isBlocked: data.isBlocked,
        notes: data.notes,
        updatedAt: data.updatedAt
      });
    }

    await loadLicenses();

    resetForm();
    closeLicenseModal();

    showMessage(listMessage, "success", "License saved successfully.");
  } catch (err) {
    showMessage(formMessage, "error", err.message || "Failed to save license.");
  }
}

async function removeLicense(id) {
  if (!confirm(`Delete license ${id}?`)) return;

  try {
    await deleteDoc(doc(db, "plugin_licenses", id));

    if (state.editingId === id) {
      resetForm();
      closeLicenseModal();
    }

    await loadLicenses();

    showMessage(listMessage, "success", "License deleted.");
  } catch (err) {
    showMessage(listMessage, "error", err.message || "Failed to delete license.");
  }
}

async function toggleBlockedValue(id) {
  const item = state.licenses.find((x) => x.id === id);

  if (!item) return;

  try {
    await updateDoc(doc(db, "plugin_licenses", id), {
      isBlocked: !item.isBlocked,
      updatedAt: new Date().toISOString()
    });

    await loadLicenses();

    const current = state.licenses.find((x) => x.id === id);

    if (current && state.editingId === id) {
      fillForm(current);
    }
  } catch (err) {
    showMessage(listMessage, "error", err.message || "Failed to update blocked value.");
  }
}

async function resetUsage(id) {
  if (!confirm(`Reset one-time use for ${id}?`)) return;

  try {
    await updateDoc(doc(db, "plugin_licenses", id), {
      isUsed: false,
      activatedMachine: "",
      activatedAt: "",
      lastCheckedAt: "",
      updatedAt: new Date().toISOString()
    });

    await loadLicenses();

    const current = state.licenses.find((x) => x.id === id);

    if (current && state.editingId === id) {
      fillForm(current);
    }

    showMessage(listMessage, "success", "License usage reset successfully.");
  } catch (err) {
    showMessage(listMessage, "error", err.message || "Failed to reset usage.");
  }
}

async function resetBinding(id) {
  if (!confirm(`Reset machine + account book binding for ${id}?`)) return;

  try {
    await updateDoc(doc(db, "plugin_licenses", id), {
      isUsed: false,
      activatedMachine: "",
      activatedAt: "",
      lastCheckedAt: "",
      accountBookCode: "",
      updatedAt: new Date().toISOString()
    });

    await loadLicenses();

    const current = state.licenses.find((x) => x.id === id);

    if (current && state.editingId === id) {
      fillForm(current);
    }

    showMessage(listMessage, "success", "Binding reset successfully.");
  } catch (err) {
    showMessage(listMessage, "error", err.message || "Failed to reset binding.");
  }
}

btnOpenLicenseModal.addEventListener("click", () => {
  resetForm();
  openLicenseModal();
});

btnCloseLicenseModal.addEventListener("click", () => {
  closeLicenseModal();
});

licenseModal.addEventListener("click", (event) => {
  if (event.target === licenseModal) {
    closeLicenseModal();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !licenseModal.classList.contains("hidden")) {
    closeLicenseModal();
  }
});

btnGenerate.addEventListener("click", () => {
  licenseKey.value = generateKey(licenseType.value);

  if (licenseType.value === "trial" && !expiryDate.value) {
    const d = new Date();

    d.setDate(d.getDate() + 30);

    expiryDate.value = toDatetimeLocal(d.toISOString());
  }

  if (licenseType.value === "full") {
    expiryDate.value = "";
  }
});

licenseType.addEventListener("change", () => {
  if (licenseType.value === "full") {
    expiryDate.value = "";
  }
});

btnSave.addEventListener("click", saveLicense);

btnReset.addEventListener("click", resetForm);

btnDelete.addEventListener("click", () => {
  if (state.editingId) {
    removeLicense(state.editingId);
  }
});

btnRefresh.addEventListener("click", loadLicenses);

btnClearFilters.addEventListener("click", () => {
  searchInput.value = "";
  filterType.value = "all";
  filterStatus.value = "all";
  filterBook.value = "";

  renderTable();
});

searchInput.addEventListener("input", renderTable);
filterType.addEventListener("change", renderTable);
filterStatus.addEventListener("change", renderTable);
filterBook.addEventListener("input", renderTable);

licenseTableBody.addEventListener("click", (event) => {
  const btn = event.target.closest("button");

  if (!btn) return;

  const id = btn.dataset.id;
  const action = btn.dataset.action;
  const item = state.licenses.find((x) => x.id === id);

  if (!item) return;

  if (action === "edit") fillForm(item);

  if (action === "toggle") toggleBlockedValue(id);

  if (action === "reset-use") resetUsage(id);

  if (action === "reset-binding") resetBinding(id);

  if (action === "delete") removeLicense(id);
});

resetForm();

loadLicenses();