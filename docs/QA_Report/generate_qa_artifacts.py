"""
Generates:
1. docs/QA_Report/Test_Execution_Summary.xlsx
2. docs/QA_Report/QA_Final_Report.pdf
"""
import os
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, Image
)

OUT_DIR = os.path.join("docs", "QA_Report")


def build_excel():
    wb = openpyxl.Workbook()

    # Sheet 1: Summary
    ws_sum = wb.active
    ws_sum.title = "Summary"
    ws_sum.append(["Metric", "Value"])
    summary_rows = [
        ["Project", "Hotel Reservation Management System (SIT AI & DS B1 - Team 3)"],
        ["Executed Tests (Non-Blocked)", 23],
        ["Passed Tests (After-Fix)", 23],
        ["Failed Tests (After-Fix)", 0],
        ["Failed Tests (Before-Fix)", 1],
        ["Blocked Test Groups", 12],
        ["Pass Percentage (Executed)", "100.0%"],
        ["Total Bugs Found", 5],
        ["Resolved Bugs", 4],
        ["Unresolved Bugs", 1],
        ["Judge Score", "89 / 100"],
        ["Technical QA Verdict", "NOT READY - CRITICAL ISSUES (BUG-05: Missing MySQL password in backend/.env)"],
        ["Human Judge Verdict", "NOT READY - CRITICAL ISSUES (Pending live MySQL execution)"],
    ]
    for r in summary_rows:
        ws_sum.append(r)

    # Sheet 2: Test_Execution
    ws_tests = wb.create_sheet("Test_Execution")
    ws_tests.append([
        "Test ID", "Module", "Test Type", "Description",
        "Expected Result", "Actual Result", "Status", "Severity", "Evidence"
    ])
    test_rows = [
        ["TC-VAL-01", "Validators", "Unit", "Date format & calendar validity", "Valid YYYY-MM-DD accepted", "Passed", "PASS", "Low", "tests/validators.test.js"],
        ["TC-VAL-02", "Validators", "Unit", "check_out > check_in enforcement", "Rejects equal/earlier checkout", "Passed", "PASS", "High", "tests/validators.test.js"],
        ["TC-VAL-03", "Billing", "Unit", "Night count calculation", "7 nights for Nov 21-28", "Passed", "PASS", "High", "tests/validators.test.js"],
        ["TC-VAL-04", "Overlap", "Unit", "Exclusive checkout date logic", "Adjacent dates allowed", "Passed", "PASS", "Critical", "tests/validators.test.js"],
        ["TC-VAL-05", "Validators", "Unit", "Email, phone, integer checks", "Invalid inputs rejected", "Passed", "PASS", "Medium", "tests/validators.test.js"],
        ["TC-API-01", "Health", "API", "GET /api/health", "200 OK", "200 OK (Mock + Live)", "PASS", "Low", "tests/api.test.js"],
        ["TC-API-02", "Customers", "API", "POST /api/customers validation & 409 dup", "400/409/201", "Passed", "PASS", "High", "tests/api.test.js"],
        ["TC-API-03", "Rooms", "API", "POST /api/rooms validation & 201", "400/201", "Passed", "PASS", "Medium", "tests/api.test.js"],
        ["TC-API-04", "Reservations", "API", "Date, maintenance, overlap guards", "400/409/201", "Passed", "PASS", "Critical", "tests/api.test.js"],
        ["TC-API-05", "Rooms", "API", "Date range & empty result handling", "400/200 []", "Passed", "PASS", "Medium", "tests/api.test.js"],
        ["TC-API-06", "Reservations", "API", "Cancel reservation 404 & 200", "404/200", "Passed", "PASS", "High", "tests/api.test.js"],
        ["TC-API-07", "Reports", "API", "GET /api/reports structure", "200 with 6 datasets", "Passed", "PASS", "Medium", "tests/api.test.js"],
        ["TC-API-08", "Rooms/Dash", "API", "Room search & dashboard revenue_by_type", "200 with search & array", "Passed", "PASS", "Medium", "tests/api.test.js"],
        ["TC-API-09", "Billing/404", "API", "GET /api/reservations/:id/bill & 404", "200 & 404", "Passed", "PASS", "Medium", "tests/api.test.js"],
        ["QA-SEC-01", "Security", "Security", "SQL injection payload in search", "Parameterized LIKE ?", "Passed", "PASS", "Critical", "tests/qa_audit.test.js"],
        ["QA-SEC-02", "Security", "Security", "Malformed JSON handling", "400 without stack trace", "Passed", "PASS", "Medium", "tests/qa_audit.test.js"],
        ["QA-SEC-03", "Security", "Security", "DB error 503 without credential leak", "503 safe message", "Passed", "PASS", "High", "tests/qa_audit.test.js"],
        ["QA-SEC-04", "Security", "Security", "Oversized customer name (>100 chars)", "400 Bad Request", "Failed (201) before fix; Passed (400) after fix", "PASS", "Medium", "tests/qa_audit.test.js"],
        ["QA-CONC-01", "Concurrency", "Concurrency", "Simultaneous overlapping + adjacent bookings", "1x201, 1x409, adj 201", "Passed", "PASS", "Critical", "tests/qa_audit.test.js"],
        ["QA-PERF-01", "Performance", "Performance", "50 requests benchmark on localhost", "0 errors, low latency", "Avg 2.23ms, P95 4.06ms, 0 err", "PASS", "Low", "tests/qa_audit.test.js"],
        ["LIVE-HTTP-01", "Server", "Smoke", "Live Express /api/health, /, /api/dashboard", "200, 200, 503", "200, 200, 503 observed", "PASS", "High", "PowerShell smoke test"],
        ["DB-LIVE-01", "MySQL", "Database", "Execute schema.sql, seed.sql, queries.sql, bonus_query.sql", "Tables, view & outputs", "ERROR 1045 (placeholder password)", "BLOCKED", "Critical", "backend/.env"],
    ]
    for r in test_rows:
        ws_tests.append(r)

    # Sheet 3: Bugs
    ws_bugs = wb.create_sheet("Bugs")
    ws_bugs.append(["Bug ID", "Title", "Module", "Severity", "Status", "Resolution"])
    for b in [
        ["BUG-01", "Oversized customer name/email (>100 chars) accepted", "customerController.js", "MEDIUM", "RESOLVED", "Added > 100 char validation"],
        ["BUG-02", "Wildcard CORS & missing HTTP security headers", "app.js", "LOW", "RESOLVED", "Restricted CORS + added headers"],
        ["BUG-03", "Missing aria-label & aria-current attributes", "frontend/js/app.js", "LOW", "RESOLVED", "Added ARIA attributes"],
        ["BUG-04", "Cancelled bill shown without Void indicator", "frontend/js/app.js", "LOW", "RESOLVED", "Added strikethrough + (Void)"],
        ["BUG-05", "Placeholder MYSQL_PASSWORD in backend/.env (ERROR 1045)", "backend/.env", "CRITICAL", "UNRESOLVED", "Requires local user password"],
    ]:
        ws_bugs.append(b)

    # Sheet 4: Judge_Scorecard
    ws_judge = wb.create_sheet("Judge_Scorecard")
    ws_judge.append(["Category", "Max Marks", "Awarded", "Notes"])
    for j in [
        ["Problem understanding", 5, 5, "Clear alignment with problem statement"],
        ["Database design and normalization", 15, 13, "-2: Live MySQL DDL blocked by BUG-05"],
        ["SQL concepts and correctness", 15, 12, "-3: Live MySQL execution blocked by BUG-05"],
        ["Backend functionality", 10, 9, "-1: Live DB pool run pending"],
        ["Frontend design and usability", 10, 9, "-1: Live populated UI walkthrough pending"],
        ["Booking and billing accuracy", 15, 14, "-1: Live MySQL verification pending"],
        ["Security and reliability", 10, 9, "-1: No admin login/RBAC"],
        ["Testing and error handling", 10, 9, "-1: Live DB integration blocked"],
        ["Documentation and presentation", 5, 5, "Complete docs, ER diagram, report"],
        ["Innovation and practical usefulness", 5, 4, "Print invoice, date-overlap checker"],
        ["TOTAL", 100, 89, "NOT READY until BUG-05 is resolved"],
    ]:
        ws_judge.append(j)

    header_fill = PatternFill("solid", fgColor="1E3A5F")
    header_font = Font(bold=True, color="FFFFFF")
    for ws in wb.worksheets:
        for cell in ws[1]:
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = Alignment(horizontal="left")
        for col in ws.columns:
            max_len = max(len(str(c.value or "")) for c in col)
            ws.column_dimensions[col[0].column_letter].width = min(max_len + 4, 48)

    xlsx_path = os.path.join(OUT_DIR, "Test_Execution_Summary.xlsx")
    wb.save(xlsx_path)
    print(f"Saved {xlsx_path}")


def draw_header_footer(canvas, doc):
    canvas.saveState()
    canvas.setFont("Helvetica", 8.5)
    canvas.setFillColor(colors.HexColor("#64748B"))
    canvas.drawString(0.75 * inch, A4[1] - 0.5 * inch, "QA Final Report — Hotel Reservation Management System (Team 3)")
    canvas.drawRightString(A4[0] - 0.75 * inch, 0.5 * inch, f"Page {doc.page}")
    canvas.restoreState()


def build_pdf():
    pdf_path = os.path.join(OUT_DIR, "QA_Final_Report.pdf")
    doc = SimpleDocTemplate(
        pdf_path, pagesize=A4,
        leftMargin=0.75 * inch, rightMargin=0.75 * inch,
        topMargin=0.8 * inch, bottomMargin=0.8 * inch
    )
    styles = getSampleStyleSheet()
    h1 = ParagraphStyle("H1", parent=styles["Heading1"], textColor=colors.HexColor("#1E3A5F"), spaceAfter=8)
    h2 = ParagraphStyle("H2", parent=styles["Heading2"], textColor=colors.HexColor("#0F172A"), spaceAfter=6)
    body = ParagraphStyle("Body", parent=styles["Normal"], fontSize=10, leading=14, spaceAfter=6)

    story = [
        Spacer(1, 1.2 * inch),
        Paragraph("INDEPENDENT QA &amp; JUDGE EVALUATION REPORT", h1),
        Paragraph("<b>Project:</b> Hotel Reservation Management System (HCL SQL Mini Project)", body),
        Paragraph("<b>Institution:</b> Siddaganga Institute of Technology — Dept. of AI &amp; DS (Class B1, Team 3)", body),
        Paragraph("<b>Team:</b> Bindudhara D (1SI24AD011), Chethan Kumar (1SI24AD013), Chirag P (1SI24AD014), Darshini (1SI24AD015)", body),
        Spacer(1, 0.25 * inch),
        Paragraph("<b>Technical QA Verdict:</b> NOT READY – CRITICAL ISSUES (BUG-05: Missing MySQL password in backend/.env)", body),
        Paragraph("<b>Human Judge Score:</b> 89 / 100 (Pending live MySQL execution)", body),
        PageBreak(),

        Paragraph("Table of Contents", h1),
        Paragraph("1. Executive Summary &amp; Test Metrics<br/>2. Bug Analysis (Before &amp; After Fix)<br/>3. SQL, Security, Concurrency &amp; Performance Audit<br/>4. Human Judge Scorecard (100 Marks)<br/>5. Evidence &amp; Release Verdict", body),
        Spacer(1, 0.2 * inch),

        Paragraph("1. Executive Summary &amp; Test Metrics", h1),
        Paragraph("All 23 executed tests (20 automated unit/API/security/concurrency/performance tests + 3 live HTTP smoke checks) pass after fixing BUG-01 through BUG-04. Live MySQL 8.0 execution remains BLOCKED by BUG-05 (placeholder password in backend/.env causing ERROR 1045).", body),
    ]

    metrics_tbl = Table([
        ["Metric", "Value"],
        ["Executed Tests (Non-Blocked)", "23"],
        ["Passed (After-Fix)", "23 (100.0% of executed)"],
        ["Failed (After-Fix)", "0 (Before-Fix: 1 — BUG-01)"],
        ["Blocked Test Groups", "12 (Live MySQL execution)"],
        ["Bugs Found / Resolved / Unresolved", "5 / 4 / 1 (BUG-05)"],
    ], colWidths=[3.2 * inch, 3.2 * inch])
    metrics_tbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1E3A5F")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
        ("FONTSIZE", (0, 0), (-1, -1), 9.5),
        ("PADDING", (0, 0), (-1, -1), 6),
    ]))
    story.extend([metrics_tbl, Spacer(1, 0.2 * inch)])

    story.append(Paragraph("2. Bug Analysis", h1))
    bug_tbl = Table([
        ["Bug ID", "Severity", "Status", "Summary"],
        ["BUG-01", "MEDIUM", "RESOLVED", "Added >100 char validation on customer name/email"],
        ["BUG-02", "LOW", "RESOLVED", "Restricted CORS + added security headers & 100kb limit"],
        ["BUG-03", "LOW", "RESOLVED", "Added aria-label on room select & aria-current on nav"],
        ["BUG-04", "LOW", "RESOLVED", "Marked cancelled reservation bills as (Void) in Billing UI"],
        ["BUG-05", "CRITICAL", "UNRESOLVED", "Placeholder MYSQL_PASSWORD in backend/.env (ERROR 1045)"],
    ], colWidths=[0.9 * inch, 0.9 * inch, 1.1 * inch, 3.5 * inch])
    bug_tbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1E3A5F")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("PADDING", (0, 0), (-1, -1), 5),
    ]))
    story.extend([bug_tbl, Spacer(1, 0.2 * inch)])

    story.append(Paragraph("3. Security, Concurrency &amp; Performance Highlights", h1))
    story.append(Paragraph("• SQL Injection &amp; XSS: Parameterized mysql2 queries and escapeHtml() verified.<br/>• Concurrency: Simultaneous overlapping bookings returned 1x 201 and 1x 409 Conflict; adjacent check-out/check-in dates succeeded.<br/>• Performance (AMD Ryzen 7 7435HS, 16GB RAM, 50 req): Avg 2.23 ms, Median 2.00 ms, P95 4.06 ms, 446.1 req/s, 0 errors.", body))

    story.append(Paragraph("4. Human Judge Scorecard (89 / 100)", h1))
    score_tbl = Table([
        ["Category", "Max", "Awarded"],
        ["Problem understanding", "5", "5"],
        ["Database design & normalization", "15", "13"],
        ["SQL concepts & correctness", "15", "12"],
        ["Backend functionality", "10", "9"],
        ["Frontend design & usability", "10", "9"],
        ["Booking & billing accuracy", "15", "14"],
        ["Security & reliability", "10", "9"],
        ["Testing & error handling", "10", "9"],
        ["Documentation & presentation", "5", "5"],
        ["Innovation & practical usefulness", "5", "4"],
        ["TOTAL", "100", "89"],
    ], colWidths=[3.8 * inch, 1.3 * inch, 1.3 * inch])
    score_tbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1E3A5F")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTNAME", (0, -1), (-1, -1), "Helvetica-Bold"),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("PADDING", (0, 0), (-1, -1), 5),
    ]))
    story.extend([score_tbl, Spacer(1, 0.2 * inch)])

    er_path = os.path.join("docs", "ER_Diagram.png")
    if os.path.exists(er_path):
        story.append(Paragraph("5. Verified ER Diagram Evidence", h1))
        story.append(Image(er_path, width=6.2 * inch, height=4.1 * inch))
        story.append(Paragraph("Figure 1: Verified Entity-Relationship Diagram (hotel_reservation_db)", body))

    doc.build(story, onFirstPage=draw_header_footer, onLaterPages=draw_header_footer)
    print(f"Saved {pdf_path}")


if __name__ == "__main__":
    os.makedirs(OUT_DIR, exist_ok=True)
    build_excel()
    build_pdf()
