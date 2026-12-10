let apiUrl = "";
let apiKey = "";
let equipment = [];
let connected = false;
let editingId = null;

const $ = (id) => document.getElementById(id);

async function apiRequest(path, method = "GET", data = null) {
    const options = {
        method: method,
        headers: {
            "x-api-key": apiKey
        }
    };

    if (data !== null) {
        options.headers["Content-Type"] = "application/json";
        options.body = JSON.stringify(data);
    }

    const response = await fetch(`${apiUrl}${path}`, options);
    const result = await response.json();

    if (!response.ok) {
        throw new Error(
            result.message || `HTTP Error ${response.status}`
        );
    }

    return result;
}

function setConnectionStatus(status) {
    connected = status;

    const indicator = $("connection-status");

    indicator.textContent = status
        ? "Connected to AWS"
        : "Disconnected";

    indicator.classList.toggle("connected", status);

    $("add-equipment").disabled = !status;
    $("refresh-button").disabled = !status;
}

$("connection-form").addEventListener("submit", async (event) => {
    event.preventDefault();

    const button = event.currentTarget.querySelector(
        'button[type="submit"]'
    );

    setConnectionStatus(false);
    equipment = [];
    updateDashboard();
    renderEquipment();

    button.disabled = true;
    button.textContent = "Connecting...";

    try {
        const url = new URL($("api-url").value.trim());

        // Only accept HTTPS Lambda Function URLs
        if (
            url.protocol !== "https:" ||
            !/^[a-z0-9-]+\.lambda-url\.[a-z0-9-]+\.on\.aws$/.test(
                url.hostname
            ) ||
            url.username ||
            url.password ||
            url.port ||
            url.search ||
            url.hash ||
            url.pathname !== "/"
        ) {
            throw new Error("Enter a valid Lambda Function URL.");
        }

        apiUrl = url.origin;
        apiKey = $("api-key").value.trim();

        await loadEquipment();

        setConnectionStatus(true);

        showNotification(
            "Successfully connected to AWS Lambda.",
            "success"
        );

    } catch (error) {
        setConnectionStatus(false);

        apiUrl = "";
        apiKey = "";

        showNotification(
            `Connection failed: ${error.message}`,
            "error"
        );

    } finally {
        button.disabled = false;
        button.textContent = "Connect to AWS";
    }
});

let notificationTimer;

function showNotification(message, type = "info") {
    const notification = $("notification");

    clearTimeout(notificationTimer);

    notification.textContent = message;
    notification.className = type;
    notification.hidden = false;

    notificationTimer = setTimeout(() => {
        notification.hidden = true;
    }, 6000);
}

async function loadEquipment() {
    const result = await apiRequest("/equipment");

    if (!Array.isArray(result)) {
        throw new Error("Invalid equipment response.");
    }

    equipment = result;

    updateDashboard();
    renderEquipment();
}

function updateDashboard() {
    $("total-equipment").textContent = equipment.length;

    $("total-available").textContent = equipment.filter(
        (item) => item.status === "available"
    ).length;

    $("total-borrowed").textContent = equipment.filter(
        (item) => item.status === "borrowed"
    ).length;
}

function escapeHTML(value) {
    const characters = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    };

    return String(value ?? "").replace(
        /[&<>"']/g,
        (character) => characters[character]
    );
}

function renderEquipment() {
    const search = $("search-input").value.toLowerCase();
    const status = $("status-filter").value;

    const filtered = equipment.filter((item) => {
        const searchable = [
            item.id,
            item.name,
            item.category,
            item.borrower
        ].join(" ").toLowerCase();

        const matchesSearch = searchable.includes(search);

        const matchesStatus =
            status === "all" || item.status === status;

        return matchesSearch && matchesStatus;
    });

    const tbody = $("equipment-list");

    if (filtered.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="empty-state">
                    No equipment found.
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = filtered.map((item) => {
        const id = escapeHTML(item.id);
        const isBorrowed = item.status === "borrowed";

        return `
            <tr>
                <td><strong>${id}</strong></td>

                <td>${escapeHTML(item.name)}</td>

                <td>${escapeHTML(item.category || "-")}</td>

                <td>
                    <span class="status-badge ${
                        isBorrowed ? "borrowed" : "available"
                    }">
                        ${isBorrowed ? "Borrowed" : "Available"}
                    </span>
                </td>

                <td>
                    ${escapeHTML(
                        isBorrowed ? item.borrower || "-" : "-"
                    )}
                </td>

                <td>
                    ${escapeHTML(
                        isBorrowed ? item.due_date || "-" : "-"
                    )}
                </td>

                <td>
                    <div class="actions">

                        <button
                            class="btn btn-secondary btn-sm"
                            data-action="edit"
                            data-id="${id}">
                            Edit
                        </button>

                        <button
                            class="btn btn-sm ${
                                isBorrowed
                                    ? "btn-success"
                                    : "btn-warning"
                            }"
                            data-action="${
                                isBorrowed ? "return" : "borrow"
                            }"
                            data-id="${id}">
                            ${isBorrowed ? "Return" : "Borrow"}
                        </button>

                        <button
                            class="btn btn-danger btn-sm"
                            data-action="delete"
                            data-id="${id}">
                            Delete
                        </button>

                    </div>
                </td>
            </tr>
        `;
    }).join("");
}

$("search-input").addEventListener("input", renderEquipment);

$("status-filter").addEventListener("change", renderEquipment);

$("refresh-button").addEventListener("click", async () => {
    if (!connected) return;

    try {
        await loadEquipment();

        showNotification(
            "Equipment list refreshed.",
            "success"
        );

    } catch (error) {
        showNotification(error.message, "error");
    }
});

$("add-equipment").addEventListener("click", () => {
    if (!connected) return;

    editingId = null;

    $("equipment-form").reset();
    $("dialog-title").textContent = "Add Equipment";
    $("equipment-id").readOnly = false;

    $("equipment-dialog").showModal();
});

function editEquipment(id) {
    const item = equipment.find((item) => item.id === id);

    if (!item) return;

    editingId = id;

    $("dialog-title").textContent = "Edit Equipment";
    $("equipment-id").value = item.id;
    $("equipment-id").readOnly = true;
    $("equipment-name").value = item.name;
    $("equipment-category").value = item.category || "";

    $("equipment-dialog").showModal();
}

$("cancel-equipment").addEventListener("click", () => {
    $("equipment-dialog").close();
});

$("equipment-form").addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!connected) return;

    const id = $("equipment-id").value.trim();
    const name = $("equipment-name").value.trim();
    const category = $("equipment-category").value.trim();

    if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) {
        alert("Invalid equipment ID format.");
        return;
    }

    if (!name || !category) {
        alert("Name and category are required.");
        return;
    }

    const button = event.currentTarget.querySelector(
        'button[type="submit"]'
    );

    button.disabled = true;

    try {
        if (editingId !== null) {
            await apiRequest(
                `/equipment/${encodeURIComponent(editingId)}`,
                "PUT",
                { name, category }
            );

        } else {
            await apiRequest("/equipment", "POST", {
                id,
                name,
                category,
                status: "available"
            });
        }

        $("equipment-dialog").close();

        await refreshAfterMutation(
            editingId !== null
                ? "Equipment updated successfully."
                : "Equipment added successfully."
        );

    } catch (error) {
        alert(error.message);

    } finally {
        button.disabled = false;
    }
});

function getLocalDate() {
    const date = new Date();

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function borrowEquipment(id) {
    $("borrow-form").reset();

    $("borrow-equipment-id").value = id;
    $("borrowed-at").value = getLocalDate();
    $("due-date").min = getLocalDate();

    $("borrow-dialog").showModal();
}

$("borrowed-at").addEventListener("change", () => {
    $("due-date").min = $("borrowed-at").value;
});

$("cancel-borrow").addEventListener("click", () => {
    $("borrow-dialog").close();
});

$("borrow-form").addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!connected) return;

    const id = $("borrow-equipment-id").value;
    const borrower = $("borrower-name").value.trim();
    const borrowedAt = $("borrowed-at").value;
    const dueDate = $("due-date").value;

    if (!borrower || !borrowedAt || !dueDate) {
        alert("All borrowing fields are required.");
        return;
    }

    if (dueDate < borrowedAt) {
        alert("Due date cannot be before borrowing date.");
        return;
    }

    const button = event.currentTarget.querySelector(
        'button[type="submit"]'
    );

    button.disabled = true;

    try {
        await apiRequest(
            `/equipment/${encodeURIComponent(id)}`,
            "PUT",
            {
                status: "borrowed",
                borrower: borrower,
                borrowed_at: borrowedAt,
                due_date: dueDate
            }
        );

        $("borrow-dialog").close();

        await refreshAfterMutation(
            "Equipment borrowed successfully."
        );

    } catch (error) {
        alert(error.message);

    } finally {
        button.disabled = false;
    }
});

async function returnEquipment(id) {
    const confirmed = confirm(
        `Return equipment ${id}?`
    );

    if (!confirmed) return;

    try {
        await apiRequest(
            `/equipment/${encodeURIComponent(id)}`,
            "PUT",
            {
                status: "available",
                borrower: null,
                borrowed_at: null,
                due_date: null
            }
        );

        await refreshAfterMutation(
            "Equipment returned successfully."
        );

    } catch (error) {
        showNotification(error.message, "error");
    }
}

async function deleteEquipment(id) {
    const confirmed = confirm(
        `Are you sure you want to delete ${id}?`
    );

    if (!confirmed) return;

    try {
        await apiRequest(
            `/equipment/${encodeURIComponent(id)}`,
            "DELETE"
        );

        await refreshAfterMutation(
            "Equipment deleted successfully."
        );

    } catch (error) {
        showNotification(error.message, "error");
    }
}

async function refreshAfterMutation(message) {
    try {
        await loadEquipment();
        showNotification(message, "success");

    } catch (error) {
        showNotification(
            `${message} However, refresh failed: ${error.message}`,
            "error"
        );
    }
}

$("equipment-list").addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-action]");

    if (!button || !connected || button.disabled) return;

    const id = button.dataset.id;
    const action = button.dataset.action;

    button.disabled = true;

    try {
        switch (action) {
            case "edit":
                editEquipment(id);
                break;

            case "borrow":
                borrowEquipment(id);
                break;

            case "return":
                await returnEquipment(id);
                break;

            case "delete":
                await deleteEquipment(id);
                break;
        }

    } finally {
        button.disabled = false;
    }
});

setConnectionStatus(false);
updateDashboard();
