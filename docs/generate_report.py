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
        "and manual billing calculation errors. The Hotel Reservation Management System addresses these operational "
        "challenges through a normalized MySQL 8.x relational database (hotel_reservation_db) integrated with a "
        "Node.js/Express.js REST API and a responsive HTML5/CSS3/JavaScript administrative dashboard. The database "
        "schema models four core entities—RoomType, Room, Customer, and Reservation—in Third Normal Form (3NF) with "
        "strict primary keys, foreign keys, unique constraints, and CHECK constraints such as check_out > check_in. "
        "Double bookings are prevented at the application layer using MySQL transactions with row-level locking and "
        "date-overlap logic (existing_check_in < requested_check_out AND existing_check_out > requested_check_in), "
        "treating check-out dates as exclusive and ignoring cancelled reservations. Automated billing is standardized "
        "via the SQL view vw_customer_bill. All ten compulsory SQL queries and the bonus availability query are "
        "implemented and documented, alongside automated unit and API tests.",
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
        "This mini project implements a complete Hotel Reservation Management System using MySQL 8.x as the relational "
        "backend, Express.js (with mysql2) for server-side business logic and transaction management, and a clean "
        "vanilla HTML5/CSS3/JavaScript web interface for daily hotel administration.",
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
        "Design a normalized 4-table MySQL 8.x database (RoomType, Room, Customer, Reservation).",
        "Enforce data integrity using PKs, FKs, UNIQUE, NOT NULL, and CHECK constraints.",
        "Prevent double bookings via transactional date-overlap validation.",
        "Automate stay billing using DATEDIFF(check_out, check_in) * price_per_night and vw_customer_bill.",
        "Implement and verify all 10 required SQL queries and the bonus date-overlap availability query.",
        "Provide a full-stack web dashboard connected to the live MySQL database.",
    ]:
        doc.add_paragraph(obj, style="List Bullet")

    add_heading(doc, "2.2 Scope", level=2)
    add_para(
        doc,
        "The system covers room type catalog viewing, room creation and status management (Available, Occupied, "
        "Maintenance), customer registration/editing/history lookup, conflict-free reservation creation and "
        "cancellation, automated bill generation, and analytical SQL reporting. External payment gateway "
        "integration is intentionally excluded to keep the focus on relational database engineering.",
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
        "The application follows a three-tier architecture: (1) Presentation Layer built with HTML5, CSS3, and "
        "vanilla JavaScript; (2) Application Layer built with Node.js and Express.js using parameterized mysql2 "
        "queries and transaction control; and (3) Data Layer running MySQL 8.x (hotel_reservation_db).",
    )
    add_heading(doc, "4.2 Entity-Relationship (ER) Diagram", level=2)
    er_path = os.path.join("docs", "ER_Diagram.png")
    if os.path.exists(er_path):
        doc.add_picture(er_path, width=Inches(6.2))
        cap = doc.add_paragraph("Figure 4.1: Entity-Relationship Diagram for hotel_reservation_db")
        cap.alignment = WD_ALIGN_PARAGRAPH.CENTER

    add_heading(doc, "4.3 Database Schema Summary (3NF)", level=2)
    add_table(
        doc,
        ["Table", "Primary Key", "Foreign Keys", "Key Constraints"],
        [
            ["RoomType", "type_id", "—", "UNIQUE(type_name), CHECK(price_per_night > 0)"],
            ["Room", "room_no", "type_id -> RoomType", "ENUM status, CHECK(floor >= 0)"],
            ["Customer", "customer_id", "—", "UNIQUE(phone), UNIQUE(email)"],
            ["Reservation", "res_id", "customer_id, room_no", "CHECK(check_out > check_in), ENUM status"],
        ],
    )

    # ---------------- CHAPTER 5 ----------------
    add_heading(doc, "Chapter 5: Implementation", level=1)
    add_heading(doc, "5.1 Software Tools", level=2)
    add_para(doc, "MySQL Server 8.0, Node.js v24.22.3, Express.js, mysql2, HTML5, CSS3, JavaScript, and VS Code.")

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

    add_heading(doc, "5.3 Backend & Frontend Implementation", level=2)
    add_para(
        doc,
        "The Express.js backend exposes REST endpoints under /api for rooms, customers, reservations, billing, and "
        "reports. Reservation creation wraps customer validation, room row locking (FOR UPDATE), maintenance check, "
        "and date-overlap verification inside a MySQL transaction. The frontend provides six interactive views: "
        "Dashboard, Room Management, Customer Management, Reservations, Billing, and SQL Reports.",
    )

    # ---------------- CHAPTER 6 ----------------
    add_heading(doc, "Chapter 6: Testing and Results", level=1)
    add_para(
        doc,
        "Automated unit tests (tests/validators.test.js) and HTTP API integration tests with mocked MySQL pool "
        "(tests/api.test.js) were executed using Node.js test runner. All 14 automated test cases passed (0 failures). "
        "Live MySQL 8.0 query execution is configured via database/run_all_queries.js once local MySQL credentials "
        "are entered in backend/.env.",
    )
    add_table(
        doc,
        ["Test Suite", "Tests Executed", "Passed", "Failed"],
        [
            ["validators.test.js (Dates, Overlap, Billing Math, Input)", "5", "5", "0"],
            ["api.test.js (Endpoints, Transactions, 409/400/201/404 Guards)", "9", "9", "0"],
        ],
    )

    # ---------------- CHAPTER 7 ----------------
    add_heading(doc, "Chapter 7: Conclusion and Future Scope", level=1)
    add_para(
        doc,
        "The Hotel Reservation Management System successfully eliminates manual double-booking risks and billing "
        "inconsistencies through a 3NF MySQL 8.x schema, transactional Express.js API, and responsive web dashboard. "
        "Future enhancements include role-based staff authentication, PDF invoice downloads, dynamic seasonal pricing, "
        "and automated email confirmations.",
    )

    # ---------------- CHAPTER 8 ----------------
    add_heading(doc, "Chapter 8: References", level=1)
    for ref in [
        "1. MySQL 8.0 Reference Manual — https://dev.mysql.com/doc/refman/8.0/en/",
        "2. Express.js Documentation — https://expressjs.com/",
        "3. mysql2 Node.js Driver — https://sidorares.github.io/node-mysql2/docs",
        "4. Silberschatz, Korth, Sudarshan — Database System Concepts, McGraw-Hill.",
    ]:
        add_para(doc, ref, space_after=4)

    os.makedirs("docs", exist_ok=True)
    out_path = os.path.join("docs", "Hotel_Reservation_Management_Project_Report.docx")
    doc.save(out_path)
    print(f"Saved {out_path}")


if __name__ == "__main__":
    main()
