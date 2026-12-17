"""
Generates docs/Hotel_Reservation_Management_Project_Report.docx
following the 8-chapter academic structure for HCL SQL Training at
Siddaganga Institute of Technology (AI & DS - B1, Team 3).
"""
import os
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn


def add_page_number(run):
    fldChar1 = OxmlElement('w:fldChar')
    fldChar1.set(qn('w:fldCharType'), 'begin')
    instrText = OxmlElement('w:instrText')
    instrText.set(qn('xml:space'), 'preserve')
    instrText.text = "PAGE"
    fldChar2 = OxmlElement('w:fldChar')
    fldChar2.set(qn('w:fldCharType'), 'end')
    run._r.append(fldChar1)
    run._r.append(instrText)
    run._r.append(fldChar2)


def add_heading(doc, text, level=1):
    h = doc.add_heading(text, level=level)
    for run in h.runs:
        run.font.name = "Calibri"
        run.font.color.rgb = RGBColor(0x1E, 0x3A, 0x5F)
    return h


def add_para(doc, text, bold_prefix=None, space_after=6):
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.line_spacing = 1.15
    if bold_prefix:
        r_pre = p.add_run(bold_prefix)
        r_pre.bold = True
        r_pre.font.name = "Calibri"
        r_pre.font.size = Pt(11)
    r = p.add_run(text)
    r.font.name = "Calibri"
    r.font.size = Pt(11)
    return p


def add_code_block(doc, code_text):
    p = doc.add_paragraph()
    p.paragraph_format.left_indent = Inches(0.25)
    p.paragraph_format.space_before = Pt(4)
    p.paragraph_format.space_after = Pt(6)
    r = p.add_run(code_text.strip())
    r.font.name = "Consolas"
    r.font.size = Pt(9.5)
    r.font.color.rgb = RGBColor(0x0F, 0x17, 0x2A)


def add_table(doc, headers, rows):
    table = doc.add_table(rows=1 + len(rows), cols=len(headers))
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    for i, h in enumerate(headers):
        cell = table.rows[0].cells[i]
        cell.text = h
        for run in cell.paragraphs[0].runs:
            run.bold = True
            run.font.name = "Calibri"
            run.font.size = Pt(10)
    for r_idx, row in enumerate(rows, start=1):
        for c_idx, val in enumerate(row):
            cell = table.rows[r_idx].cells[c_idx]
            cell.text = str(val)
            for run in cell.paragraphs[0].runs:
                run.font.name = "Calibri"
                run.font.size = Pt(10)
    doc.add_paragraph()


def main():
    doc = Document()

    # Page margins, header & footer with page numbers
    for sec in doc.sections:
        sec.top_margin = Inches(1.0)
        sec.bottom_margin = Inches(1.0)
        sec.left_margin = Inches(1.0)
        sec.right_margin = Inches(1.0)
        sec.different_first_page_header_footer = True

        hdr = sec.header.paragraphs[0]
        hdr.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        hr = hdr.add_run("Hotel Reservation Management System — SIT AI & DS (Team 3)")
        hr.font.name = "Calibri"
        hr.font.size = Pt(9)
        hr.font.color.rgb = RGBColor(0x64, 0x74, 0x8B)

        ftr = sec.footer.paragraphs[0]
        ftr.alignment = WD_ALIGN_PARAGRAPH.CENTER
        fr1 = ftr.add_run("Page ")
        fr1.font.name = "Calibri"
        fr1.font.size = Pt(9)
        fr_pg = ftr.add_run()
        fr_pg.font.name = "Calibri"
        fr_pg.font.size = Pt(9)
        add_page_number(fr_pg)

    # ---------------- TITLE PAGE ----------------
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(24)
    r = p.add_run("SIDDAGANGA INSTITUTE OF TECHNOLOGY, TUMAKURU\n")
    r.bold = True
    r.font.size = Pt(14)
    r.font.color.rgb = RGBColor(0x1E, 0x3A, 0x5F)

    p2 = doc.add_paragraph()
    p2.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r2 = p2.add_run("Department of Artificial Intelligence & Data Science\nHCL SQL Training Mini Project")
    r2.font.size = Pt(12)

    p_title = doc.add_paragraph()
    p_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_title.paragraph_format.space_before = Pt(36)
    p_title.paragraph_format.space_after = Pt(24)
    rt = p_title.add_run("HOTEL RESERVATION MANAGEMENT SYSTEM")
    rt.bold = True
    rt.font.size = Pt(22)
    rt.font.color.rgb = RGBColor(0x0F, 0x17, 0x2A)

    add_para(doc, "Class: AI & DS – B1    |    Team Number: 3", space_after=12).alignment = WD_ALIGN_PARAGRAPH.CENTER

    add_table(
        doc,
        ["Sl. No.", "Student Name", "USN"],
        [
            ["1", "Bindudhara D", "1SI24AD011"],
            ["2", "Chethan Kumar", "1SI24AD013"],
            ["3", "Chirag P", "1SI24AD014"],
            ["4", "Darshini", "1SI24AD015"],
        ],
    )

    add_para(doc, "Project Guide: [Guide Name — To Be Filled]", space_after=4).alignment = WD_ALIGN_PARAGRAPH.CENTER
    add_para(doc, "Head of Department: [HOD Name — To Be Filled]", space_after=4).alignment = WD_ALIGN_PARAGRAPH.CENTER
    add_para(doc, "Submission Date: [Submission Date — To Be Filled]", space_after=12).alignment = WD_ALIGN_PARAGRAPH.CENTER

    doc.add_page_break()

    # ---------------- ABSTRACT ----------------
    add_heading(doc, "Abstract", level=1)
    add_para(
        doc,
        "Paper-based hotel booking registers are prone to double bookings, inconsistent room availability tracking, "
        "and manual billing calculation errors. GrandStay — Hotel Reservation Management System addresses these operational "
        "challenges through a hybrid database architecture centered on MySQL 8.4.13 (hotel_reservation_db on port 3307) "
        "integrated with MongoDB (hotel_nosql_db), a Node.js/Express.js REST API, and role-separated HTML5/CSS3/JavaScript "
        "web portals (Public Homepage, Unified Login Portal, Customer Self-Service Portal, and Owner Operations Portal). "
        "The core relational schema models four hotel entities—RoomType, Room, Customer, and Reservation—in Third Normal Form (3NF) "
        "alongside an additive app_users table supporting persistent bcryptjs authentication, HTTP-only session cookies, CSRF "
        "protection, and login rate limiting. Double bookings are prevented using MySQL transactions with row-level locking "
        "(FOR UPDATE) and date-overlap logic (existing_check_in < requested_check_out AND existing_check_out > requested_check_in), "
        "treating check-out dates as exclusive and ignoring cancelled bookings. Stay billing is standardized via vw_customer_bill, "
        "all 10 compulsory SQL queries plus the bonus availability query and 14 MongoDB operations are verified live, and all "
        "41 automated tests pass with 0 failures.",
    )

    # ---------------- CHAPTER 1 ----------------
    add_heading(doc, "Chapter 1: Introduction", level=1)
    add_para(
        doc,
        "Hospitality operations rely on accurate coordination between room inventory, guest records, booking schedules, "
        "and billing. In small and mid-sized hotels still using paper registers or disconnected spreadsheets, reception "
        "staff frequently encounter conflicting room assignments, difficulty checking free rooms for a future date range, "
        "and arithmetic errors when computing multi-night bills. Relational Database Management Systems (RDBMS) solve "
        "these problems by enforcing entity integrity, referential integrity, and ACID-compliant transactions.",
    )
    add_para(
        doc,
        "This mini project implements the GrandStay Hotel Reservation Management System using MySQL 8.4.13 (port 3307) "
        "as the primary relational database, MongoDB (hotel_nosql_db) for semi-structured guest service requests, Express.js "
        "(with mysql2, mongodb, and bcryptjs) for transactional business logic and security, and vanilla HTML5/CSS3/JavaScript "
        "portals tailored for guests, hotel owners, and live DBMS demonstrations.",
    )

    # ---------------- CHAPTER 2 ----------------
    add_heading(doc, "Chapter 2: Problem Statement, Objectives and Scope", level=1)
    add_para(
        doc,
        "Paper-based booking leads to double bookings and billing errors. Build a SQL database to manage rooms, "
        "customers, and reservations and generate bills.",
        bold_prefix="Problem Statement: ",
    )
    add_heading(doc, "2.1 Objectives", level=2)
    for obj in [
        "Preserve a normalized 4-table MySQL relational core (RoomType, Room, Customer, Reservation) plus persistent RBAC accounts (app_users).",
        "Enforce data integrity using PKs, FKs, UNIQUE, NOT NULL, and CHECK constraints.",
        "Prevent double bookings via transactional date-overlap validation and row-level locks.",
        "Automate stay billing using DATEDIFF(check_out, check_in) * price_per_night and vw_customer_bill.",
        "Demonstrate MySQL DDL/DML/DQL/Transactions and 14 MongoDB CRUD/Aggregation/Indexing operations on service_requests.",
        "Deliver role-isolated Customer and Owner web portals secured with bcryptjs, HTTP-only cookies, CSRF tokens, and rate limiting.",
    ]:
        doc.add_paragraph(obj, style="List Bullet")

    add_heading(doc, "2.2 Scope", level=2)
    add_para(
        doc,
        "The system covers public live room discovery (/api/public/overview), customer registration and login, customer "
        "self-service booking and request submission, owner room/customer/reservation lifecycle management (Confirmed -> "
        "CheckedIn -> CheckedOut or Cancelled), automated bill generation, SQL analytics, and live MySQL/MongoDB DBMS "
        "operation demonstrations. External payment gateways remain excluded to keep focus on database engineering.",
    )

    # ---------------- CHAPTER 3 ----------------
    add_heading(doc, "Chapter 3: Literature Review / Existing System", level=1)
    add_para(
        doc,
        "Traditional manual logbooks require linear scanning of pages to check whether a room is free between two "
        "dates. They provide no automated enforcement against duplicate customer emails/phones, invalid date ranges "
        "(check-out before check-in), or booking rooms undergoing maintenance. Furthermore, rate changes in manual "
        "ledgers often cause inconsistent bill totals. By contrast, a normalized RDBMS centralizes room rates in "
        "RoomType, isolates booking transactions, and computes bills deterministically from stored dates and rates.",
    )

    # ---------------- CHAPTER 4 ----------------
    add_heading(doc, "Chapter 4: Methodology and System Design", level=1)
    add_heading(doc, "4.1 System Architecture", level=2)
    add_para(
        doc,
        "The application follows a hybrid three-tier architecture: (1) Presentation Layer built with HTML5, CSS3, and "
        "vanilla JavaScript providing the Public Homepage (index.html), Login/Registration Portal (login.html), Customer "
        "Portal (customer.html), and Owner Operations Portal (owner.html, including Dashboard, Rooms, Customers, "
        "Reservations, Billing, Service Requests, SQL Reports, and Database Operations); (2) Application Layer built with "
        "Node.js and Express.js maintaining independent connection lifecycles for MySQL (mysql2 on port 3307) and MongoDB "
        "(official mongodb driver on port 27017), enforced with HTTP-only cookies, CSRF double-submit tokens, and login rate "
        "limiting; and (3) Hybrid Data Layer combining MySQL 8.4.13 (hotel_reservation_db) with MongoDB (hotel_nosql_db.service_requests).",
    )
    add_heading(doc, "4.2 Entity-Relationship (ER) Diagram", level=2)
    er_candidates = [os.path.join("docs", "ER_Diagram.png"), os.path.join("docs", "screenshots", "01_ER_Diagram.png")]
    er_path = next((p for p in er_candidates if os.path.exists(p)), None)
    if er_path:
        doc.add_picture(er_path, width=Inches(6.2))
        cap = doc.add_paragraph("Figure 4.1: Entity-Relationship Diagram for hotel_reservation_db")
        cap.alignment = WD_ALIGN_PARAGRAPH.CENTER

    add_heading(doc, "4.3 Database Schema Summary (3NF & RBAC Extension)", level=2)
    add_table(
        doc,
        ["Table", "Primary Key", "Foreign Keys", "Key Constraints"],
        [
            ["RoomType", "type_id", "—", "UNIQUE(type_name), CHECK(price_per_night > 0)"],
            ["Room", "room_no", "type_id -> RoomType", "ENUM('Available','Occupied','Maintenance'), CHECK(floor >= 0)"],
            ["Customer", "customer_id", "—", "UNIQUE(phone), UNIQUE(email)"],
            ["Reservation", "res_id", "customer_id, room_no", "CHECK(check_out > check_in), ENUM status"],
            ["app_users", "user_id", "customer_id -> Customer (NULL)", "UNIQUE(email), UNIQUE(customer_id), ENUM('OWNER','CUSTOMER')"],
        ],
    )

    # ---------------- CHAPTER 5 ----------------
    add_heading(doc, "Chapter 5: Implementation", level=1)
    add_heading(doc, "5.1 Software Tools", level=2)
    add_para(
        doc,
        "MySQL Server 8.4.13 (localhost:3307), MongoDB Server (localhost:27017), Node.js v24.22.3, Express.js, "
        "mysql2, mongodb, bcryptjs, HTML5, CSS3, Vanilla JavaScript, and VS Code.",
    )

    add_heading(doc, "5.2 Compulsory SQL Queries (1–10) & Bonus Query", level=2)
    queries_summary = [
        ("Query 1 (Available Deluxe Rooms)", "SELECT rm.room_no, rt.type_name, rm.floor, rt.price_per_night, rm.status FROM Room rm INNER JOIN RoomType rt ON rm.type_id = rt.type_id WHERE rt.type_name = 'Deluxe' AND rm.status = 'Available' ORDER BY rm.room_no ASC;"),
        ("Query 2 (Reservation Billing)", "SELECT r.res_id, c.name, r.room_no, DATEDIFF(r.check_out, r.check_in) AS nights, (DATEDIFF(r.check_out, r.check_in) * rt.price_per_night) AS bill_amount FROM Reservation r JOIN Customer c ON r.customer_id=c.customer_id JOIN Room rm ON r.room_no=rm.room_no JOIN RoomType rt ON rm.type_id=rt.type_id;"),
        ("Query 3 (Reservations per Room Type)", "SELECT rt.type_name, COUNT(r.res_id) AS total_reservations FROM RoomType rt LEFT JOIN Room rm ON rt.type_id=rm.type_id LEFT JOIN Reservation r ON rm.room_no=r.room_no GROUP BY rt.type_id, rt.type_name;"),
        ("Query 4 (Customers > 1 Reservation)", "SELECT c.customer_id, c.name, COUNT(r.res_id) AS reservation_count FROM Customer c JOIN Reservation r ON c.customer_id=r.customer_id GROUP BY c.customer_id, c.name HAVING COUNT(r.res_id) > 1;"),
        ("Query 6 (Never Booked Rooms)", "SELECT rm.room_no, rt.type_name FROM Room rm JOIN RoomType rt ON rm.type_id=rt.type_id LEFT JOIN Reservation r ON rm.room_no=r.room_no WHERE r.res_id IS NULL;"),
        ("Query 10 (Billing View)", "CREATE OR REPLACE VIEW vw_customer_bill AS ... (joins all 4 tables with DATEDIFF billing calculation)."),
        ("Bonus Query (Date-Overlap Free Rooms)", "WHERE rm.status <> 'Maintenance' AND rm.room_no NOT IN (SELECT r.room_no FROM Reservation r WHERE r.status <> 'Cancelled' AND r.check_in < @req_check_out AND r.check_out > @req_check_in);"),
    ]
    for title, sql_snip in queries_summary:
        add_para(doc, "", bold_prefix=title + ":")
        add_code_block(doc, sql_snip)

    add_heading(doc, "5.3 MongoDB Integration (hotel_nosql_db.service_requests)", level=2)
    add_para(
        doc,
        "MongoDB is integrated as a secondary NoSQL database without duplicating relational hotel tables. The "
        "service_requests collection stores guest service tickets (Housekeeping, Room Service, Maintenance, "
        "Concierge, Laundry, IT Support) with $jsonSchema validation, a unique index on request_id "
        "(uq_service_request_id), and compound filtering indexes (idx_sr_status_priority_created, idx_sr_room_reservation). "
        "All 14 MongoDB operations (insertOne, insertMany, find, findOne, projection, filtering, sort, limit, updateOne, "
        "updateMany, deleteOne, countDocuments, aggregate, createIndex) are implemented in mongodb/operations_demo.js and "
        "isolated per customer/reservation ownership on the REST API.",
    )

    add_heading(doc, "5.4 Authentication, Backend API & Portals", level=2)
    add_para(
        doc,
        "Persistent MySQL authentication stores bcryptjs password hashes in app_users (created safely via "
        "database/auth_migration.sql and seeded idempotently via database/seed_auth.js). Sessions use HTTP-only "
        "Signed Cookies (gs_token), double-submit X-CSRF-Token checks against gs_csrf on state-changing routes, "
        "strict role guards (OWNER vs. CUSTOMER), customer ownership scoping, and sliding-window login rate limiting. "
        "Public homepage discovery reads live MySQL rates via GET /api/public/overview without exposing owner KPIs.",
    )

    # ---------------- CHAPTER 6 ----------------
    add_heading(doc, "Chapter 6: Testing and Results", level=1)
    add_para(
        doc,
        "Automated unit tests, mocked API & RBAC tests, reservation lifecycle tests, security/concurrency/performance "
        "audits, and live MySQL 8.4.13 (port 3307) and MongoDB (port 27017) integration suites ran using Node.js test "
        "runner (node --test). Both the root fast suite (23/23 passed, 0 failures, 0 skipped) and the complete backend "
        "suite (41/41 passed, 0 failures, 0 skipped) passed alongside live browser QA across desktop, tablet, and mobile viewports.",
    )
    add_table(
        doc,
        ["Test Suite", "Executed", "Passed", "Failed", "Skipped"],
        [
            ["validators.test.js (Dates, Overlap, Billing Math, Input)", "5", "5", "0", "0"],
            ["api.test.js (Core Endpoints, 409/400/201/404 Guards)", "9", "9", "0", "0"],
            ["rbac_auth.test.js (Persistent Auth, Cookies, CSRF, Rate Limit)", "9", "9", "0", "0"],
            ["lifecycle_and_dbops.test.js (Check-In/Out, Occupied Guard, Public API)", "8", "8", "0", "0"],
            ["mongodb_integration.test.js (Live MongoDB CRUD + 8 Ops)", "2", "2", "0", "0"],
            ["mysql_integration.test.js (Live MySQL 3307, Auth Migration, Lifecycle)", "2", "2", "0", "0"],
            ["qa_audit.test.js (SQLi, Concurrency, 50-Req Perf @ 366+ req/s)", "6", "6", "0", "0"],
            ["TOTAL (cd backend && npm test)", "41", "41", "0", "0"],
        ],
    )
    for idx, (shot_rel, caption_text) in enumerate(
        [
            ("04_GrandStay_Homepage_Live.png", "Figure 6.1: Live GrandStay Homepage Hydrated from MySQL (/api/public/overview)"),
            ("03_GrandStay_Login_Portal.png", "Figure 6.2: GrandStay Unified Customer & Owner Login Portal"),
            ("02_Database_Operations_MongoDB.png", "Figure 6.3: Live Database Operations UI — Verified MongoDB Execution Output"),
        ],
        start=1,
    ):
        shot_path = os.path.join("docs", "screenshots", shot_rel)
        if os.path.exists(shot_path):
            doc.add_picture(shot_path, width=Inches(6.2))
            cap_p = doc.add_paragraph(caption_text)
            cap_p.alignment = WD_ALIGN_PARAGRAPH.CENTER

    # ---------------- CHAPTER 7 ----------------
    add_heading(doc, "Chapter 7: Conclusion and Future Scope", level=1)
    add_para(
        doc,
        "The GrandStay Hotel Reservation Management System successfully eliminates manual double-booking risks, manual "
        "room-status inconsistencies, and billing errors through a 3NF MySQL 8.4.13 schema, persistent bcryptjs + HTTP-only "
        "cookie RBAC, MongoDB service request integration, transactional Express.js APIs, and responsive Guest and Owner "
        "portals. Future enhancements include PDF invoice downloads, dynamic seasonal pricing, and automated email confirmations.",
    )

    # ---------------- CHAPTER 8 ----------------
    add_heading(doc, "Chapter 8: References", level=1)
    for ref in [
        "1. MySQL 8.4 Reference Manual — https://dev.mysql.com/doc/refman/8.4/en/",
        "2. MongoDB Node.js Driver Documentation — https://www.mongodb.com/docs/drivers/node/current/",
        "3. Express.js Documentation — https://expressjs.com/",
        "4. mysql2 Node.js Driver — https://sidorares.github.io/node-mysql2/docs",
        "5. Silberschatz, Korth, Sudarshan — Database System Concepts, McGraw-Hill.",
    ]:
        add_para(doc, ref, space_after=4)

    os.makedirs("docs", exist_ok=True)
    out_path = os.path.join("docs", "Hotel_Reservation_Management_Project_Report.docx")
    doc.save(out_path)
    print(f"Saved {out_path}")


if __name__ == "__main__":
    main()
