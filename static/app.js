const state = {
    patients: [],
    editingId: null
};

const tableBody = document.querySelector("#patients-table");
const emptyState = document.querySelector("#empty-state");
const modal = document.querySelector("#patient-modal");
const form = document.querySelector("#patient-form");
const formTitle = document.querySelector("#form-title");
const saveButton = document.querySelector("#save-button");
const searchInput = document.querySelector("#search-input");
const toast = document.querySelector("#toast");

// Secure age computing method
function calculateAge(dobString) {
    if (!dobString) return "";
    const birthDate = new Date(dobString);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
        age--;
    }
    return age;
}

const escapeHtml = (value) => String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "'");

const showToast = (message, type = "success") => {
    toast.textContent = message;
    toast.className = `toast ${type}`;
    setTimeout(() => {
        toast.className = "toast hidden";
    }, 2800);
};

const formatValue = (value) => Number(value).toFixed(1).replace(".0", "");

// Improved status parsing: checks for positive metrics rather than rigid text blocks
const getStatus = (remarks) => {
    const text = (remarks || "").toLowerCase();
    if (text.includes("no major concerns") || text.includes("normal") || text.includes("within common screening")) {
        return ["Within range", "status-normal"];
    }
    return ["Review", "status-review"];
};

const updateStats = () => {
    const normal = state.patients.filter((patient) => getStatus(patient.remarks)[0] === "Within range").length;
    document.querySelector("#total-records").textContent = state.patients.length;
    document.querySelector("#normal-records").textContent = normal;
    document.querySelector("#review-records").textContent = state.patients.length - normal;
};

const renderPatients = () => {
    const term = searchInput.value.trim().toLowerCase();
    const patients = state.patients.filter((patient) =>
        patient.full_name.toLowerCase().includes(term) || patient.email.toLowerCase().includes(term)
    );

    tableBody.innerHTML = patients.map((patient) => {
        const [status, statusClass] = getStatus(patient.remarks);
        const age = calculateAge(patient.date_of_birth);
        
        return `
            <tr>
                <td>
                    <strong>${escapeHtml(patient.full_name)}</strong>
                    <small>${escapeHtml(patient.email)}</small>
                </td>
                <td>
                    ${escapeHtml(patient.date_of_birth)} 
                    <span class="age-badge" style="opacity: 0.8; font-size: 0.85em;">(${age} yrs)</span>
                </td>
                <td>${formatValue(patient.glucose)}</td>
                <td>${formatValue(patient.haemoglobin)}</td>
                <td>${formatValue(patient.cholesterol)}</td>
                <td class="remarks-cell">
                    <span class="status-pill ${statusClass}">${status}</span>
                    <p>${escapeHtml(patient.remarks)}</p>
                </td>
                <td>
                    <div class="row-actions">
                        <button class="action-button edit-button" data-id="${patient.id}">Edit</button>
                        <button class="action-button delete-button" data-id="${patient.id}">Delete</button>
                    </div>
                </td>
            </tr>
        `;
    }).join("");

    emptyState.classList.toggle("hidden", state.patients.length > 0);
    updateStats();
};

const loadPatients = async () => {
    try {
        const response = await fetch("/api/patients");
        state.patients = await response.json();
        renderPatients();
    } catch {
        showToast("Unable to load patient records.", "error");
    }
};

const clearErrors = () => {
    document.querySelectorAll(".field-error").forEach((field) => {
        field.textContent = "";
    });
};

const openForm = (patient = null) => {
    form.reset();
    clearErrors();
    state.editingId = patient?.id || null;
    formTitle.textContent = patient ? "Edit patient" : "Add patient";
    saveButton.textContent = patient ? "Update record" : "Save record";

    if (patient) {
        Object.entries(patient).forEach(([key, value]) => {
            if (form.elements[key]) {
                form.elements[key].value = value;
            }
        });
    }

    modal.classList.remove("hidden");
};

const closeForm = () => {
    modal.classList.add("hidden");
    state.editingId = null;
};

const showErrors = (errors) => {
    Object.entries(errors).forEach(([field, message]) => {
        const errorField = document.querySelector(`[data-error="${field}"]`);
        if (errorField) {
            errorField.textContent = message;
        }
    });
};

form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearErrors();
    saveButton.disabled = true;
    saveButton.textContent = "Generating remarks...";

    const payload = Object.fromEntries(new FormData(form).entries());
    const url = state.editingId ? `/api/patients/${state.editingId}` : "/api/patients";
    const method = state.editingId ? "PUT" : "POST";

    try {
        const response = await fetch(url, {
            method,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        const result = await response.json();

        if (!response.ok) {
            showErrors(result.errors || {});
            showToast(result.error || "Please check the form values.", "error");
            return;
        }

        closeForm();
        await loadPatients();
        showToast(method === "POST" ? "Patient record added." : "Patient record updated.");
    } catch {
        showToast("Unable to save the patient record.", "error");
    } finally {
        saveButton.disabled = false;
        saveButton.textContent = state.editingId ? "Update record" : "Save record";
    }
});

tableBody.addEventListener("click", async (event) => {
    const id = Number(event.target.dataset.id);
    if (!id) {
        return;
    }

    if (event.target.classList.contains("edit-button")) {
        openForm(state.patients.find((patient) => patient.id === id));
    }

    if (event.target.classList.contains("delete-button")) {
        const patient = state.patients.find((item) => item.id === id);
        if (!confirm(`Delete ${patient.full_name}'s record?`)) {
            return;
        }

        const response = await fetch(`/api/patients/${id}`, { method: "DELETE" });
        if (response.ok) {
            await loadPatients();
            showToast("Patient record deleted.");
        } else {
            showToast("Unable to delete the patient record.", "error");
        }
    }
});

document.querySelector("#open-form-button").addEventListener("click", () => openForm());
document.querySelector("#empty-add-button").addEventListener("click", () => openForm());
document.querySelector("#close-form-button").addEventListener("click", closeForm);
document.querySelector("#cancel-button").addEventListener("click", closeForm);
searchInput.addEventListener("input", renderPatients);
modal.addEventListener("click", (event) => {
    if (event.target === modal) {
        closeForm();
    }
});

loadPatients();
