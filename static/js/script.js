
const $ = (id) => document.getElementById(id);

let toastTimer;
let recruiterSearchTimer;


// ==========================================
// TOAST NOTIFICATION
// ==========================================

function showToast(message) {
    const toast = $("toast");

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 2600);
}


// ==========================================
// API HELPER
// ==========================================

async function api(url, options = {}) {
    const response = await fetch(url, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...(options.headers || {})
        }
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.error || "Request failed");
    }

    return data;
}


// ==========================================
// HTML SECURITY HELPER
// ==========================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, ch => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[ch]);
}

function safeURL(value) {
    try {
        const url = new URL(value);

        if (url.protocol === "http:" || url.protocol === "https:") {
            return escapeHTML(url.href);
        }
    } catch (error) {
        // Invalid URL
    }

    return "";
}


// ==========================================
// NAVIGATION
// ==========================================

function showView(name) {

    document.querySelectorAll(".view").forEach(view => {
        view.classList.add("hidden");
    });

    const selectedView = $("view-" + name);

    if (!selectedView) return;

    selectedView.classList.remove("hidden");

    document.querySelectorAll(".nav-item").forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.view === name
        );
    });

    const titles = {
        dashboard: "Overview",
        analyzer: "Job analyzer",
        recruiters: "Recruiters",
        drafts: "Email drafts"
    };

    $("page-title").textContent = titles[name] || "Overview";

    if (name === "dashboard") loadStats();

    if (name === "analyzer") loadPosts();

    if (name === "recruiters") {
        loadRecruiters($("recruiter-search").value.trim());
    }

    if (name === "drafts") loadDrafts();
}


document.querySelectorAll("[data-view]").forEach(button => {
    button.addEventListener("click", () => {
        showView(button.dataset.view);
    });
});


document.querySelectorAll("[data-go]").forEach(button => {
    button.addEventListener("click", () => {
        showView(button.dataset.go);
    });
});


// ==========================================
// DASHBOARD STATISTICS
// ==========================================

async function loadStats() {

    try {
        const stats = await api("/api/stats");

        $("stat-posts").textContent = stats.posts_analyzed;
        $("stat-recruiters").textContent = stats.recruiters;
        $("stat-drafts").textContent = stats.drafts;

    } catch (error) {
        showToast(error.message);
    }
}


// ==========================================
// JOB POST ANALYZER
// ==========================================

$("analyze-button").addEventListener("click", async () => {

    const postText = $("post-text").value.trim();

    if (!postText) {
        return showToast("Paste a job post first.");
    }

    const localDate = $("post-date").value;

    if (!localDate) {
        return showToast("Select the post date and time.");
    }

    const post = {
        post_text: postText,
        country: $("post-country").value,
        posted_at: new Date(localDate).toISOString(),
        post_url: $("post-url").value.trim()
    };

    const button = $("analyze-button");

    button.disabled = true;
    button.textContent = "Analyzing...";

    try {

        const data = await api("/api/analyze", {
            method: "POST",
            body: JSON.stringify({
                posts: [post]
            })
        });

        const box = $("analysis-result");

        box.classList.remove("hidden");

        if (!data.results.length) {

            box.textContent =
                "No match found. Check the post date, location and target keywords.";

        } else {

            const result = data.results[0];

            const sourceURL = safeURL(result.post_url);

            box.innerHTML = `
                <h3>✓ Matching post found</h3>

                <p>
                    <b>Matched keywords:</b>
                    ${result.matched_keywords.map(escapeHTML).join(", ")}
                </p>

                <p>
                    <b>Published emails:</b>
                    ${result.emails.length
                        ? result.emails.map(escapeHTML).join(", ")
                        : "No email found"}
                </p>

                <p>
                    <b>Country:</b>
                    ${escapeHTML(result.country)}
                </p>

                <p>
                    <b>Source:</b>
                    ${sourceURL
                        ? `<a class="text-link" href="${sourceURL}" target="_blank" rel="noopener noreferrer">Open source</a>`
                        : "Not provided"}
                </p>

                <p class="muted">
                    Verify contact details against their original source.
                </p>
            `;

            showToast("Matching post saved.");
        }

        await loadStats();
        await loadPosts();

    } catch (error) {

        showToast(error.message);

    } finally {

        button.disabled = false;
        button.textContent = "Analyze post →";
    }
});


// ==========================================
// LOAD ANALYZED POSTS
// ==========================================

async function loadPosts() {

    try {

        const posts = await api("/api/posts");

        const host = $("posts-list");

        if (!posts.length) {
            host.textContent = "No matching posts saved yet.";
            return;
        }

        host.innerHTML = `
            <table class="data-table">

                <thead>
                    <tr>
                        <th>Post</th>
                        <th>Keywords</th>
                        <th>Emails</th>
                        <th>Date</th>
                    </tr>
                </thead>

                <tbody>
                    ${posts.map(post => `
                        <tr>

                            <td>
                                ${escapeHTML(post.post_text.slice(0, 130))}
                            </td>

                            <td>
                                ${post.matched_keywords.map(keyword => `
                                    <span class="pill">
                                        ${escapeHTML(keyword)}
                                    </span>
                                `).join("")}
                            </td>

                            <td>
                                ${post.emails.map(escapeHTML).join("<br>") || "—"}
                            </td>

                            <td>
                                ${escapeHTML(
                                    new Date(post.posted_at).toLocaleString()
                                )}
                            </td>

                        </tr>
                    `).join("")}
                </tbody>

            </table>
        `;

    } catch (error) {
        showToast(error.message);
    }
}


// ==========================================
// ADD RECRUITER
// ==========================================

$("recruiter-form").addEventListener("submit", async event => {

    event.preventDefault();

    try {

        await api("/api/recruiters", {
            method: "POST",

            body: JSON.stringify({
                name: $("recruiter-name").value,
                email: $("recruiter-email").value,
                company: $("recruiter-company").value,
                notes: $("recruiter-notes").value
            })
        });

        event.target.reset();

        showToast("Recruiter saved.");

        await loadRecruiters(
            $("recruiter-search").value.trim()
        );

        await loadStats();

    } catch (error) {

        showToast(error.message);
    }
});


// ==========================================
// RECRUITER SEARCH
// ==========================================

async function loadRecruiters(search = "") {

    try {

        const url = "/api/recruiters?q=" +
            encodeURIComponent(search);

        const list = await api(url);

        const host = $("recruiters-list");

        if (!list.length) {

            host.textContent = search
                ? "No recruiters found matching your search."
                : "No recruiters saved yet.";

            return;
        }

        host.innerHTML = `
            <table class="data-table">

                <thead>
                    <tr>
                        <th>Name</th>
                        <th>Email</th>
                        <th>Company</th>
                        <th>Notes</th>
                        <th>Action</th>
                    </tr>
                </thead>

                <tbody>
                    ${list.map(recruiter => `
                        <tr>

                            <td>
                                ${escapeHTML(recruiter.name || "—")}
                            </td>

                            <td>
                                ${escapeHTML(recruiter.email)}
                            </td>

                            <td>
                                ${escapeHTML(recruiter.company || "—")}
                            </td>

                            <td>
                                ${escapeHTML(recruiter.notes || "—")}
                            </td>

                            <td>
                                <button
                                    class="small-btn danger"
                                    data-delete="${recruiter.id}">
                                    Delete
                                </button>
                            </td>

                        </tr>
                    `).join("")}
                </tbody>

            </table>
        `;


        // DELETE RECRUITER

        host.querySelectorAll("[data-delete]").forEach(button => {

            button.addEventListener("click", async () => {

                if (!confirm("Delete this recruiter?")) return;

                try {

                    await api(
                        "/api/recruiters/" + button.dataset.delete,
                        { method: "DELETE" }
                    );

                    showToast("Recruiter deleted.");

                    await loadRecruiters(
                        $("recruiter-search").value.trim()
                    );

                    await loadStats();

                } catch (error) {

                    showToast(error.message);
                }
            });
        });

    } catch (error) {

        showToast(error.message);
    }
}


// LIVE SEARCH EVENT

$("recruiter-search").addEventListener("input", () => {

    clearTimeout(recruiterSearchTimer);

    recruiterSearchTimer = setTimeout(() => {

        const searchValue = $("recruiter-search").value.trim();

        loadRecruiters(searchValue);

    }, 300);
});


// ==========================================
// EMAIL DRAFTS
// ==========================================

$("draft-form").addEventListener("submit", async event => {

    event.preventDefault();

    try {

        await api("/api/drafts", {
            method: "POST",

            body: JSON.stringify({
                recruiter_email: $("draft-email").value,
                subject: $("draft-subject").value,
                body: $("draft-body").value
            })
        });

        showToast("Email draft saved. It has not been sent.");

        await loadDrafts();
        await loadStats();

    } catch (error) {

        showToast(error.message);
    }
});


// ==========================================
// LOAD EMAIL DRAFTS
// ==========================================

async function loadDrafts() {

    try {

        const drafts = await api("/api/drafts");

        const host = $("drafts-list");

        if (!drafts.length) {

            host.innerHTML = `
                <div class="panel muted">
                    No drafts saved yet.
                </div>
            `;

            return;
        }

        host.innerHTML = drafts.map(draft => `
            <article class="draft-card">

                <h3>${escapeHTML(draft.subject)}</h3>

                <div class="muted">
                    To: ${escapeHTML(draft.recruiter_email)}
                    · ${escapeHTML(draft.created_at)}
                    · ${escapeHTML(draft.status)}
                </div>

                <p>${escapeHTML(draft.body)}</p>

                <button
                    class="small-btn"
                    data-copy="${draft.id}">
                    Copy message
                </button>

            </article>
        `).join("");


        // COPY DRAFT MESSAGE

        host.querySelectorAll("[data-copy]").forEach(button => {

            button.addEventListener("click", async () => {

                const draft = drafts.find(
                    item => String(item.id) === button.dataset.copy
                );

                if (!draft) return;

                try {

                    await navigator.clipboard.writeText(draft.body);

                    showToast("Message copied.");

                } catch (error) {

                    showToast(
                        "Clipboard unavailable. Copy the message manually."
                    );
                }
            });
        });

    } catch (error) {

        showToast(error.message);
    }
}


// ==========================================
// DEFAULT DATE AND INITIAL LOAD
// ==========================================

const now = new Date();

now.setMinutes(
    now.getMinutes() - now.getTimezoneOffset()
);

$("post-date").value = now.toISOString().slice(0, 16);


// Load dashboard statistics when website opens

loadStats();
