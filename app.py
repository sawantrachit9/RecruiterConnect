import csv
import io
import json
import re
from datetime import datetime, timezone
from flask import Flask, render_template, request, jsonify, Response
from database import get_connection, init_db
from analyzer import analyze_post

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 1 * 1024 * 1024
init_db()

def clean_text(value, limit=5000):
    return str(value or "").strip()[:limit]

@app.get("/")
def dashboard():
    return render_template("index.html")

@app.get("/api/stats")
def stats():
    with get_connection() as conn:
        posts = conn.execute("SELECT COUNT(*) FROM posts").fetchone()[0]
        recruiters = conn.execute("SELECT COUNT(*) FROM recruiters").fetchone()[0]
        drafts = conn.execute("SELECT COUNT(*) FROM email_drafts").fetchone()[0]
        return jsonify({"posts_analyzed": posts, "recruiters": recruiters, "drafts": drafts})

@app.post("/api/analyze")
def analyze():
    data = request.get_json(silent=True) or {}
    posts = data.get("posts")
    if not isinstance(posts, list):
        return jsonify({"error": "Send a 'posts' array."}), 400
    if len(posts) > 200:
        return jsonify({"error": "Maximum 200 posts per request."}), 400

    results = []
    rejected = 0
    for item in posts:
        if not isinstance(item, dict):
            rejected += 1
            continue
        result = analyze_post(item)
        if result:
            results.append(result)
            with get_connection() as conn:
                conn.execute(
                    """INSERT INTO posts
                    (post_text,country,posted_at,post_url,matched_keywords,emails)
                    VALUES (?,?,?,?,?,?)""",
                    (result["post_text"], result["country"], result["posted_at"],
                     result["post_url"], json.dumps(result["matched_keywords"]),
                     json.dumps(result["emails"]))
                )
        else:
            rejected += 1

    return jsonify({
        "success": True,
        "total_matches": len(results),
        "rejected_or_not_matching": rejected,
        "results": results
    })

@app.get("/api/posts")
def list_posts():
    with get_connection() as conn:
        rows = conn.execute("SELECT * FROM posts ORDER BY id DESC LIMIT 200").fetchall()
    result = []
    for row in rows:
        item = dict(row)
        item["matched_keywords"] = json.loads(item["matched_keywords"])
        item["emails"] = json.loads(item["emails"])
        result.append(item)
    return jsonify(result)

@app.get("/api/recruiters")
def list_recruiters():
    search = clean_text(request.args.get("q"), 100)

    with get_connection() as conn:
        if search:
            term = f"%{search}%"
            rows = conn.execute(
                """
                SELECT * FROM recruiters
                WHERE name LIKE ?
                   OR email LIKE ?
                   OR company LIKE ?
                ORDER BY id DESC
                """,
                (term, term, term)
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM recruiters ORDER BY id DESC"
            ).fetchall()

    return jsonify([dict(row) for row in rows])

@app.post("/api/recruiters")
def add_recruiter():
    data = request.get_json(silent=True) or {}
    name = clean_text(data.get("name"), 100)
    email = clean_text(data.get("email"), 254).lower()
    company = clean_text(data.get("company"), 120)
    notes = clean_text(data.get("notes"), 1000)

    if not re.fullmatch(r"[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", email):
        return jsonify({"error": "Enter a valid email address."}), 400

    try:
        with get_connection() as conn:
            cur = conn.execute(
                "INSERT INTO recruiters(name,email,company,notes) VALUES(?,?,?,?)",
                (name, email, company, notes)
            )
            recruiter_id = cur.lastrowid
    except Exception:
        return jsonify({"error": "That email may already exist."}), 409

    return jsonify({"success": True, "id": recruiter_id}), 201

@app.delete("/api/recruiters/<int:recruiter_id>")
def delete_recruiter(recruiter_id):
    with get_connection() as conn:
        cur = conn.execute("DELETE FROM recruiters WHERE id=?", (recruiter_id,))
        if cur.rowcount == 0:
            return jsonify({"error": "Recruiter not found."}), 404
    return jsonify({"success": True})

@app.get("/api/drafts")
def list_drafts():
    with get_connection() as conn:
        rows = conn.execute("SELECT * FROM email_drafts ORDER BY id DESC").fetchall()
    return jsonify([dict(row) for row in rows])

@app.post("/api/drafts")
def create_draft():
    data = request.get_json(silent=True) or {}
    email = clean_text(data.get("recruiter_email"), 254).lower()
    subject = clean_text(data.get("subject"), 200)
    body = clean_text(data.get("body"), 5000)

    if not email or "@" not in email or not subject or not body:
        return jsonify({"error": "Email, subject and message are required."}), 400

    with get_connection() as conn:
        cur = conn.execute(
            "INSERT INTO email_drafts(recruiter_email,subject,body) VALUES(?,?,?)",
            (email, subject, body)
        )
        draft_id = cur.lastrowid
    return jsonify({"success": True, "id": draft_id}), 201

@app.get("/api/export.csv")
def export_csv():
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT id,post_text,country,posted_at,post_url,matched_keywords,emails FROM posts ORDER BY id DESC"
        ).fetchall()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["ID", "Post", "Country", "Posted At", "Post URL", "Keywords", "Emails"])
    for row in rows:
        writer.writerow([
            row["id"], row["post_text"], row["country"], row["posted_at"],
            row["post_url"], row["matched_keywords"], row["emails"]
        ])
    return Response(
        output.getvalue(),
        mimetype="text/csv",
        headers={"Content-Disposition": "attachment; filename=recruiterconnect_posts.csv"}
    )

@app.get("/api/health")
def health():
    return jsonify({"status": "ok", "application": "RecruiterConnect"})

if __name__ == "__main__":
    # Local development only. Do not expose Flask's debug server publicly.
    app.run(host="127.0.0.1", port=5000, debug=True)
